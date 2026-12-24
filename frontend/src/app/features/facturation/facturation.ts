import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmationDialog } from '../../shared/components/confirmation-dialog/confirmation-dialog';
import { DataTable, TableColumn } from '../../shared/components/data-table/data-table';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { Facture, Paiement, StatutFacture } from '../../shared/models';
import { FacturationService } from './facturation.service';

@Component({
  selector: 'app-facturation',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Icon,
    PageHeader,
    StatCard,
    SearchBar,
    StatusBadge,
    DataTable,
    ConfirmationDialog,
  ],
  template: `
    <app-page-header
      title="Facturation & Paiements"
      subtitle="Suivi des factures, statuts de règlement et historique des paiements."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Facturation' }]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadData()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
      @if (canManage()) {
        <button type="button" class="btn btn-primary" (click)="openCreateModal()">
          <app-icon name="plus" [size]="16" /> Nouvelle facture
        </button>
      }
    </app-page-header>

    @if (loadError()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ loadError() }}</span>
        <button type="button" class="btn btn-secondary btn-sm" (click)="loadData()">Réessayer</button>
      </div>
    } @else {
      <div class="alert mb-4" [class.alert-success]="apiLive()" [class.alert-warning]="!apiLive()">
        <app-icon [name]="apiLive() ? 'check-circle' : 'alert'" [size]="18" />
        <span class="flex-1">
          @if (apiLive()) {
            <strong>API facturation-service connectée</strong> via l'API Gateway (<code>/api/factures</code> &amp; <code>/api/paiements</code>).
          } @else {
            <strong>Mode démonstration actif</strong> (aucune donnée serveur affichée).
          }
        </span>
      </div>
    }

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Total facturé" [value]="totalFacture() + ' DT'" icon="receipt" tone="navy" />
      <app-stat-card label="Encaissé (payées)" [value]="totalByStatut('PAYEE') + ' DT'" icon="check-circle" tone="success" />
      <app-stat-card label="À régler" [value]="totalPending() + ' DT'" icon="clock" tone="warning" />
      <app-stat-card label="En retard" [value]="totalByStatut('EN_RETARD') + ' DT'" icon="alert" tone="danger" />
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="tabs">
          <button type="button" class="tab-btn" [class.active]="tab() === 'factures'" (click)="tab.set('factures')">
            <app-icon name="receipt" [size]="15" /> Factures ({{ factures().length }})
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'paiements'" (click)="tab.set('paiements')">
            <app-icon name="credit-card" [size]="15" /> Historique paiements ({{ paiements().length }})
          </button>
        </div>
        <div class="toolbar-group">
          <app-search-bar [(value)]="search" placeholder="Rechercher par numéro, patient..." />
          @if (tab() === 'factures') {
            <select class="filter-select" [ngModel]="statutFilter()" (ngModelChange)="statutFilter.set($event)">
              <option value="">Tous statuts</option>
              <option value="PAYEE">Payée</option>
              <option value="NON_PAYEE">Non payée</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="EN_RETARD">En retard</option>
              <option value="ANNULEE">Annulée</option>
            </select>
          }
        </div>
      </div>

      @if (loading()) {
        <div class="state-box"><span class="spinner"></span><span>Chargement depuis la passerelle API...</span></div>
      } @else if (tab() === 'factures') {
        <app-data-table
          [columns]="factureColumns"
          [totalItems]="filteredFactures().length"
          [pageSize]="8"
          [(page)]="page"
          emptyTitle="Aucune facture enregistrée"
          emptyMessage="Créez une nouvelle facture pour un patient."
        >
          @for (f of filteredFactures(); track f.id) {
            <tr>
              <td class="fw-600">{{ f.numero }}</td>
              <td>{{ f.patientNom }}</td>
              <td class="text-secondary">{{ f.praticienNom }}</td>
              <td>{{ f.dateEmission }}</td>
              <td>{{ f.dateEcheance }}</td>
              <td class="fw-700" style="text-align:right">{{ f.montantTTC.toFixed(2) }} DT</td>
              <td><app-status-badge [status]="f.statut" /></td>
              <td style="text-align:right">
                <div class="flex gap-2 justify-end">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="selectedFacture.set(f)">
                    <app-icon name="eye" [size]="14" /> Détails
                  </button>
                  @if (canPay(f)) {
                    <button type="button" class="btn btn-primary btn-sm" (click)="payTarget.set(f)">
                      Payer
                    </button>
                  }
                </div>
              </td>
            </tr>
          }
        </app-data-table>
      } @else {
        <app-data-table
          [columns]="paiementColumns"
          [totalItems]="filteredPaiements().length"
          [pageSize]="8"
          [(page)]="page"
          emptyTitle="Aucun paiement enregistré"
          emptyMessage="Les règlements de factures apparaîtront ici."
        >
          @for (p of filteredPaiements(); track p.id) {
            <tr>
              <td class="fw-600"><code>{{ p.reference }}</code></td>
              <td>{{ p.factureNumero }}</td>
              <td>{{ p.patientNom }}</td>
              <td>{{ p.date }}</td>
              <td><span class="chip">{{ p.methode }}</span></td>
              <td class="fw-700" style="text-align:right">{{ p.montant.toFixed(2) }} DT</td>
              <td><app-status-badge [status]="p.statut" /></td>
            </tr>
          }
        </app-data-table>
      }
    </div>

    <!-- Détails facture -->
    @if (selectedFacture(); as fac) {
      <div class="modal-backdrop" (click)="selectedFacture.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>Facture {{ fac.numero }}</h3>
              <span class="text-xs text-muted">Émise le {{ fac.dateEmission }} · Échéance {{ fac.dateEcheance }}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedFacture.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <div class="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <div class="text-xs text-muted">Patient</div>
                <strong>{{ fac.patientNom }}</strong>
              </div>
              <div>
                <div class="text-xs text-muted">Praticien</div>
                <strong>{{ fac.praticienNom }}</strong>
              </div>
              <app-status-badge [status]="fac.statut" />
            </div>

            @if (fac.lignes && fac.lignes.length > 0) {
              <div class="table-wrap" style="border:1px solid var(--ml-border);border-radius:10px">
                <table class="ml-table">
                  <thead><tr><th>Prestation</th><th style="text-align:center">Qté</th><th style="text-align:right">Prix unit.</th><th style="text-align:right">Total HT</th></tr></thead>
                  <tbody>
                    @for (l of fac.lignes; track l.libelle) {
                      <tr>
                        <td>{{ l.libelle }}</td>
                        <td style="text-align:center">{{ l.quantite }}</td>
                        <td style="text-align:right">{{ l.prixUnitaire.toFixed(2) }} DT</td>
                        <td style="text-align:right" class="fw-600">{{ (l.quantite * l.prixUnitaire).toFixed(2) }} DT</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            <div class="totals-box mt-4">
              <div><span>Total HT</span><span>{{ fac.montantHT.toFixed(2) }} DT</span></div>
              <div><span>TVA ({{ fac.tva }}%)</span><span>{{ (fac.montantTTC - fac.montantHT).toFixed(2) }} DT</span></div>
              <div class="grand"><span>Total TTC</span><strong>{{ fac.montantTTC.toFixed(2) }} DT</strong></div>
            </div>
          </div>
          <div class="modal-footer">
            @if (canPay(fac)) {
              <button type="button" class="btn btn-primary" (click)="payTarget.set(fac); selectedFacture.set(null)">
                Enregistrer un paiement
              </button>
            }
            @if (canManage() && canPay(fac)) {
              <button type="button" class="btn btn-danger-soft" (click)="cancelTarget.set(fac); selectedFacture.set(null)">
                Annuler la facture
              </button>
            }
            <button type="button" class="btn btn-secondary" (click)="selectedFacture.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <!-- Création facture -->
    @if (createModalOpen()) {
      <div class="modal-backdrop" (click)="createModalOpen.set(false)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Nouvelle facture médicale</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="createModalOpen.set(false)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="factureForm" (ngSubmit)="createFacture()">
            <div class="modal-body form-grid">
              <div class="form-field">
                <label class="form-label">ID Patient <span class="req">*</span></label>
                <input type="number" class="form-control" formControlName="patientId" min="1" />
              </div>
              <div class="form-field">
                <label class="form-label">Nom du patient <span class="req">*</span></label>
                <input class="form-control" formControlName="patientNom" placeholder="Ex. Amina Ben Salah" />
                @if (factureForm.controls.patientNom.touched && factureForm.controls.patientNom.invalid) {
                  <small class="text-danger">Nom du patient obligatoire.</small>
                }
              </div>
              <div class="form-field full">
                <label class="form-label">Praticien <span class="req">*</span></label>
                <input class="form-control" formControlName="praticienNom" placeholder="Ex. Dr. Yassine Mansour" />
                @if (factureForm.controls.praticienNom.touched && factureForm.controls.praticienNom.invalid) {
                  <small class="text-danger">Nom du praticien obligatoire.</small>
                }
              </div>
              <div class="form-field full">
                <label class="form-label">Prestation <span class="req">*</span></label>
                <input class="form-control" formControlName="libelle" placeholder="Ex. Consultation spécialisée" />
              </div>
              <div class="form-field">
                <label class="form-label">Montant HT (DT) <span class="req">*</span></label>
                <input type="number" step="0.01" class="form-control" formControlName="montantHT" min="1" />
                @if (factureForm.controls.montantHT.touched && factureForm.controls.montantHT.invalid) {
                  <small class="text-danger">Le montant doit être positif.</small>
                }
              </div>
              <div class="form-field">
                <label class="form-label">TVA (%)</label>
                <input type="number" step="1" class="form-control" formControlName="tva" min="0" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="createModalOpen.set(false)" [disabled]="saving()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving() || factureForm.invalid">
                @if (saving()) { <span class="spinner spinner-sm"></span> }
                Créer la facture
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Paiement facture -->
    @if (payTarget(); as pt) {
      <div class="modal-backdrop" (click)="payTarget.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Régler la facture {{ pt.numero }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="payTarget.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body form-grid">
            <div class="form-field full">
              <div class="text-sm text-muted">Montant TTC à régler</div>
              <strong style="font-size:1.3rem">{{ pt.montantTTC.toFixed(2) }} DT</strong>
            </div>
            <div class="form-field full">
              <label class="form-label">Méthode de paiement</label>
              <select class="form-control" [ngModel]="payMethode()" (ngModelChange)="payMethode.set($event)">
                <option value="CARTE">Carte bancaire</option>
                <option value="ESPECES">Espèces</option>
                <option value="VIREMENT">Virement</option>
                <option value="CHEQUE">Chèque</option>
              </select>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="payTarget.set(null)" [disabled]="saving()">Annuler</button>
            <button type="button" class="btn btn-primary" (click)="confirmPay()" [disabled]="saving()">
              @if (saving()) { <span class="spinner spinner-sm"></span> }
              Confirmer le paiement
            </button>
          </div>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="cancelTarget() !== null"
      title="Annuler cette facture"
      [message]="'Voulez-vous annuler la facture ' + (cancelTarget()?.numero ?? '') + ' ?'"
      confirmLabel="Annuler la facture"
      (confirmed)="confirmCancel()"
      (cancelled)="cancelTarget.set(null)"
    />
  `,
  styles: `
    .flex-1 { flex: 1; }
    .justify-end { justify-content: flex-end; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .totals-box {
      margin-left: auto; max-width: 260px; display: flex; flex-direction: column; gap: 6px;
      font-size: 0.88rem; color: var(--ml-text-secondary);
    }
    .totals-box div { display: flex; justify-content: space-between; }
    .totals-box .grand {
      border-top: 1px solid var(--ml-border); padding-top: 8px; margin-top: 4px;
      font-size: 1.05rem; color: var(--ml-navy); font-weight: 700;
    }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 6px; border-radius: 5px; font-size: 0.78rem; }
  `,
})
export class Facturation implements OnInit {
  private readonly api = inject(FacturationService);
  private readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly tab = signal<'factures' | 'paiements'>('factures');
  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly page = signal(1);
  readonly apiLive = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly factures = signal<Facture[]>([]);
  readonly paiements = signal<Paiement[]>([]);
  readonly selectedFacture = signal<Facture | null>(null);
  readonly createModalOpen = signal(false);
  readonly payTarget = signal<Facture | null>(null);
  readonly payMethode = signal<Paiement['methode']>('CARTE');
  readonly cancelTarget = signal<Facture | null>(null);

  readonly canManage = computed(() => this.auth.hasRole(['MEDECIN', 'ADMIN']));

  readonly factureForm = this.fb.nonNullable.group({
    patientId: [1, [Validators.required, Validators.min(1)]],
    patientNom: ['', [Validators.required, Validators.minLength(2)]],
    praticienNom: ['', [Validators.required, Validators.minLength(2)]],
    libelle: ['Consultation médicale', [Validators.required]],
    montantHT: [60, [Validators.required, Validators.min(1)]],
    tva: [7, [Validators.required, Validators.min(0)]],
  });

  readonly factureColumns: TableColumn[] = [
    { key: 'numero', label: 'N° Facture' },
    { key: 'patient', label: 'Patient' },
    { key: 'praticien', label: 'Praticien' },
    { key: 'emission', label: 'Émission' },
    { key: 'echeance', label: 'Échéance' },
    { key: 'montant', label: 'Montant TTC', align: 'right' },
    { key: 'statut', label: 'Statut' },
    { key: 'actions', label: 'Actions', align: 'right' },
  ];

  readonly paiementColumns: TableColumn[] = [
    { key: 'ref', label: 'Référence' },
    { key: 'facture', label: 'Facture' },
    { key: 'patient', label: 'Patient' },
    { key: 'date', label: 'Date' },
    { key: 'methode', label: 'Méthode' },
    { key: 'montant', label: 'Montant', align: 'right' },
    { key: 'statut', label: 'Statut' },
  ];

  readonly filteredFactures = computed(() => {
    const q = this.search().toLowerCase().trim();
    const s = this.statutFilter();
    return this.factures().filter(
      (f) => (!q || f.numero.toLowerCase().includes(q) || f.patientNom.toLowerCase().includes(q)) && (!s || f.statut === s)
    );
  });

  readonly filteredPaiements = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.paiements().filter(
      (p) => !q || p.reference.toLowerCase().includes(q) || p.patientNom.toLowerCase().includes(q) || p.factureNumero.toLowerCase().includes(q)
    );
  });

  ngOnInit(): void {
    this.loadData();
  }

  canPay(f: Facture): boolean {
    return f.statut === 'EN_ATTENTE' || f.statut === 'NON_PAYEE' || f.statut === 'EN_RETARD';
  }

  loadData(): void {
    if (this.auth.isDemoMode()) {
      this.apiLive.set(false);
      this.factures.set(this.demo.factures());
      this.paiements.set(this.demo.paiements());
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    const user = this.auth.currentUser();
    const patientId = this.auth.activeRole() === 'PATIENT' && user?.id ? user.id : undefined;

    this.api.listFactures(patientId).subscribe({
      next: (list) => {
        this.apiLive.set(true);
        this.factures.set(list);
        this.api.listPaiements().subscribe({
          next: (pays) => {
            this.paiements.set(pays);
            this.loading.set(false);
          },
          error: () => this.loading.set(false),
        });
      },
      error: (err) => {
        this.apiLive.set(false);
        this.loading.set(false);
        this.loadError.set(
          err.error?.message || "Impossible de charger les factures depuis facturation-service (:8083)."
        );
      },
    });
  }

  openCreateModal(): void {
    this.factureForm.reset({
      patientId: this.auth.currentUser()?.id ?? 1,
      patientNom: '',
      praticienNom: this.auth.hasRole(['MEDECIN']) ? this.auth.displayName() : '',
      libelle: 'Consultation médicale',
      montantHT: 60,
      tva: 7,
    });
    this.createModalOpen.set(true);
  }

  createFacture(): void {
    if (this.factureForm.invalid) {
      this.factureForm.markAllAsTouched();
      return;
    }
    const v = this.factureForm.getRawValue();
    const payload: Partial<Facture> = {
      patientId: Number(v.patientId),
      patientNom: v.patientNom.trim(),
      praticienNom: v.praticienNom.trim(),
      montantHT: Number(v.montantHT),
      tva: Number(v.tva),
      lignes: [{ libelle: v.libelle.trim(), quantite: 1, prixUnitaire: Number(v.montantHT) }],
    };

    if (this.auth.isDemoMode()) {
      const ttc = Math.round(v.montantHT * (1 + v.tva / 100) * 100) / 100;
      const local: Facture = {
        ...(payload as Facture),
        id: `fac-demo-${Date.now()}`,
        numero: `ML-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        dateEmission: new Date().toISOString().slice(0, 10),
        dateEcheance: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
        montantTTC: ttc,
        statut: 'EN_ATTENTE',
      };
      this.factures.update((l) => [local, ...l]);
      this.createModalOpen.set(false);
      this.notifications.info('Facture ajoutée localement (mode démonstration).');
      return;
    }

    this.saving.set(true);
    this.api.createFacture(payload).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.factures.update((l) => [created, ...l]);
        this.createModalOpen.set(false);
        this.notifications.success(`Facture ${created.numero} créée.`);
      },
      error: (err) => {
        this.saving.set(false);
        this.notifications.error(err.error?.message || 'Erreur lors de la création de la facture.');
      },
    });
  }

  confirmPay(): void {
    const f = this.payTarget();
    if (!f) return;
    if (this.auth.isDemoMode()) {
      this.factures.update((l) => l.map((x) => (x.id === f.id ? { ...x, statut: 'PAYEE' } : x)));
      this.payTarget.set(null);
      this.notifications.info('Paiement enregistré localement (mode démonstration).');
      return;
    }

    this.saving.set(true);
    this.api
      .createPaiement({
        factureId: f.id,
        montant: f.montantTTC,
        methode: this.payMethode(),
      })
      .subscribe({
        next: (p) => {
          this.saving.set(false);
          this.payTarget.set(null);
          this.factures.update((l) => l.map((x) => (x.id === f.id ? { ...x, statut: 'PAYEE' } : x)));
          this.paiements.update((l) => [p, ...l]);
          this.notifications.success(`Paiement ${p.reference} enregistré.`);
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.message || 'Erreur lors du paiement.');
        },
      });
  }

  confirmCancel(): void {
    const f = this.cancelTarget();
    if (!f) return;
    if (this.auth.isDemoMode()) {
      this.factures.update((l) => l.map((x) => (x.id === f.id ? { ...x, statut: 'ANNULEE' } : x)));
      this.cancelTarget.set(null);
      this.notifications.info('Facture annulée localement.');
      return;
    }

    this.api.annulerFacture(f.id).subscribe({
      next: (updated) => {
        this.factures.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
        this.cancelTarget.set(null);
        this.notifications.success(`Facture ${updated.numero} annulée.`);
      },
      error: (err) => {
        this.cancelTarget.set(null);
        this.notifications.error(err.error?.message || "Impossible d'annuler cette facture.");
      },
    });
  }

  totalFacture(): string {
    return this.factures()
      .filter((f) => f.statut !== 'ANNULEE')
      .reduce((acc, f) => acc + f.montantTTC, 0)
      .toFixed(2);
  }

  totalByStatut(s: StatutFacture): string {
    return this.factures()
      .filter((f) => f.statut === s)
      .reduce((acc, f) => acc + f.montantTTC, 0)
      .toFixed(2);
  }

  totalPending(): string {
    return this.factures()
      .filter((f) => f.statut === 'EN_ATTENTE' || f.statut === 'NON_PAYEE')
      .reduce((acc, f) => acc + f.montantTTC, 0)
      .toFixed(2);
  }
}
