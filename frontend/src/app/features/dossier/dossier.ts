import { HttpEventType } from '@angular/common/http';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ALLOWED_UPLOAD_EXTENSIONS, MAX_UPLOAD_LABEL } from '../../core/constants';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmationDialog } from '../../shared/components/confirmation-dialog/confirmation-dialog';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { DocumentMedical, FichierMedical, TypeDocumentMedical } from '../../shared/models';
import { environment } from '../../../environments/environment';
import { DossierService } from './dossier.service';

@Component({
  selector: 'app-dossier',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Icon,
    PageHeader,
    StatCard,
    SearchBar,
    StatusBadge,
    ConfirmationDialog,
  ],
  template: `
    <app-page-header
      title="Dossier médical"
      subtitle="Documents médicaux et fichiers stockés sur MongoDB GridFS (PDF, JPEG, PNG, WEBP)."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Dossier médical' }]"
    >
      <button type="button" class="btn btn-secondary" (click)="refreshFromApi()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" />
        Actualiser l’API
      </button>
      <button type="button" class="btn btn-violet" (click)="docModalOpen.set(true)">
        <app-icon name="file-text" [size]="16" />
        Nouveau document
      </button>
      <button type="button" class="btn btn-primary" (click)="uploadModalOpen.set(true)">
        <app-icon name="upload" [size]="16" />
        Uploader un fichier
      </button>
    </app-page-header>

    <div class="alert mb-4" [class.alert-success]="apiLive()" [class.alert-warning]="!apiLive()">
      <app-icon [name]="apiLive() ? 'check-circle' : 'alert'" [size]="18" />
      <div class="flex-1">
        @if (apiLive()) {
          <strong>API dossier-service connectée</strong> via l’API Gateway (<code>/api/documents</code> &amp; <code>/api/fichiers</code>).
        } @else {
          <strong>Mode hors-ligne (données de démonstration) :</strong> l’API <code>dossier-service</code> n’a pas répondu pour le patient #{{ patientId() }}.
          Démarrez le backend + MongoDB puis cliquez sur « Actualiser l’API ».
        }
      </div>
    </div>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Patient sélectionné" [value]="'#' + patientId()" icon="user" tone="navy" [hint]="patientLabel()" />
      <app-stat-card label="Documents médicaux" [value]="documents().length" icon="file-text" tone="turquoise" />
      <app-stat-card label="Fichiers GridFS" [value]="fichiers().length" icon="folder" tone="violet" [hint]="'Max ' + maxLabel + ' / fichier'" />
      <app-stat-card label="Taille totale" [value]="formatBytes(totalSize())" icon="activity" tone="success" />
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="tabs">
          <button type="button" class="tab-btn" [class.active]="tab() === 'fichiers'" (click)="tab.set('fichiers')">
            <app-icon name="upload" [size]="15" /> Fichiers GridFS ({{ filteredFichiers().length }})
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'documents'" (click)="tab.set('documents')">
            <app-icon name="file-text" [size]="15" /> Documents ({{ filteredDocuments().length }})
          </button>
        </div>

        <div class="toolbar-group">
          <label class="text-sm fw-600 text-secondary flex items-center gap-2">
            Patient ID
            <input
              type="number"
              class="filter-select"
              style="width:92px"
              [ngModel]="patientId()"
              (ngModelChange)="onPatientChange($event)"
              min="1"
            />
          </label>
          <app-search-bar [(value)]="search" placeholder="Rechercher un document ou fichier..." />
          @if (tab() === 'documents') {
            <select class="filter-select" [ngModel]="typeFilter()" (ngModelChange)="typeFilter.set($event)">
              <option value="">Tous types</option>
              <option value="ORDONNANCE">Ordonnance</option>
              <option value="ANALYSE">Analyse</option>
              <option value="COMPTE_RENDU">Compte rendu</option>
            </select>
          } @else {
            <select class="filter-select" [ngModel]="mimeFilter()" (ngModelChange)="mimeFilter.set($event)">
              <option value="">Tous formats</option>
              <option value="application/pdf">PDF</option>
              <option value="image/">Images</option>
            </select>
          }
        </div>
      </div>

      @if (loading()) {
        <div class="loading-box"><div class="spinner"></div><span>Chargement depuis la passerelle API...</span></div>
      } @else if (tab() === 'fichiers') {
        @if (filteredFichiers().length === 0) {
          <div class="empty-state">
            <div class="empty-icon"><app-icon name="upload" [size]="24" /></div>
            <h3>Aucun fichier médical</h3>
            <p class="text-sm">Déposez un PDF, JPEG, PNG ou WEBP pour ce patient.</p>
            <button type="button" class="btn btn-primary btn-sm mt-2" (click)="uploadModalOpen.set(true)">Uploader un fichier</button>
          </div>
        } @else {
          <div class="file-grid">
            @for (f of filteredFichiers(); track f.id) {
              <article class="file-card card-hover">
                <div class="file-top">
                  <span class="file-badge" [class.pdf]="f.contentType === 'application/pdf'">
                    <app-icon [name]="f.contentType === 'application/pdf' ? 'file-text' : 'image'" [size]="22" />
                  </span>
                  <div class="file-meta">
                    <strong class="truncate" [title]="f.nomFichier">{{ f.nomFichier }}</strong>
                    <span class="text-xs text-muted">{{ formatBytes(f.tailleOctets) }} · {{ mimeLabel(f.contentType) }}</span>
                  </div>
                </div>
                @if (f.description) {
                  <p class="text-sm text-secondary">{{ f.description }}</p>
                }
                <div class="file-info-row">
                  <span class="chip">Patient #{{ f.patientId }}</span>
                  <span class="text-xs text-muted">{{ formatDate(f.dateUpload) }}</span>
                </div>
                <div class="file-actions">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="previewFile(f)">
                    <app-icon name="eye" [size]="14" /> Aperçu
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" (click)="downloadFile(f)">
                    <app-icon name="download" [size]="14" /> Télécharger
                  </button>
                  <button type="button" class="btn btn-danger-soft btn-sm btn-icon" (click)="deleteTarget.set({ kind: 'fichier', id: f.id, label: f.nomFichier })" title="Supprimer">
                    <app-icon name="trash" [size]="14" />
                  </button>
                </div>
              </article>
            }
          </div>
        }
      } @else {
        @if (filteredDocuments().length === 0) {
          <div class="empty-state">
            <div class="empty-icon"><app-icon name="file-text" [size]="24" /></div>
            <h3>Aucun document enregistré</h3>
            <p class="text-sm">Ajoutez une ordonnance, une analyse ou un compte rendu médical.</p>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="ml-table">
              <thead>
                <tr><th>Titre</th><th>Type</th><th>Date</th><th>Fichier lié (GridFS)</th><th style="text-align:right">Actions</th></tr>
              </thead>
              <tbody>
                @for (doc of filteredDocuments(); track doc.id) {
                  <tr>
                    <td>
                      <div class="fw-600">{{ doc.titre }}</div>
                      <div class="text-xs text-muted">ID: {{ doc.id }}</div>
                    </td>
                    <td><app-status-badge [status]="doc.type" [dot]="false" /></td>
                    <td>{{ doc.date || '—' }}</td>
                    <td>
                      @if (doc.fichier) {
                        <span class="chip chip-turquoise">Lié · {{ doc.fichier.slice(0, 10) }}…</span>
                      } @else {
                        <span class="text-xs text-muted">Aucun fichier joint</span>
                      }
                    </td>
                    <td style="text-align:right">
                      <div class="flex gap-2 justify-end">
                        <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedDoc.set(doc)" title="Détails">
                          <app-icon name="eye" [size]="16" />
                        </button>
                        <button type="button" class="btn btn-ghost btn-icon btn-sm" style="color:var(--ml-danger)" (click)="deleteTarget.set({ kind: 'document', id: doc.id!, label: doc.titre })" title="Supprimer">
                          <app-icon name="trash" [size]="16" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </div>

    <!-- Modale Upload Drag & Drop -->
    @if (uploadModalOpen()) {
      <div class="modal-backdrop" (click)="closeUploadModal()">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Uploader un fichier médical (GridFS)</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="closeUploadModal()">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <div
              class="dropzone"
              [class.drag-over]="dragOver()"
              (dragover)="onDragOver($event)"
              (dragleave)="dragOver.set(false)"
              (drop)="onDrop($event)"
              (click)="fileInput.click()"
            >
              <input #fileInput type="file" [accept]="acceptExt" hidden (change)="onFilePicked($event)" />
              <div class="dz-icon"><app-icon name="upload" [size]="28" /></div>
              @if (pendingFile(); as file) {
                <strong>{{ file.name }}</strong>
                <span class="text-xs text-muted">{{ formatBytes(file.size) }} · {{ mimeLabel(file.type) }}</span>
              } @else {
                <strong>Glissez-déposez votre fichier ici</strong>
                <span class="text-sm text-muted">ou cliquez pour parcourir (PDF, JPEG, PNG, WEBP — max {{ maxLabel }})</span>
              }
            </div>

            @if (uploadError()) {
              <div class="alert alert-danger mt-3">
                <app-icon name="alert" [size]="16" />
                <span>{{ uploadError() }}</span>
              </div>
            }

            <div class="form-grid mt-4">
              <div class="form-field">
                <label class="form-label">Patient ID <span class="req">*</span></label>
                <input type="number" class="form-control" [ngModel]="uploadPatientId()" (ngModelChange)="uploadPatientId.set(+$event)" min="1" />
              </div>
              <div class="form-field">
                <label class="form-label">Document lié (optionnel)</label>
                <select class="form-control" [ngModel]="uploadDocId()" (ngModelChange)="uploadDocId.set($event)">
                  <option value="">Aucun document lié</option>
                  @for (d of documents(); track d.id) {
                    <option [value]="d.id">{{ d.titre }}</option>
                  }
                </select>
              </div>
              <div class="form-field full">
                <label class="form-label">Description (max 255 car.)</label>
                <input class="form-control" maxlength="255" [ngModel]="uploadDesc()" (ngModelChange)="uploadDesc.set($event)" placeholder="Ex. Résultats laboratoire du 24/12/2026" />
              </div>
            </div>

            @if (uploading()) {
              <div class="progress-wrap mt-4">
                <div class="flex justify-between text-xs fw-600 mb-1">
                  <span>Envoi vers /api/fichiers/upload...</span>
                  <span>{{ uploadProgress() }}%</span>
                </div>
                <div class="progress-track"><div class="progress-fill" [style.width.%]="uploadProgress()"></div></div>
              </div>
            }
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="closeUploadModal()" [disabled]="uploading()">Annuler</button>
            <button type="button" class="btn btn-primary" (click)="startUpload()" [disabled]="!pendingFile() || uploading()">
              @if (uploading()) { <span class="spinner spinner-sm"></span> }
              Envoyer
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modale Nouveau document -->
    @if (docModalOpen()) {
      <div class="modal-backdrop" (click)="docModalOpen.set(false)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Nouveau document médical</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="docModalOpen.set(false)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="docForm" (ngSubmit)="createDocument()">
            <div class="modal-body form-grid">
              <div class="form-field full">
                <label class="form-label">Titre <span class="req">*</span></label>
                <input class="form-control" formControlName="titre" placeholder="Ex. Bilan sanguin complet" />
              </div>
              <div class="form-field">
                <label class="form-label">Type <span class="req">*</span></label>
                <select class="form-control" formControlName="type">
                  <option value="ORDONNANCE">Ordonnance</option>
                  <option value="ANALYSE">Analyse</option>
                  <option value="COMPTE_RENDU">Compte rendu</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Date</label>
                <input type="date" class="form-control" formControlName="date" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="docModalOpen.set(false)">Annuler</button>
              <button type="submit" class="btn btn-primary">Créer le document</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modale Détails document -->
    @if (selectedDoc(); as d) {
      <div class="modal-backdrop" (click)="selectedDoc.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Détails du document</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedDoc.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <h2 style="margin-bottom:8px">{{ d.titre }}</h2>
            <app-status-badge [status]="d.type" [dot]="false" />
            <div class="detail-grid mt-4">
              <div><small>Patient ID</small><strong>#{{ d.patientId }}</strong></div>
              <div><small>Date</small><strong>{{ d.date || '—' }}</strong></div>
              <div><small>ID MongoDB</small><strong class="text-xs">{{ d.id }}</strong></div>
              <div><small>Fichier GridFS</small><strong class="text-xs">{{ d.fichier || 'Non joint' }}</strong></div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="selectedDoc.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <!-- Modale Prévisualisation PDF / Image -->
    @if (previewTarget(); as p) {
      <div class="modal-backdrop" (click)="closePreview()">
        <div class="modal-panel modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>{{ p.file.nomFichier }}</h3>
              <span class="text-xs text-muted">{{ mimeLabel(p.file.contentType) }} · {{ formatBytes(p.file.tailleOctets) }}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="closePreview()">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body preview-body">
            @if (p.safeUrl && p.file.contentType === 'application/pdf') {
              <iframe [src]="p.safeUrl" title="Aperçu PDF" class="preview-frame"></iframe>
            } @else if (p.safeUrl && p.file.contentType.startsWith('image/')) {
              <img [src]="p.safeUrl" [alt]="p.file.nomFichier" class="preview-img" />
            } @else {
              <div class="empty-state">
                <div class="empty-icon"><app-icon name="file-text" [size]="28" /></div>
                <h3>Aperçu indisponible en mode démonstration</h3>
                <p class="text-sm">Démarrez <code>dossier-service</code> + MongoDB GridFS pour prévisualiser et télécharger le fichier réel.</p>
              </div>
            }
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="closePreview()">Fermer</button>
          </div>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="deleteTarget() !== null"
      title="Confirmer la suppression"
      [message]="'Voulez-vous supprimer « ' + (deleteTarget()?.label ?? '') + ' » ? Cette action est irréversible.'"
      confirmLabel="Supprimer"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    />
  `,
  styles: `
    .flex-1 { flex: 1; }
    .justify-end { justify-content: flex-end; }
    .loading-box { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 40px; color: var(--ml-text-muted); }
    .file-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .file-card {
      border: 1px solid var(--ml-border); border-radius: 14px; padding: 16px;
      background: var(--ml-surface); display: flex; flex-direction: column; gap: 12px;
    }
    .file-top { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .file-badge {
      width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      background: var(--ml-violet-soft); color: var(--ml-violet);
    }
    .file-badge.pdf { background: var(--ml-danger-soft); color: var(--ml-danger); }
    .file-meta { display: flex; flex-direction: column; min-width: 0; }
    .file-meta strong { font-size: 0.9rem; color: var(--ml-navy); }
    .file-info-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .file-actions { display: flex; align-items: center; gap: 8px; margin-top: auto; }
    .file-actions .btn-secondary { flex: 1; }
    .dropzone {
      border: 2px dashed var(--ml-border-strong); border-radius: 14px; padding: 28px 20px;
      display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px;
      background: var(--ml-surface-alt); cursor: pointer; transition: all var(--ml-transition);
    }
    .dropzone:hover, .dropzone.drag-over { border-color: var(--ml-turquoise); background: var(--ml-turquoise-soft); }
    .dz-icon {
      width: 52px; height: 52px; border-radius: 14px; margin-bottom: 4px;
      background: var(--ml-surface); color: var(--ml-turquoise-dark);
      display: flex; align-items: center; justify-content: center; box-shadow: var(--ml-shadow-xs);
    }
    .progress-track { height: 8px; background: var(--ml-bg); border-radius: 99px; overflow: hidden; }
    .progress-fill { height: 100%; background: linear-gradient(90deg, var(--ml-turquoise), var(--ml-violet)); transition: width 0.2s; }
    .mb-1 { margin-bottom: 4px; }
    .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .detail-grid small { display: block; font-size: 0.74rem; color: var(--ml-text-muted); margin-bottom: 2px; }
    .preview-body { min-height: 360px; display: flex; align-items: center; justify-content: center; }
    .preview-frame { width: 100%; height: 62vh; border: 1px solid var(--ml-border); border-radius: 10px; }
    .preview-img { max-width: 100%; max-height: 62vh; border-radius: 10px; object-fit: contain; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
    @media (max-width: 1100px) { .file-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 680px) { .file-grid { grid-template-columns: 1fr; } }
  `,
})
export class Dossier implements OnDestroy {
  private readonly dossierApi = inject(DossierService);
  private readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly notifications = inject(NotificationService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly fb = inject(FormBuilder);

  readonly acceptExt = ALLOWED_UPLOAD_EXTENSIONS;
  readonly maxLabel = MAX_UPLOAD_LABEL;

  readonly patientId = signal(this.auth.currentUser()?.id ?? 101);
  readonly tab = signal<'fichiers' | 'documents'>('fichiers');
  readonly search = signal('');
  readonly typeFilter = signal('');
  readonly mimeFilter = signal('');

  readonly apiLive = signal(false);
  readonly loading = signal(false);
  readonly documents = signal<DocumentMedical[]>([]);
  readonly fichiers = signal<FichierMedical[]>([]);

  // Upload state
  readonly uploadModalOpen = signal(false);
  readonly dragOver = signal(false);
  readonly pendingFile = signal<File | null>(null);
  readonly uploadPatientId = signal(this.patientId());
  readonly uploadDocId = signal('');
  readonly uploadDesc = signal('');
  readonly uploadError = signal('');
  readonly uploading = signal(false);
  readonly uploadProgress = signal(0);

  // Document modal
  readonly docModalOpen = signal(false);
  readonly selectedDoc = signal<DocumentMedical | null>(null);
  readonly deleteTarget = signal<{ kind: 'fichier' | 'document'; id: string; label: string } | null>(null);

  // Preview state
  readonly previewTarget = signal<{ file: FichierMedical; safeUrl: SafeResourceUrl | null; rawUrl: string | null } | null>(null);

  readonly docForm = this.fb.nonNullable.group({
    titre: ['', Validators.required],
    type: ['ORDONNANCE' as TypeDocumentMedical, Validators.required],
    date: [new Date().toISOString().slice(0, 10)],
  });

  readonly filteredDocuments = computed(() => {
    const q = this.search().toLowerCase().trim();
    const t = this.typeFilter();
    return this.documents().filter((d) => (!q || d.titre.toLowerCase().includes(q)) && (!t || d.type === t));
  });

  readonly filteredFichiers = computed(() => {
    const q = this.search().toLowerCase().trim();
    const m = this.mimeFilter();
    return this.fichiers().filter(
      (f) =>
        (!q || f.nomFichier.toLowerCase().includes(q) || (f.description ?? '').toLowerCase().includes(q)) &&
        (!m || f.contentType.startsWith(m))
    );
  });

  readonly totalSize = computed(() => this.fichiers().reduce((s, f) => s + f.tailleOctets, 0));

  readonly patientLabel = computed(() => {
    const u = this.demo.users().find((x) => x.id === this.patientId());
    return u ? (u.prenom ? `${u.prenom} ${u.nom}` : u.nom) : 'Dossier patient';
  });

  constructor() {
    this.loadDemoForPatient();
    this.refreshFromApi(true);
  }

  ngOnDestroy(): void {
    this.revokePreviewUrl();
  }

  onPatientChange(val: number): void {
    const id = Math.max(1, Number(val) || 1);
    this.patientId.set(id);
    this.uploadPatientId.set(id);
    this.refreshFromApi(true);
  }

  refreshFromApi(silent = false): void {
    const pid = this.patientId();
    this.loading.set(true);
    this.dossierApi.listFichiers(pid, silent).subscribe({
      next: (files) => {
        this.apiLive.set(true);
        this.fichiers.set(files);
        this.dossierApi.getDocumentsByPatient(pid, silent).subscribe({
          next: (docs) => {
            this.documents.set(docs);
            this.loading.set(false);
            if (!silent) this.notifications.success('Données synchronisées avec dossier-service.');
          },
          error: () => {
            this.loading.set(false);
          },
        });
      },
      error: () => {
        this.apiLive.set(false);
        this.loading.set(false);
        this.loadDemoForPatient();
      },
    });
  }

  private loadDemoForPatient(): void {
    const pid = this.patientId();
    this.documents.set(this.demo.documents().filter((d) => d.patientId === pid || pid === 101));
    this.fichiers.set(this.demo.fichiers().filter((f) => f.patientId === pid || pid === 101));
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(true);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) this.validateAndSetFile(file);
  }

  onFilePicked(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.validateAndSetFile(file);
    input.value = '';
  }

  private validateAndSetFile(file: File): void {
    this.uploadError.set('');
    if (!environment.allowedUploadTypes.includes(file.type)) {
      this.uploadError.set('Format non autorisé. Formats acceptés : PDF, JPEG, PNG, WEBP.');
      this.pendingFile.set(null);
      return;
    }
    if (file.size > environment.maxUploadSizeBytes) {
      this.uploadError.set(`Fichier trop volumineux (${this.formatBytes(file.size)}). Limite maximale : ${this.maxLabel}.`);
      this.pendingFile.set(null);
      return;
    }
    this.pendingFile.set(file);
  }

  startUpload(): void {
    const file = this.pendingFile();
    if (!file) return;
    this.uploadError.set('');
    this.uploading.set(true);
    this.uploadProgress.set(10);

    if (!this.apiLive()) {
      this.uploading.set(false);
      this.uploadProgress.set(0);
      this.uploadError.set(
        "Impossible d'envoyer le fichier : dossier-service (:8085) n'est pas joignable via l'API Gateway (:8080)."
      );
      return;
    }

    this.dossierApi
      .uploadFichier(file, this.uploadPatientId(), this.uploadDocId(), this.uploadDesc())
      .subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.uploadProgress.set(Math.round((event.loaded / event.total) * 100));
          } else if (event.type === HttpEventType.Response && event.body) {
            this.uploading.set(false);
            this.fichiers.update((list) => [event.body!, ...list]);
            this.notifications.success(`Fichier « ${event.body.nomFichier} » téléversé dans GridFS.`);
            this.closeUploadModal();
          }
        },
        error: (err) => {
          this.uploading.set(false);
          this.uploadProgress.set(0);
          this.uploadError.set(err.error?.message || "Échec de l'upload du fichier.");
        },
      });
  }

  closeUploadModal(): void {
    this.uploadModalOpen.set(false);
    this.pendingFile.set(null);
    this.uploadDesc.set('');
    this.uploadDocId.set('');
    this.uploadError.set('');
    this.uploadProgress.set(0);
  }

  createDocument(): void {
    if (this.docForm.invalid) {
      this.docForm.markAllAsTouched();
      return;
    }
    const v = this.docForm.getRawValue();
    const payload: DocumentMedical = {
      patientId: this.patientId(),
      type: v.type,
      titre: v.titre,
      auteurId: this.auth.currentUser()?.id ?? 201,
      date: v.date,
    };

    if (this.apiLive()) {
      this.dossierApi.createDocument(payload).subscribe({
        next: (created) => {
          this.documents.update((l) => [created, ...l]);
          this.docModalOpen.set(false);
          this.docForm.reset({ titre: '', type: 'ORDONNANCE', date: new Date().toISOString().slice(0, 10) });
          this.notifications.success('Document créé dans MongoDB.');
        },
      });
    } else {
      const localDoc: DocumentMedical = { ...payload, id: `doc-demo-${Date.now()}` };
      this.documents.update((l) => [localDoc, ...l]);
      this.docModalOpen.set(false);
      this.docForm.reset({ titre: '', type: 'ORDONNANCE', date: new Date().toISOString().slice(0, 10) });
      this.notifications.info('Document ajouté localement (mode démonstration).');
    }
  }

  previewFile(f: FichierMedical): void {
    this.revokePreviewUrl();
    if (!this.apiLive()) {
      this.previewTarget.set({ file: f, safeUrl: null, rawUrl: null });
      return;
    }
    this.dossierApi.downloadFichier(f.id).subscribe({
      next: (blob) => {
        const rawUrl = URL.createObjectURL(blob);
        const safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(rawUrl);
        this.previewTarget.set({ file: f, safeUrl, rawUrl });
      },
      error: () => {
        this.notifications.error('Impossible de charger la prévisualisation du fichier.');
      },
    });
  }

  closePreview(): void {
    this.revokePreviewUrl();
    this.previewTarget.set(null);
  }

  private revokePreviewUrl(): void {
    const raw = this.previewTarget()?.rawUrl;
    if (raw) URL.revokeObjectURL(raw);
  }

  downloadFile(f: FichierMedical): void {
    if (!this.apiLive()) {
      this.notifications.warning('Téléchargement indisponible sans dossier-service + MongoDB GridFS actif.');
      return;
    }
    this.dossierApi.downloadFichier(f.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = f.nomFichier;
        a.click();
        URL.revokeObjectURL(url);
      },
    });
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    if (target.kind === 'fichier') {
      if (this.apiLive()) {
        this.dossierApi.deleteFichier(target.id).subscribe({
          next: () => {
            this.fichiers.update((l) => l.filter((x) => x.id !== target.id));
            this.notifications.success('Fichier supprimé de GridFS.');
          },
        });
      } else {
        this.fichiers.update((l) => l.filter((x) => x.id !== target.id));
        this.notifications.info('Fichier retiré de la vue de démonstration.');
      }
    } else {
      if (this.apiLive()) {
        this.dossierApi.deleteDocument(target.id).subscribe({
          next: () => {
            this.documents.update((l) => l.filter((x) => x.id !== target.id));
            this.notifications.success('Document supprimé.');
          },
        });
      } else {
        this.documents.update((l) => l.filter((x) => x.id !== target.id));
        this.notifications.info('Document retiré de la vue de démonstration.');
      }
    }
    this.deleteTarget.set(null);
  }

  formatBytes(bytes: number): string {
    if (!bytes) return '0 o';
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
  }

  mimeLabel(type: string): string {
    if (type === 'application/pdf') return 'PDF';
    if (type === 'image/jpeg') return 'JPEG';
    if (type === 'image/png') return 'PNG';
    if (type === 'image/webp') return 'WEBP';
    return type || 'Fichier';
  }

  formatDate(iso?: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}
