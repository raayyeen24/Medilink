import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SearchBar } from '../../../shared/components/search-bar/search-bar';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { AnalyseHistorique, AnalyseMedicale, PatientRdvSummary } from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';
import { DossierService } from '../dossier.service';

@Component({
  selector: 'app-dossier-analyses',
  imports: [FormsModule, ReactiveFormsModule, Icon, PageHeader, SearchBar, StatusBadge],
  template: `
    <app-page-header
      title="Analyses médicales & Évolution"
      subtitle="Suivi structuré des résultats de laboratoire, intervalles de référence et courbes d'évolution."
      [breadcrumbs]="[
        { label: isMedecin() ? 'Dossiers autorisés' : 'Dossier médical', route: isMedecin() ? '/praticien/dossiers' : '/dossier' },
        { label: 'Analyses' }
      ]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadAnalyses()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
      <button type="button" class="btn btn-primary" (click)="openCreate()" [disabled]="patientId() <= 0">
        <app-icon name="plus" [size]="16" /> Ajouter une analyse
      </button>
    </app-page-header>

    <!-- Graphique d'évolution SVG (zéro dépendance externe) -->
    @if (historique(); as h) {
      <div class="card mb-4 chart-card">
        <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div>
            <h3>Évolution — {{ h.nomAnalyse }}</h3>
            <span class="text-xs text-muted">
              Unité : {{ h.unite || '—' }}
              @if (h.valeurMinRef != null || h.valeurMaxRef != null) {
                · Référence : {{ h.valeurMinRef ?? '—' }} à {{ h.valeurMaxRef ?? '—' }}
              }
            </span>
          </div>
          <div class="flex items-center gap-2">
            @if (h.variation != null) {
              <span class="chip">
                Variation : {{ h.variation > 0 ? '+' : '' }}{{ h.variation }} {{ h.unite || '' }}
              </span>
            }
            @if (h.horsReference) {
              <span class="badge-oor">Dernière valeur hors référence</span>
            }
            <button type="button" class="btn btn-ghost btn-sm" (click)="historique.set(null)">Fermer</button>
          </div>
        </div>
        @if (chartPoints().length > 0) {
          <svg viewBox="0 0 640 210" class="evo-svg" role="img" [attr.aria-label]="'Courbe ' + h.nomAnalyse">
            @if (refBand(); as band) {
              <rect x="48" [attr.y]="band.y" width="568" [attr.height]="band.height" fill="rgba(18, 184, 176, 0.14)" />
            }
            <line x1="48" y1="18" x2="48" y2="176" stroke="#cbd5e1" />
            <line x1="48" y1="176" x2="616" y2="176" stroke="#cbd5e1" />
            <polyline [attr.points]="polylinePoints()" fill="none" stroke="#10264b" stroke-width="2.5" />
            @for (pt of chartPoints(); track pt.id) {
              <g>
                <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="5" [attr.fill]="pt.horsReference ? '#d64550' : '#12b8b0'" stroke="#fff" stroke-width="2" />
                <text [attr.x]="pt.x" [attr.y]="pt.y - 10" text-anchor="middle" font-size="11" fill="#10264b" font-weight="600">{{ pt.valeur }}</text>
                <text [attr.x]="pt.x" y="194" text-anchor="middle" font-size="10" fill="#64748b">{{ pt.date.slice(5) }}</text>
              </g>
            }
          </svg>
        } @else {
          <div class="text-sm text-muted">Aucune valeur numérique disponible pour tracer la courbe.</div>
        }
      </div>
    }

    <div class="card">
      <div class="toolbar">
        <app-search-bar [(value)]="search" placeholder="Nom d'analyse ou laboratoire..." />
        <div class="toolbar-group">
          @if (isMedecin()) {
            <select class="filter-select" [ngModel]="patientId()" (ngModelChange)="onPatientChange($event)">
              @for (p of authorizedPatients(); track p.patientId) {
                <option [ngValue]="p.patientId">{{ p.patientNom }} (#{{ p.patientId }})</option>
              }
            </select>
          }
          <select class="filter-select" [ngModel]="categorieFilter()" (ngModelChange)="categorieFilter.set($event); loadAnalyses()">
            <option value="">Toutes catégories</option>
            <option value="HEMATOLOGIE">Hématologie</option>
            <option value="BIOCHIMIE">Biochimie</option>
            <option value="HORMONOLOGIE">Hormonologie</option>
            <option value="IMMUNOLOGIE">Immunologie</option>
            <option value="MICROBIOLOGIE">Microbiologie</option>
            <option value="AUTRE">Autre</option>
          </select>
        </div>
      </div>

      @if (error()) {
        <div class="alert alert-danger m-3"><app-icon name="alert" [size]="18" /><span>{{ error() }}</span></div>
      } @else if (loading()) {
        <div class="state-box"><span class="spinner"></span><span>Chargement des analyses...</span></div>
      } @else if (filteredAnalyses().length === 0) {
        <div class="empty-state">
          <div class="empty-icon"><app-icon name="activity" [size]="26" /></div>
          <h3>Aucune analyse enregistrée</h3>
          <p class="text-sm text-muted">Ajoutez une analyse manuellement ou importez un résultat via OCR.</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="ml-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Analyse</th>
                <th>Catégorie</th>
                <th>Résultat</th>
                <th>Référence</th>
                <th>Statut</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (a of filteredAnalyses(); track a.id) {
                <tr [class.row-oor]="a.horsReference">
                  <td>{{ a.datePrelevement }}</td>
                  <td>
                    <div class="fw-600">{{ a.nomAnalyse }}</div>
                    <div class="text-xs text-muted">{{ a.laboratoire || 'Laboratoire non renseigné' }} · {{ a.provenance }}</div>
                  </td>
                  <td><span class="chip">{{ a.categorie }}</span></td>
                  <td>
                    <strong [class.text-danger]="a.horsReference">
                      {{ a.valeurNumerique != null ? a.valeurNumerique : (a.resultatTextuel || '—') }}
                      {{ a.unite || '' }}
                    </strong>
                    @if (a.horsReference) {
                      <span class="oor-tag">Hors réf.</span>
                    }
                  </td>
                  <td class="text-xs text-muted">
                    {{ a.valeurMinRef ?? '—' }} – {{ a.valeurMaxRef ?? '—' }} {{ a.unite || '' }}
                  </td>
                  <td><app-status-badge [status]="a.statutValidation || 'EN_ATTENTE_VALIDATION'" /></td>
                  <td style="text-align:right">
                    <div class="flex gap-2 justify-end">
                      <button type="button" class="btn btn-secondary btn-sm" (click)="openChart(a.nomAnalyse)">
                        <app-icon name="activity" [size]="14" /> Courbe
                      </button>
                      @if (isMedecin() && a.statutValidation === 'EN_ATTENTE_VALIDATION' && a.id) {
                        <button type="button" class="btn btn-primary btn-sm" (click)="valider(a.id!, true)">Valider</button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (modalOpen()) {
      <div class="modal-backdrop" (click)="modalOpen.set(false)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Nouvelle analyse médicale</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="modalOpen.set(false)"><app-icon name="x" [size]="18" /></button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="modal-body form-grid">
              <div class="form-field full">
                <label class="form-label">Nom de l'analyse <span class="req">*</span></label>
                <input class="form-control" formControlName="nomAnalyse" placeholder="Ex. Glycémie à jeun" />
              </div>
              <div class="form-field">
                <label class="form-label">Catégorie</label>
                <select class="form-control" formControlName="categorie">
                  <option value="BIOCHIMIE">Biochimie</option>
                  <option value="HEMATOLOGIE">Hématologie</option>
                  <option value="HORMONOLOGIE">Hormonologie</option>
                  <option value="IMMUNOLOGIE">Immunologie</option>
                  <option value="MICROBIOLOGIE">Microbiologie</option>
                  <option value="AUTRE">Autre</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Date de prélèvement</label>
                <input type="date" class="form-control" formControlName="datePrelevement" />
              </div>
              <div class="form-field">
                <label class="form-label">Valeur numérique</label>
                <input type="number" step="0.01" class="form-control" formControlName="valeurNumerique" />
              </div>
              <div class="form-field">
                <label class="form-label">Unité</label>
                <input class="form-control" formControlName="unite" placeholder="g/L, mg/dL..." />
              </div>
              <div class="form-field">
                <label class="form-label">Réf. min</label>
                <input type="number" step="0.01" class="form-control" formControlName="valeurMinRef" />
              </div>
              <div class="form-field">
                <label class="form-label">Réf. max</label>
                <input type="number" step="0.01" class="form-control" formControlName="valeurMaxRef" />
              </div>
              <div class="form-field full">
                <label class="form-label">Laboratoire</label>
                <input class="form-control" formControlName="laboratoire" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="modalOpen.set(false)">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="form.invalid">Enregistrer</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .justify-end { justify-content: flex-end; }
    .chart-card { padding: 18px 20px; }
    .evo-svg { width: 100%; max-height: 220px; display: block; }
    .badge-oor { background: #fdecee; color: #a12c36; font-size: 0.74rem; font-weight: 700; padding: 3px 9px; border-radius: 99px; }
    .oor-tag { margin-left: 6px; font-size: 0.7rem; font-weight: 700; padding: 1px 6px; border-radius: 6px; background: #fdecee; color: #a12c36; }
    .row-oor { background: #fff9fa; }
  `,
})
export class DossierAnalyses implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly dossierApi = inject(DossierService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly isMedecin = computed(() => this.auth.activeRole() === 'MEDECIN');
  readonly patientId = signal<number>(0);
  readonly authorizedPatients = signal<PatientRdvSummary[]>([]);
  readonly analyses = signal<AnalyseMedicale[]>([]);
  readonly historique = signal<AnalyseHistorique | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly modalOpen = signal(false);
  readonly search = signal('');
  readonly categorieFilter = signal('');

  readonly form = this.fb.group({
    nomAnalyse: ['', Validators.required],
    categorie: ['BIOCHIMIE', Validators.required],
    datePrelevement: [new Date().toISOString().slice(0, 10)],
    valeurNumerique: [null as number | null],
    unite: [''],
    valeurMinRef: [null as number | null],
    valeurMaxRef: [null as number | null],
    laboratoire: [''],
  });

  readonly filteredAnalyses = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.analyses().filter(
      (a) => !q || a.nomAnalyse.toLowerCase().includes(q) || (a.laboratoire ?? '').toLowerCase().includes(q)
    );
  });

  readonly chartBounds = computed(() => {
    const h = this.historique();
    if (!h) return { min: 0, max: 1 };
    const vals = h.points.map((p) => p.valeur).filter((v): v is number => v != null);
    if (h.valeurMinRef != null) vals.push(h.valeurMinRef);
    if (h.valeurMaxRef != null) vals.push(h.valeurMaxRef);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = (max - min || 1) * 0.15;
    return { min: min - pad, max: max + pad };
  });

  readonly chartPoints = computed(() => {
    const h = this.historique();
    if (!h) return [];
    const pts = h.points.filter((p) => p.valeur != null);
    const b = this.chartBounds();
    const span = b.max - b.min || 1;
    return pts.map((p, i) => ({
      ...p,
      x: pts.length === 1 ? 332 : 68 + (i * 528) / (pts.length - 1),
      y: 170 - (((p.valeur as number) - b.min) / span) * 140,
    }));
  });

  readonly polylinePoints = computed(() => this.chartPoints().map((p) => `${p.x},${p.y}`).join(' '));

  readonly refBand = computed(() => {
    const h = this.historique();
    if (!h || h.valeurMinRef == null || h.valeurMaxRef == null) return null;
    const b = this.chartBounds();
    const span = b.max - b.min || 1;
    const yTop = 170 - ((h.valeurMaxRef - b.min) / span) * 140;
    const yBot = 170 - ((h.valeurMinRef - b.min) / span) * 140;
    return { y: Math.min(yTop, yBot), height: Math.max(2, Math.abs(yBot - yTop)) };
  });

  ngOnInit(): void {
    const qpPatient = Number(this.route.snapshot.queryParamMap.get('patientId'));
    if (this.isMedecin()) {
      this.rdvApi.mesPatients().subscribe({
        next: (list) => {
          const authList = list.filter((p) => p.dossierAutorise);
          this.authorizedPatients.set(authList);
          const pick = qpPatient && authList.some((p) => p.patientId === qpPatient) ? qpPatient : authList[0]?.patientId ?? 0;
          this.patientId.set(pick);
          if (pick > 0) this.loadAnalyses();
        },
        error: () => this.error.set('Impossible de charger vos patients autorisés.'),
      });
    } else {
      const id = this.auth.currentUser()?.id ?? 0;
      this.patientId.set(id);
      if (id > 0) this.loadAnalyses();
    }
  }

  onPatientChange(id: number): void {
    this.patientId.set(Number(id));
    this.historique.set(null);
    this.loadAnalyses();
  }

  loadAnalyses(): void {
    if (this.patientId() <= 0) return;
    this.loading.set(true);
    this.error.set(null);
    this.dossierApi
      .listAnalyses(this.patientId(), { categorie: this.categorieFilter() || undefined })
      .subscribe({
        next: (list) => {
          this.analyses.set(list);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err.error?.message || 'Impossible de charger les analyses.');
        },
      });
  }

  openChart(nom: string): void {
    this.dossierApi.getAnalyseHistorique(this.patientId(), nom).subscribe({
      next: (h) => this.historique.set(h),
      error: (err) => this.notifications.error(err.error?.message || 'Impossible de charger la courbe.'),
    });
  }

  openCreate(): void {
    this.form.reset({
      nomAnalyse: '',
      categorie: 'BIOCHIMIE',
      datePrelevement: new Date().toISOString().slice(0, 10),
      valeurNumerique: null,
      unite: '',
      valeurMinRef: null,
      valeurMaxRef: null,
      laboratoire: '',
    });
    this.modalOpen.set(true);
  }

  save(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.dossierApi
      .createAnalyse({
        patientId: this.patientId(),
        nomAnalyse: v.nomAnalyse!.trim(),
        categorie: v.categorie!,
        datePrelevement: v.datePrelevement || undefined,
        valeurNumerique: v.valeurNumerique,
        unite: v.unite || undefined,
        valeurMinRef: v.valeurMinRef,
        valeurMaxRef: v.valeurMaxRef,
        laboratoire: v.laboratoire || undefined,
      })
      .subscribe({
        next: () => {
          this.modalOpen.set(false);
          this.notifications.success('Analyse enregistrée.');
          this.loadAnalyses();
        },
        error: (err) => this.notifications.error(err.error?.message || 'Erreur lors de la création.'),
      });
  }

  valider(id: string, approuve: boolean): void {
    this.dossierApi.validerAnalyse(id, approuve).subscribe({
      next: () => {
        this.notifications.success(approuve ? 'Analyse validée.' : 'Analyse rejetée.');
        this.loadAnalyses();
      },
      error: (err) => this.notifications.error(err.error?.message || 'Action refusée.'),
    });
  }
}
