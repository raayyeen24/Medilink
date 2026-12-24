import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DemoDataService } from '../../core/services/demo-data.service';
import { DataTable, TableColumn } from '../../shared/components/data-table/data-table';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { Facture, StatutFacture } from '../../shared/models';

@Component({
  selector: 'app-facturation',
  imports: [FormsModule, Icon, PageHeader, StatCard, SearchBar, StatusBadge, DataTable],
  template: `
    <app-page-header
      title="Facturation & Paiements"
      subtitle="Suivi des factures, statuts de règlement et historique des paiements."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Facturation' }]"
    />

    <div class="alert alert-info mb-4">
      <app-icon name="info" [size]="18" />
      <span>
        Le microservice <code>facturation-service (:8083)</code> expose actuellement <code>GET /api/factures/ping</code>.
        Aucun paiement réel n’est traité : cette interface présente des <strong>données de démonstration</strong>.
      </span>
    </div>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Total facturé" [value]="totalFacture() + ' DT'" icon="receipt" tone="navy" />
      <app-stat-card label="Encaissé (payées)" [value]="totalByStatut('PAYEE') + ' DT'" icon="check-circle" tone="success" />
      <app-stat-card label="En attente" [value]="totalByStatut('EN_ATTENTE') + ' DT'" icon="clock" tone="warning" />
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
              <option value="EN_ATTENTE">En attente</option>
              <option value="EN_RETARD">En retard</option>
              <option value="ANNULEE">Annulée</option>
            </select>
          }
        </div>
      </div>

      @if (tab() === 'factures') {
        <app-data-table
          [columns]="factureColumns"
          [totalItems]="filteredFactures().length"
          [pageSize]="8"
          [(page)]="page"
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
                <button type="button" class="btn btn-secondary btn-sm" (click)="selectedFacture.set(f)">
                  <app-icon name="eye" [size]="14" /> Détails
                </button>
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

            <div class="totals-box mt-4">
              <div><span>Total HT</span><span>{{ fac.montantHT.toFixed(2) }} DT</span></div>
              <div><span>TVA (7%)</span><span>{{ fac.tva.toFixed(2) }} DT</span></div>
              <div class="grand"><span>Total TTC</span><strong>{{ fac.montantTTC.toFixed(2) }} DT</strong></div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="selectedFacture.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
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
export class Facturation {
  private readonly demo = inject(DemoDataService);

  readonly tab = signal<'factures' | 'paiements'>('factures');
  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly page = signal(1);
  readonly selectedFacture = signal<Facture | null>(null);

  readonly factures = this.demo.factures;
  readonly paiements = this.demo.paiements;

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
}
