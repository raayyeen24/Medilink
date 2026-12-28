import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SearchBar } from '../../../shared/components/search-bar/search-bar';
import { Consultation, RendezVous, TarifPraticien } from '../../../shared/models';
import { FacturationService } from '../../facturation/facturation.service';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

@Component({
  selector: 'app-praticien-consultations',
  imports: [FormsModule, ReactiveFormsModule, RouterLink, Icon, PageHeader, SearchBar],
  template: `
    <app-page-header
      title="Consultations & Prescriptions"
      subtitle="Rédigez vos actes médicaux à partir d'un rendez-vous, ajoutez diagnostic/ordonnance et générez la facture."
      [breadcrumbs]="[
        { label: 'Espace Praticien', route: '/praticien/dashboard' },
        { label: 'Consultations' }
      ]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadAll()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
      <button type="button" class="btn btn-primary" (click)="openCreate()">
        <app-icon name="plus" [size]="16" /> Nouvelle consultation
      </button>
    </app-page-header>

    @if (error()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ error() }}</span>
        <button type="button" class="btn btn-secondary btn-sm" (click)="loadAll()">Réessayer</button>
      </div>
    }

    <div class="toolbar">
      <app-search-bar [(value)]="search" placeholder="Rechercher un patient, motif ou diagnostic..." />
      <a routerLink="/praticien/tarifs" class="btn btn-secondary btn-sm">
        <app-icon name="tag" [size]="15" /> Gérer mes tarifs
      </a>
    </div>

    @if (loading()) {
      <div class="card state-box"><span class="spinner"></span><span>Chargement des consultations...</span></div>
    } @else if (filtered().length === 0) {
      <div class="card empty-state">
        <div class="empty-icon"><app-icon name="clipboard" [size]="26" /></div>
        <h3>Aucune consultation enregistrée</h3>
        <p class="text-sm text-muted">Créez une consultation à partir d'un rendez-vous confirmé pour consigner le diagnostic et émettre la facture.</p>
        <button type="button" class="btn btn-primary btn-sm mt-2" (click)="openCreate()">Enregistrer une consultation</button>
      </div>
    } @else {
      <div class="grid grid-2">
        @for (c of filtered(); track c.id) {
          <article class="card cons-card">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="fw-700">{{ c.patientNom }}</div>
                <div class="text-xs text-muted">
                  {{ c.dateConsultation }} · <code>{{ c.id }}</code>
                  @if (c.rendezVousId) { · RDV <code>{{ c.rendezVousId }}</code> }
                </div>
              </div>
              @if (c.tarifMontant) {
                <span class="chip chip-turquoise">{{ c.tarifMontant.toFixed(2) }} DT HT</span>
              }
            </div>
            <div>
              <div class="text-xs text-muted">Motif</div>
              <div class="fw-600">{{ c.motif }}</div>
            </div>
            @if (c.diagnostic) {
              <div>
                <div class="text-xs text-muted">Diagnostic</div>
                <div class="text-sm">{{ c.diagnostic }}</div>
              </div>
            }
            @if (c.prescriptions) {
              <div class="rx-box">
                <div class="text-xs fw-700">Prescriptions</div>
                <div class="text-sm">{{ c.prescriptions }}</div>
              </div>
            }
            <div class="flex gap-2 justify-end flex-wrap mt-2">
              <button type="button" class="btn btn-secondary btn-sm" (click)="selected.set(c)">
                <app-icon name="eye" [size]="14" /> Détails
              </button>
              <button type="button" class="btn btn-secondary btn-sm" (click)="openEdit(c)">
                <app-icon name="edit" [size]="14" /> Modifier
              </button>
              <button type="button" class="btn btn-primary btn-sm" (click)="openInvoiceModal(c)">
                <app-icon name="receipt" [size]="14" /> Facturer
              </button>
            </div>
          </article>
        }
      </div>
    }

    <!-- Détails -->
    @if (selected(); as c) {
      <div class="modal-backdrop" (click)="selected.set(null)">
        <div class="modal-panel modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>Consultation — {{ c.patientNom }}</h3>
              <span class="text-xs text-muted">{{ c.dateConsultation }} · {{ c.cabinetNom || 'Cabinet médical' }}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selected.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body detail-stack">
            <div><small>Motif</small><strong>{{ c.motif }}</strong></div>
            @if (c.symptomes) { <div><small>Symptômes</small><p>{{ c.symptomes }}</p></div> }
            @if (c.observations) { <div><small>Observations</small><p>{{ c.observations }}</p></div> }
            @if (c.diagnostic) { <div><small>Diagnostic</small><p>{{ c.diagnostic }}</p></div> }
            @if (c.compteRendu) { <div><small>Compte rendu</small><p>{{ c.compteRendu }}</p></div> }
            @if (c.prescriptions) { <div class="rx-box"><small>Prescriptions</small><p>{{ c.prescriptions }}</p></div> }
          </div>
          <div class="modal-footer">
            <a class="btn btn-secondary" [routerLink]="['/praticien/dossiers']" [queryParams]="{ patientId: c.patientId }">
              <app-icon name="folder" [size]="15" /> Voir dossier médical
            </a>
            <button type="button" class="btn btn-primary" (click)="openInvoiceModal(c); selected.set(null)">
              <app-icon name="receipt" [size]="15" /> Facturer
            </button>
            <button type="button" class="btn btn-secondary" (click)="selected.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <!-- Créer / Modifier Consultation -->
    @if (formOpen()) {
      <div class="modal-backdrop" (click)="formOpen.set(false)">
        <div class="modal-panel modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editing() ? 'Modifier la consultation' : 'Nouvelle consultation médicale' }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="formOpen.set(false)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="form" (ngSubmit)="saveConsultation()">
            <div class="modal-body form-grid">
              @if (!editing()) {
                <div class="form-field full">
                  <label class="form-label">Rendez-vous associé (recommandé)</label>
                  <select class="form-control" formControlName="rendezVousId" (change)="onRdvSelected($any($event.target).value)">
                    <option value="">— Sans rendez-vous lié —</option>
                    @for (r of eligibleRdvs(); track r.id) {
                      <option [value]="r.id">{{ r.date }} {{ r.heure }} · {{ r.patientNom }} ({{ r.statut }})</option>
                    }
                  </select>
                </div>
                <div class="form-field">
                  <label class="form-label">ID Patient <span class="req">*</span></label>
                  <input type="number" class="form-control" formControlName="patientId" min="1" />
                </div>
                <div class="form-field">
                  <label class="form-label">Nom du patient <span class="req">*</span></label>
                  <input class="form-control" formControlName="patientNom" placeholder="Ex. Amina Ben Salah" />
                </div>
              }
              <div class="form-field">
                <label class="form-label">Date de consultation <span class="req">*</span></label>
                <input type="date" class="form-control" formControlName="dateConsultation" />
              </div>
              <div class="form-field">
                <label class="form-label">Tarif indicatif HT (DT)</label>
                <input type="number" step="0.01" min="0" class="form-control" formControlName="tarifMontant" />
              </div>
              <div class="form-field full">
                <label class="form-label">Motif <span class="req">*</span></label>
                <input class="form-control" formControlName="motif" placeholder="Ex. Suivi tension artérielle" />
              </div>
              <div class="form-field">
                <label class="form-label">Symptômes</label>
                <textarea class="form-control" rows="2" formControlName="symptomes"></textarea>
              </div>
              <div class="form-field">
                <label class="form-label">Observations cliniques</label>
                <textarea class="form-control" rows="2" formControlName="observations"></textarea>
              </div>
              <div class="form-field full">
                <label class="form-label">Diagnostic</label>
                <textarea class="form-control" rows="2" formControlName="diagnostic"></textarea>
              </div>
              <div class="form-field full">
                <label class="form-label">Compte rendu</label>
                <textarea class="form-control" rows="3" formControlName="compteRendu"></textarea>
              </div>
              <div class="form-field full">
                <label class="form-label">Prescriptions / Ordonnance</label>
                <textarea class="form-control" rows="3" formControlName="prescriptions" placeholder="Médicaments, posologie, durée..."></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="formOpen.set(false)" [disabled]="saving()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving() || form.invalid">
                @if (saving()) { <span class="spinner spinner-sm"></span> }
                {{ editing() ? 'Enregistrer' : 'Créer la consultation' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Facturer une consultation -->
    @if (invoiceTarget(); as c) {
      <div class="modal-backdrop" (click)="invoiceTarget.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Facturer la consultation {{ c.id }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="invoiceTarget.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body form-grid">
            <div class="form-field full">
              <div class="text-sm text-muted">Patient</div>
              <strong>{{ c.patientNom }} (#{{ c.patientId }})</strong>
            </div>
            <div class="form-field full">
              <label class="form-label">Sélectionner un tarif configuré <span class="req">*</span></label>
              @if (activeTarifs().length === 0) {
                <div class="alert alert-warning">
                  <app-icon name="alert" [size]="16" />
                  <span>
                    Aucun tarif actif. <a routerLink="/praticien/tarifs" (click)="invoiceTarget.set(null)">Créez d'abord vos tarifs</a> ou saisissez un montant ci-dessous.
                  </span>
                </div>
              } @else {
                <select class="form-control" [ngModel]="selectedTarifId()" (ngModelChange)="selectedTarifId.set($event)">
                  <option value="">— Choisir un tarif —</option>
                  @for (t of activeTarifs(); track t.id) {
                    <option [value]="t.id">{{ t.nom }} — {{ t.montantHT.toFixed(2) }} DT HT (+{{ t.tva }}% TVA)</option>
                  }
                </select>
              }
            </div>
            <div class="form-field full">
              <label class="form-label">Description de la facture</label>
              <input class="form-control" [ngModel]="invoiceDescription()" (ngModelChange)="invoiceDescription.set($event)" />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="invoiceTarget.set(null)" [disabled]="saving()">Annuler</button>
            <button type="button" class="btn btn-primary" [disabled]="saving() || !selectedTarifId()" (click)="emitInvoice()">
              @if (saving()) { <span class="spinner spinner-sm"></span> }
              Émettre la facture
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .flex-1 { flex: 1; }
    .justify-end { justify-content: flex-end; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .cons-card { display: flex; flex-direction: column; gap: 10px; }
    .rx-box {
      padding: 10px 12px; border-radius: 10px;
      background: var(--ml-violet-soft); color: var(--ml-navy);
      white-space: pre-line;
    }
    .detail-stack { display: flex; flex-direction: column; gap: 12px; }
    .detail-stack small { display: block; font-size: 0.72rem; color: var(--ml-text-muted); font-weight: 700; text-transform: uppercase; margin-bottom: 2px; }
    .detail-stack p { margin: 0; white-space: pre-line; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.76rem; }
  `,
})
export class PraticienConsultations implements OnInit {
  private readonly rdvApi = inject(RendezvousService);
  private readonly facApi = inject(FacturationService);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly consultations = signal<Consultation[]>([]);
  readonly rdvs = signal<RendezVous[]>([]);
  readonly tarifs = signal<TarifPraticien[]>([]);
  readonly search = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly selected = signal<Consultation | null>(null);
  readonly formOpen = signal(false);
  readonly editing = signal<Consultation | null>(null);
  readonly invoiceTarget = signal<Consultation | null>(null);
  readonly selectedTarifId = signal('');
  readonly invoiceDescription = signal('');

  readonly activeTarifs = computed(() => this.tarifs().filter((t) => t.actif));
  readonly eligibleRdvs = computed(() =>
    this.rdvs().filter((r) => r.statut === 'CONFIRME' || r.statut === 'TERMINE')
  );

  readonly filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    if (!q) return this.consultations();
    return this.consultations().filter(
      (c) =>
        c.patientNom.toLowerCase().includes(q) ||
        c.motif.toLowerCase().includes(q) ||
        (c.diagnostic ?? '').toLowerCase().includes(q)
    );
  });

  readonly form = this.fb.nonNullable.group({
    rendezVousId: [''],
    patientId: [0, [Validators.required, Validators.min(1)]],
    patientNom: ['', [Validators.required]],
    dateConsultation: [new Date().toISOString().slice(0, 10), [Validators.required]],
    motif: ['', [Validators.required, Validators.maxLength(500)]],
    symptomes: [''],
    observations: [''],
    diagnostic: [''],
    compteRendu: [''],
    prescriptions: [''],
    tarifMontant: [null as number | null],
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.error.set(null);
    this.rdvApi.listConsultations().subscribe({
      next: (list) => {
        this.consultations.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message || 'Impossible de charger les consultations.');
      },
    });
    this.rdvApi.list().subscribe({ next: (list) => this.rdvs.set(list) });
    this.facApi.listTarifs().subscribe({ next: (list) => this.tarifs.set(list) });
  }

  onRdvSelected(rdvId: string): void {
    const r = this.rdvs().find((x) => x.id === rdvId);
    if (r) {
      this.form.patchValue({
        patientId: r.patientId,
        patientNom: r.patientNom,
        dateConsultation: r.date,
        motif: r.motif,
      });
    }
  }

  openCreate(): void {
    this.editing.set(null);
    this.form.reset({
      rendezVousId: '',
      patientId: 0,
      patientNom: '',
      dateConsultation: new Date().toISOString().slice(0, 10),
      motif: '',
      symptomes: '',
      observations: '',
      diagnostic: '',
      compteRendu: '',
      prescriptions: '',
      tarifMontant: null,
    });
    this.formOpen.set(true);
  }

  openEdit(c: Consultation): void {
    this.editing.set(c);
    this.form.reset({
      rendezVousId: c.rendezVousId ?? '',
      patientId: c.patientId,
      patientNom: c.patientNom,
      dateConsultation: c.dateConsultation,
      motif: c.motif,
      symptomes: c.symptomes ?? '',
      observations: c.observations ?? '',
      diagnostic: c.diagnostic ?? '',
      compteRendu: c.compteRendu ?? '',
      prescriptions: c.prescriptions ?? '',
      tarifMontant: c.tarifMontant ?? null,
    });
    this.formOpen.set(true);
  }

  saveConsultation(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const editing = this.editing();
    const user = this.auth.currentUser();

    this.saving.set(true);
    if (editing) {
      this.rdvApi
        .updateConsultation(editing.id, {
          dateConsultation: v.dateConsultation,
          motif: v.motif.trim(),
          symptomes: v.symptomes.trim() || undefined,
          observations: v.observations.trim() || undefined,
          diagnostic: v.diagnostic.trim() || undefined,
          compteRendu: v.compteRendu.trim() || undefined,
          prescriptions: v.prescriptions.trim() || undefined,
          tarifMontant: v.tarifMontant ?? undefined,
        })
        .subscribe({
          next: (saved) => {
            this.saving.set(false);
            this.consultations.update((l) => l.map((x) => (x.id === saved.id ? saved : x)));
            this.formOpen.set(false);
            this.notifications.success('Consultation mise à jour.');
          },
          error: (err) => {
            this.saving.set(false);
            this.notifications.error(err.error?.message || 'Erreur lors de la mise à jour.');
          },
        });
    } else {
      this.rdvApi
        .createConsultation({
          rendezVousId: v.rendezVousId || undefined,
          patientId: Number(v.patientId),
          patientNom: v.patientNom.trim(),
          praticienNom: this.auth.displayName(),
          cabinetNom: user?.cabinetNom ?? undefined,
          dateConsultation: v.dateConsultation,
          motif: v.motif.trim(),
          symptomes: v.symptomes.trim() || undefined,
          observations: v.observations.trim() || undefined,
          diagnostic: v.diagnostic.trim() || undefined,
          compteRendu: v.compteRendu.trim() || undefined,
          prescriptions: v.prescriptions.trim() || undefined,
          tarifMontant: v.tarifMontant ?? undefined,
        })
        .subscribe({
          next: (saved) => {
            this.saving.set(false);
            this.consultations.update((l) => [saved, ...l]);
            this.formOpen.set(false);
            this.notifications.success('Consultation enregistrée et patient notifié.');
          },
          error: (err) => {
            this.saving.set(false);
            this.notifications.error(err.error?.message || 'Erreur lors de la création de la consultation.');
          },
        });
    }
  }

  openInvoiceModal(c: Consultation): void {
    this.invoiceTarget.set(c);
    this.selectedTarifId.set(this.activeTarifs()[0]?.id ?? '');
    this.invoiceDescription.set(`Consultation — ${c.motif}`);
  }

  emitInvoice(): void {
    const c = this.invoiceTarget();
    const tarifId = this.selectedTarifId();
    if (!c || !tarifId) return;

    this.saving.set(true);
    this.facApi
      .createFacture({
        rendezVousId: c.rendezVousId ?? undefined,
        consultationId: c.id,
        tarifId,
        patientId: c.patientId,
        patientNom: c.patientNom,
        praticienNom: c.praticienNom,
        cabinetNom: c.cabinetNom ?? undefined,
        description: this.invoiceDescription().trim() || undefined,
        statut: 'NON_PAYEE',
      })
      .subscribe({
        next: (fac) => {
          this.saving.set(false);
          this.invoiceTarget.set(null);
          this.notifications.success(`Facture ${fac.numero} émise (${fac.montantTTC.toFixed(2)} DT TTC).`);
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.message || "Impossible d'émettre la facture.");
        },
      });
  }
}
