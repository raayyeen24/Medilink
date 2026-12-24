import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { DemoDataService } from '../../../core/services/demo-data.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmationDialog } from '../../../shared/components/confirmation-dialog/confirmation-dialog';
import { DataTable, TableColumn } from '../../../shared/components/data-table/data-table';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SearchBar } from '../../../shared/components/search-bar/search-bar';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { RendezVous } from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

@Component({
  selector: 'app-praticien-rendezvous',
  imports: [
    FormsModule,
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
      [title]="demandesOnly() ? 'Demandes de réservation' : 'Mes rendez-vous'"
      [subtitle]="demandesOnly()
        ? 'Validez ou refusez les nouvelles demandes de consultation adressées à votre cabinet.'
        : 'Suivez tous vos rendez-vous : demandes en attente, confirmés, refusés, annulés et historique.'"
      [breadcrumbs]="[
        { label: 'Tableau de bord', route: '/praticien/dashboard' },
        { label: demandesOnly() ? 'Demandes de réservation' : 'Mes rendez-vous' }
      ]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadRdv()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
    </app-page-header>

    @if (errorMsg()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ errorMsg() }}</span>
        <button type="button" class="btn btn-sm btn-secondary" (click)="loadRdv()">Réessayer</button>
      </div>
    }

    <div class="grid grid-4 mb-4">
      <app-stat-card label="En attente" [value]="count('EN_ATTENTE')" icon="clock" tone="warning" />
      <app-stat-card label="Confirmés" [value]="count('CONFIRME')" icon="check-circle" tone="success" />
      <app-stat-card label="Refusés" [value]="count('REFUSE')" icon="x" tone="danger" />
      <app-stat-card label="Terminés / Historique" [value]="count('TERMINE')" icon="activity" tone="navy" />
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn" [class.active]="statutFilter() === 'EN_ATTENTE'" (click)="setFilter('EN_ATTENTE')">
            <app-icon name="bell" [size]="15" /> En attente ({{ count('EN_ATTENTE') }})
          </button>
          <button type="button" class="tab-btn" [class.active]="statutFilter() === 'CONFIRME'" (click)="setFilter('CONFIRME')">
            <app-icon name="check-circle" [size]="15" /> Confirmés ({{ count('CONFIRME') }})
          </button>
          <button type="button" class="tab-btn" [class.active]="statutFilter() === 'REFUSE'" (click)="setFilter('REFUSE')">
            <app-icon name="x" [size]="15" /> Refusés ({{ count('REFUSE') }})
          </button>
          <button type="button" class="tab-btn" [class.active]="statutFilter() === 'ANNULE'" (click)="setFilter('ANNULE')">
            Annulés ({{ count('ANNULE') }})
          </button>
          <button type="button" class="tab-btn" [class.active]="statutFilter() === ''" (click)="setFilter('')">
            Historique complet ({{ rdvs().length }})
          </button>
        </div>

        <div class="toolbar-group">
          <app-search-bar [(value)]="search" placeholder="Patient, motif, référence..." />
          <input type="date" class="filter-select" [ngModel]="dateFilter()" (ngModelChange)="dateFilter.set($event); page.set(1)" aria-label="Filtrer par date" />
        </div>
      </div>

      @if (loading()) {
        <div class="state-box"><span class="spinner"></span><span>Chargement de vos rendez-vous...</span></div>
      } @else {
        <app-data-table
          [columns]="columns"
          [totalItems]="filteredRdv().length"
          [pageSize]="8"
          [(page)]="page"
          emptyTitle="Aucun rendez-vous dans cette vue"
          emptyMessage="Aucune demande ou consultation ne correspond à vos filtres."
        >
          @for (rdv of pagedRdv(); track rdv.id) {
            <tr>
              <td>
                <div class="fw-600">{{ rdv.date }}</div>
                <div class="text-xs text-muted">{{ rdv.heure }} · {{ rdv.dureeMinutes }} min</div>
              </td>
              <td>
                <div class="fw-600">{{ rdv.patientNom }}</div>
                <div class="text-xs text-muted">Patient #{{ rdv.patientId }} · {{ rdv.id }}</div>
              </td>
              <td>
                <app-status-badge [status]="rdv.type" [dot]="false" />
                @if (rdv.type === 'DOMICILE' && rdv.adresseDomicile) {
                  <div class="text-xs text-muted mt-1">{{ rdv.adresseDomicile }}</div>
                }
              </td>
              <td class="text-secondary" style="max-width:240px">{{ rdv.motif }}</td>
              <td><app-status-badge [status]="rdv.statut" /></td>
              <td style="text-align:right">
                <div class="flex gap-2 justify-end">
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedRdv.set(rdv)" title="Voir les détails">
                    <app-icon name="eye" [size]="16" />
                  </button>
                  @if (rdv.statut === 'EN_ATTENTE') {
                    <button
                      type="button"
                      class="btn btn-sm btn-accept"
                      [disabled]="busyId() === rdv.id"
                      (click)="accepter(rdv)"
                      title="Accepter"
                    >
                      <app-icon name="check" [size]="14" /> Accepter
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm btn-danger-soft"
                      [disabled]="busyId() === rdv.id"
                      (click)="refuseTarget.set(rdv)"
                      title="Refuser"
                    >
                      <app-icon name="x" [size]="14" /> Refuser
                    </button>
                  }
                  @if (rdv.statut === 'CONFIRME') {
                    <button
                      type="button"
                      class="btn btn-sm btn-secondary"
                      [disabled]="busyId() === rdv.id"
                      (click)="terminer(rdv)"
                    >
                      Terminer
                    </button>
                  }
                </div>
              </td>
            </tr>
          }
        </app-data-table>
      }
    </div>

    @if (selectedRdv(); as r) {
      <div class="modal-backdrop" (click)="selectedRdv.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>Demande {{ r.id }}</h3>
              <span class="text-xs text-muted">{{ r.date }} à {{ r.heure }} ({{ r.dureeMinutes }} min)</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedRdv.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <div class="flex gap-2 mb-4">
              <app-status-badge [status]="r.statut" />
              <app-status-badge [status]="r.type" [dot]="false" />
            </div>
            <div class="detail-grid">
              <div><small>Patient</small><strong>{{ r.patientNom }} (#{{ r.patientId }})</strong></div>
              <div><small>Consultation</small><strong>{{ r.type }}</strong></div>
              <div><small>Établissement</small><strong>{{ r.cabinetNom }}</strong></div>
              <div><small>Spécialité</small><strong>{{ r.specialite }}</strong></div>
              <div class="full"><small>Motif de consultation</small><strong>{{ r.motif }}</strong></div>
              @if (r.type === 'DOMICILE') {
                <div class="full">
                  <small>Adresse de visite à domicile</small>
                  <strong>{{ r.adresseDomicile || 'Non précisée' }}</strong>
                  @if (r.latitude != null && r.longitude != null) {
                    <div class="text-xs text-muted mt-1">
                      GPS : {{ r.latitude.toFixed(5) }}, {{ r.longitude.toFixed(5) }} ·
                      <a [href]="'https://www.openstreetmap.org/?mlat=' + r.latitude + '&mlon=' + r.longitude + '#map=16/' + r.latitude + '/' + r.longitude" target="_blank" rel="noopener">
                        Ouvrir sur la carte
                      </a>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
          <div class="modal-footer">
            @if (r.statut === 'EN_ATTENTE') {
              <button type="button" class="btn btn-primary" (click)="accepter(r); selectedRdv.set(null)">
                <app-icon name="check" [size]="15" /> Accepter
              </button>
              <button type="button" class="btn btn-danger-soft" (click)="refuseTarget.set(r); selectedRdv.set(null)">
                <app-icon name="x" [size]="15" /> Refuser
              </button>
            }
            @if (r.statut === 'CONFIRME') {
              <button type="button" class="btn btn-primary" (click)="terminer(r); selectedRdv.set(null)">Marquer terminé</button>
              <button type="button" class="btn btn-danger-soft" (click)="annuler(r); selectedRdv.set(null)">Annuler</button>
            }
            <button type="button" class="btn btn-secondary" (click)="selectedRdv.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="refuseTarget() !== null"
      title="Refuser ce rendez-vous"
      [message]="'Voulez-vous vraiment refuser la demande ' + (refuseTarget()?.id ?? '') + ' de ' + (refuseTarget()?.patientNom ?? '') + ' ?'"
      confirmLabel="Confirmer le refus"
      (confirmed)="confirmRefuse()"
      (cancelled)="refuseTarget.set(null)"
    />
  `,
  styles: `
    .flex-1 { flex: 1; }
    .justify-end { justify-content: flex-end; }
    .mt-1 { margin-top: 4px; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; color: var(--ml-text-muted); }
    .btn-accept { background: var(--ml-success-soft); color: #097254; border: 1px solid #bceadd; }
    .btn-accept:hover { background: #cef1e6; }
    .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .detail-grid .full { grid-column: 1 / -1; }
    .detail-grid small { display: block; font-size: 0.74rem; color: var(--ml-text-muted); margin-bottom: 2px; }
    .detail-grid strong { color: var(--ml-navy); font-size: 0.9rem; }
  `,
})
export class PraticienRendezvous implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  readonly demandesOnly = signal(false);
  readonly loading = signal(false);
  readonly errorMsg = signal('');
  readonly rdvs = signal<RendezVous[]>([]);
  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly dateFilter = signal('');
  readonly page = signal(1);
  readonly busyId = signal<string | null>(null);
  readonly selectedRdv = signal<RendezVous | null>(null);
  readonly refuseTarget = signal<RendezVous | null>(null);

  readonly columns: TableColumn[] = [
    { key: 'date', label: 'Date & Heure' },
    { key: 'patient', label: 'Patient' },
    { key: 'type', label: 'Type' },
    { key: 'motif', label: 'Motif' },
    { key: 'statut', label: 'Statut' },
    { key: 'actions', label: 'Décision', align: 'right' },
  ];

  readonly filteredRdv = computed(() => {
    const q = this.search().toLowerCase().trim();
    const st = this.statutFilter();
    const dt = this.dateFilter();
    return this.rdvs().filter((r) => {
      const mQ =
        !q ||
        r.patientNom.toLowerCase().includes(q) ||
        r.motif.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q);
      const mS = !st || r.statut === st;
      const mD = !dt || r.date === dt;
      return mQ && mS && mD;
    });
  });

  readonly pagedRdv = computed(() => {
    const start = (this.page() - 1) * 8;
    return this.filteredRdv().slice(start, start + 8);
  });

  ngOnInit(): void {
    const mode = this.route.snapshot.data?.['mode'];
    if (mode === 'demandes') {
      this.demandesOnly.set(true);
      this.statutFilter.set('EN_ATTENTE');
    }
    const q = this.route.snapshot.queryParamMap.get('q');
    if (q) this.search.set(q);
    this.loadRdv();
  }

  setFilter(st: string): void {
    this.statutFilter.set(st);
    this.page.set(1);
  }

  count(st: string): number {
    return this.rdvs().filter((r) => r.statut === st).length;
  }

  loadRdv(): void {
    if (this.auth.isDemoMode()) {
      const pid = this.auth.currentUser()?.id ?? 201;
      this.rdvs.set(this.demo.rendezvous().filter((r) => r.praticienId === pid));
      return;
    }

    this.loading.set(true);
    this.errorMsg.set('');
    this.rdvApi.list().subscribe({
      next: (list) => {
        this.rdvs.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Erreur lors du chargement des rendez-vous.');
      },
    });
  }

  accepter(rdv: RendezVous): void {
    if (this.auth.isDemoMode()) {
      this.demo.rendezvous.update((l) => l.map((x) => (x.id === rdv.id ? { ...x, statut: 'CONFIRME' } : x)));
      this.loadRdv();
      this.notifications.success(`Rendez-vous ${rdv.id} confirmé.`);
      return;
    }
    this.busyId.set(rdv.id);
    this.rdvApi.accepter(rdv.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.notifications.success(`Rendez-vous ${rdv.id} accepté (EN_ATTENTE → CONFIRME).`);
        this.notifications.refreshInbox();
        this.loadRdv();
      },
      error: (err) => {
        this.busyId.set(null);
        this.notifications.error(err.error?.message || "Impossible d'accepter ce rendez-vous.");
      },
    });
  }

  confirmRefuse(): void {
    const rdv = this.refuseTarget();
    if (!rdv) return;
    if (this.auth.isDemoMode()) {
      this.demo.rendezvous.update((l) => l.map((x) => (x.id === rdv.id ? { ...x, statut: 'REFUSE' } : x)));
      this.refuseTarget.set(null);
      this.loadRdv();
      this.notifications.success(`Rendez-vous ${rdv.id} refusé.`);
      return;
    }
    this.busyId.set(rdv.id);
    this.rdvApi.refuser(rdv.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.refuseTarget.set(null);
        this.notifications.success(`Rendez-vous ${rdv.id} refusé (EN_ATTENTE → REFUSE).`);
        this.notifications.refreshInbox();
        this.loadRdv();
      },
      error: (err) => {
        this.busyId.set(null);
        this.refuseTarget.set(null);
        this.notifications.error(err.error?.message || 'Impossible de refuser ce rendez-vous.');
      },
    });
  }

  terminer(rdv: RendezVous): void {
    this.busyId.set(rdv.id);
    this.rdvApi.terminer(rdv.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.notifications.success(`Rendez-vous ${rdv.id} marqué comme terminé.`);
        this.loadRdv();
      },
      error: (err) => {
        this.busyId.set(null);
        this.notifications.error(err.error?.message || 'Erreur lors de la mise à jour.');
      },
    });
  }

  annuler(rdv: RendezVous): void {
    this.busyId.set(rdv.id);
    this.rdvApi.update(rdv.id, { statut: 'ANNULE' }).subscribe({
      next: () => {
        this.busyId.set(null);
        this.notifications.info(`Rendez-vous ${rdv.id} annulé.`);
        this.loadRdv();
      },
      error: (err) => {
        this.busyId.set(null);
        this.notifications.error(err.error?.message || "Impossible d'annuler ce rendez-vous.");
      },
    });
  }
}
