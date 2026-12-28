import { HttpEventType } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { OcrAnalyseResponse, PatientRdvSummary } from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';
import { DossierService } from '../dossier.service';

@Component({
  selector: 'app-dossier-ocr',
  imports: [FormsModule, Icon, PageHeader],
  template: `
    <app-page-header
      title="Analyse intelligente de document (OCR)"
      subtitle="Déposez une image ou un PDF : le document est conservé dans GridFS et analysé via Tesseract local."
      [breadcrumbs]="[
        { label: isMedecin() ? 'Dossiers autorisés' : 'Dossier médical', route: isMedecin() ? '/praticien/dossiers' : '/dossier' },
        { label: 'OCR intelligent' }
      ]"
    />

    @if (isMedecin()) {
      <div class="card p-3 mb-4">
        <label class="text-sm fw-600">Patient autorisé :
          <select class="filter-select ml-2" [ngModel]="patientId()" (ngModelChange)="patientId.set($event)">
            @for (p of authorizedPatients(); track p.patientId) {
              <option [ngValue]="p.patientId">{{ p.patientNom }} (#{{ p.patientId }})</option>
            }
          </select>
        </label>
      </div>
    }

    <div class="card p-4 mb-4">
      <div
        class="dropzone"
        [class.dragover]="dragging()"
        (dragover)="onDragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="onDrop($event)"
        (click)="fileInput.click()"
      >
        <input #fileInput type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" hidden (change)="onFilePicked($event)" />
        <app-icon name="upload" [size]="28" />
        <div class="fw-700 mt-2">Glissez-déposez un document ici ou cliquez pour choisir</div>
        <div class="text-xs text-muted">Formats acceptés : PDF, JPG, PNG, WEBP (max 10 Mo)</div>
      </div>

      @if (uploading()) {
        <div class="mt-3">
          <div class="progress-track"><div class="progress-bar" [style.width.%]="progress()"></div></div>
          <div class="text-xs text-muted mt-1">Analyse OCR en cours... {{ progress() }}%</div>
        </div>
      }
    </div>

    @if (ocrResult(); as res) {
      <div class="alert mb-4" [class.alert-success]="res.ocrDisponible" [class.alert-warning]="!res.ocrDisponible">
        <app-icon [name]="res.ocrDisponible ? 'check-circle' : 'alert'" [size]="18" />
        <span><strong>{{ res.moteurOcr }} :</strong> {{ res.message }}</span>
      </div>

      <div class="grid grid-2">
        <div class="card p-4">
          <h3 class="mb-2">Texte extrait</h3>
          <textarea class="form-control" rows="12" readonly [value]="res.texteExtrait || 'Aucun texte extrait (saisie manuelle disponible à droite).'"></textarea>
        </div>

        <div class="card p-4">
          <h3 class="mb-3">Vérifier &amp; valider</h3>
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label">Catégorie proposée</label>
              <select class="form-control" [ngModel]="categorie()" (ngModelChange)="categorie.set($event)">
                <option value="ANALYSE">Analyse médicale</option>
                <option value="RADIOLOGIE">Radiologie</option>
                <option value="ORDONNANCE">Ordonnance</option>
                <option value="COMPTE_RENDU">Compte rendu</option>
                <option value="CERTIFICAT">Certificat</option>
                <option value="AUTRE">Autre document</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label">Date du document</label>
              <input type="date" class="form-control" [ngModel]="dateDoc()" (ngModelChange)="dateDoc.set($event)" />
            </div>
            <div class="form-field full">
              <label class="form-label">Titre</label>
              <input class="form-control" [ngModel]="titre()" (ngModelChange)="titre.set($event)" />
            </div>
            <div class="form-field full">
              <label class="form-label">Laboratoire</label>
              <input class="form-control" [ngModel]="laboratoire()" (ngModelChange)="laboratoire.set($event)" />
            </div>
            <div class="form-field">
              <label class="form-label">Nom d'analyse</label>
              <input class="form-control" [ngModel]="nomAnalyse()" (ngModelChange)="nomAnalyse.set($event)" />
            </div>
            <div class="form-field">
              <label class="form-label">Valeur / Unité</label>
              <div class="flex gap-2">
                <input type="number" step="0.01" class="form-control" [ngModel]="valeur()" (ngModelChange)="valeur.set($event)" />
                <input class="form-control" style="max-width:90px" placeholder="g/L" [ngModel]="unite()" (ngModelChange)="unite.set($event)" />
              </div>
            </div>
            <div class="form-field full">
              <label class="flex items-center gap-2 text-sm">
                <input type="checkbox" [ngModel]="creerAnalyse()" (ngModelChange)="creerAnalyse.set($event)" />
                <span>Créer aussi une entrée dans les analyses (statut « En attente de validation médicale »)</span>
              </label>
            </div>
          </div>
          <div class="flex justify-end gap-2 mt-4">
            <button type="button" class="btn btn-primary" (click)="validerEtEnregistrer()" [disabled]="saving() || !titre().trim()">
              Valider et enregistrer
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .dropzone {
      border: 2px dashed var(--ml-border-strong, #cbd5e1); border-radius: 14px; padding: 36px 20px;
      text-align: center; cursor: pointer; background: var(--ml-surface-alt); color: var(--ml-navy);
      transition: all 0.15s ease;
    }
    .dropzone.dragover, .dropzone:hover { border-color: var(--ml-turquoise); background: #f2fcfa; }
    .progress-track { height: 8px; background: #e2e8f0; border-radius: 99px; overflow: hidden; }
    .progress-bar { height: 100%; background: var(--ml-turquoise); transition: width 0.2s ease; }
    .justify-end { justify-content: flex-end; }
  `,
})
export class DossierOcr implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly dossierApi = inject(DossierService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly notifications = inject(NotificationService);

  readonly isMedecin = computed(() => this.auth.activeRole() === 'MEDECIN');
  readonly patientId = signal<number>(0);
  readonly authorizedPatients = signal<PatientRdvSummary[]>([]);
  readonly dragging = signal(false);
  readonly uploading = signal(false);
  readonly saving = signal(false);
  readonly progress = signal(0);
  readonly ocrResult = signal<OcrAnalyseResponse | null>(null);

  readonly categorie = signal('AUTRE');
  readonly titre = signal('');
  readonly dateDoc = signal(new Date().toISOString().slice(0, 10));
  readonly laboratoire = signal('');
  readonly nomAnalyse = signal('');
  readonly valeur = signal<number | null>(null);
  readonly unite = signal('');
  readonly creerAnalyse = signal(false);

  ngOnInit(): void {
    if (this.isMedecin()) {
      this.rdvApi.mesPatients().subscribe({
        next: (list) => {
          const authList = list.filter((p) => p.dossierAutorise);
          this.authorizedPatients.set(authList);
          this.patientId.set(authList[0]?.patientId ?? 0);
        },
      });
    } else {
      this.patientId.set(this.auth.currentUser()?.id ?? 0);
    }
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(true);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) this.processFile(file);
  }

  onFilePicked(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) this.processFile(file);
  }

  private processFile(file: File): void {
    if (this.patientId() <= 0) {
      this.notifications.warning('Sélectionnez un patient autorisé.');
      return;
    }
    this.uploading.set(true);
    this.progress.set(10);
    this.dossierApi.analyserOcr(file, this.patientId()).subscribe({
      next: (ev) => {
        if (ev.type === HttpEventType.UploadProgress && ev.total) {
          this.progress.set(Math.round((100 * ev.loaded) / ev.total));
        } else if (ev.type === HttpEventType.Response && ev.body) {
          const res = ev.body;
          this.ocrResult.set(res);
          this.categorie.set(res.categorieProposee || 'AUTRE');
          this.titre.set(res.nomAnalyseDetecte || res.nomFichier);
          if (res.dateDetectee) this.dateDoc.set(res.dateDetectee);
          this.laboratoire.set(res.laboratoireDetecte || '');
          this.nomAnalyse.set(res.nomAnalyseDetecte || '');
          this.valeur.set(res.valeurDetectee ?? null);
          this.unite.set(res.uniteDetectee || '');
          this.creerAnalyse.set(res.categorieProposee === 'ANALYSE' && !!res.nomAnalyseDetecte);
          this.uploading.set(false);
          this.progress.set(100);
        }
      },
      error: (err) => {
        this.uploading.set(false);
        this.notifications.error(err.error?.message || "Erreur lors de l'analyse du document.");
      },
    });
  }

  validerEtEnregistrer(): void {
    const res = this.ocrResult();
    if (!res) return;
    this.saving.set(true);
    this.dossierApi
      .validerOcr({
        patientId: this.patientId(),
        fichierId: res.fichierId,
        categorie: this.categorie(),
        titre: this.titre().trim(),
        date: this.dateDoc() || undefined,
        laboratoire: this.laboratoire().trim() || undefined,
        nomAnalyse: this.nomAnalyse().trim() || undefined,
        valeurNumerique: this.valeur(),
        unite: this.unite().trim() || undefined,
        texteExtrait: res.texteExtrait,
        creerAnalyse: this.creerAnalyse(),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.notifications.success('Document enregistré dans le dossier médical.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.message || "Erreur lors de l'enregistrement.");
        },
      });
  }
}
