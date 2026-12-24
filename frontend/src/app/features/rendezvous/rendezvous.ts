import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import { DataTable, TableColumn } from '../../shared/components/data-table/data-table';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { RendezVous, StatutRendezVous, TypeConsultation } from '../../shared/models';

@Component({
  selector: 'app-rendezvous',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Icon,
    PageHeader,
    StatCard,
    SearchBar,
    StatusBadge,
    DataTable,
  ],
  template: `
    <app-page-header
      title="Rendez-vous"
      subtitle="Planification, vue calendrier, consultations à domicile et disponibilités praticiens."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Rendez-vous' }]"
    >
      <button type="button" class="btn btn-primary" (click)="openBooking()">
        <app-icon name="plus" [size]="17" />
        Nouveau rendez-vous
      </button>
    </app-page-header>

    <div class="alert alert-info mb-4">
      <app-icon name="info" [size]="18" />
      <span>
        Le service <code>rendezvous-service (:8082)</code> expose actuellement <code>GET /api/rendezvous/ping</code>.
        Les données ci-dessous sont des <strong>données de démonstration</strong> prêtes à être branchées sur les endpoints métier.
      </span>
    </div>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Total rendez-vous" [value]="allRdv().length" icon="calendar" tone="navy" />
      <app-stat-card label="Confirmés" [value]="countStatut('CONFIRME')" icon="check-circle" tone="success" />
      <app-stat-card label="En attente" [value]="countStatut('EN_ATTENTE')" icon="clock" tone="warning" />
      <app-stat-card label="À domicile" [value]="domicileCount()" icon="home" tone="violet" />
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'liste'" (click)="activeTab.set('liste')">
            <app-icon name="list" [size]="15" /> Liste
          </button>
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'calendrier'" (click)="activeTab.set('calendrier')">
            <app-icon name="calendar" [size]="15" /> Calendrier
          </button>
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'disponibilites'" (click)="activeTab.set('disponibilites')">
            <app-icon name="clock" [size]="15" /> Disponibilités
          </button>
        </div>

        @if (activeTab() === 'liste') {
          <div class="toolbar-group">
            <app-search-bar [(value)]="search" placeholder="Patient, praticien, motif..." />
            <select class="filter-select" [ngModel]="statutFilter()" (ngModelChange)="statutFilter.set($event); page.set(1)">
              <option value="">Tous statuts</option>
              <option value="CONFIRME">Confirmé</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="TERMINE">Terminé</option>
              <option value="ANNULE">Annulé</option>
            </select>
            <input type="date" class="filter-select" [ngModel]="dateFilter()" (ngModelChange)="dateFilter.set($event); page.set(1)" aria-label="Filtrer par date" />
          </div>
        }
      </div>

      @if (activeTab() === 'liste') {
        <app-data-table
          [columns]="columns"
          [totalItems]="filteredRdv().length"
          [pageSize]="6"
          [(page)]="page"
          emptyTitle="Aucun rendez-vous trouvé"
          emptyMessage="Essayez d’autres filtres ou réservez un nouveau rendez-vous."
        >
          @for (rdv of pagedRdv(); track rdv.id) {
            <tr>
              <td>
                <div class="fw-600">{{ rdv.date }}</div>
                <div class="text-xs text-muted">{{ rdv.heure }} · {{ rdv.dureeMinutes }} min</div>
              </td>
              <td>
                <div class="fw-600">{{ rdv.patientNom }}</div>
                <div class="text-xs text-muted">{{ rdv.id }}</div>
              </td>
              <td>
                <div class="fw-600">{{ rdv.praticienNom }}</div>
                <div class="text-xs text-muted">{{ rdv.specialite }}</div>
              </td>
              <td>
                <app-status-badge [status]="rdv.type" [dot]="false" />
                <div class="text-xs text-muted mt-1">{{ rdv.type === 'DOMICILE' ? (rdv.adresseDomicile || 'Adresse à préciser') : rdv.cabinetNom }}</div>
              </td>
              <td><app-status-badge [status]="rdv.statut" /></td>
              <td style="text-align:right">
                <div class="flex gap-2 justify-end">
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedRdv.set(rdv)" title="Détails">
                    <app-icon name="eye" [size]="16" />
                  </button>
                  @if (rdv.statut === 'EN_ATTENTE') {
                    <button type="button" class="btn btn-ghost btn-icon btn-sm" style="color:var(--ml-success)" (click)="updateStatut(rdv, 'CONFIRME')" title="Confirmer">
                      <app-icon name="check" [size]="16" />
                    </button>
                  }
                  @if (rdv.statut !== 'ANNULE' && rdv.statut !== 'TERMINE') {
                    <button type="button" class="btn btn-ghost btn-icon btn-sm" style="color:var(--ml-danger)" (click)="updateStatut(rdv, 'ANNULE')" title="Annuler">
                      <app-icon name="x" [size]="16" />
                    </button>
                  }
                </div>
              </td>
            </tr>
          }
        </app-data-table>
      }

      @if (activeTab() === 'calendrier') {
        <div class="cal-head">
          <h3>Décembre 2026</h3>
          <span class="text-sm text-muted">{{ allRdv().length }} rendez-vous planifiés</span>
        </div>
        <div class="cal-grid">
          @for (d of weekDays; track d) {
            <div class="cal-dow">{{ d }}</div>
          }
          @for (cell of calendarDays(); track cell.date) {
            <div class="cal-cell" [class.empty]="!cell.day" [class.today]="cell.date === '2026-12-24'">
              @if (cell.day) {
                <div class="cal-num">{{ cell.day }}</div>
                <div class="cal-events">
                  @for (ev of cell.events; track ev.id) {
                    <button type="button" class="cal-ev" [class]="'ev-' + ev.statut" (click)="selectedRdv.set(ev)">
                      <strong>{{ ev.heure }}</strong> {{ ev.patientNom }}
                    </button>
                  }
                </div>
              }
            </div>
          }
        </div>
      }

      @if (activeTab() === 'disponibilites') {
        <div class="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div>
            <h3>Créneaux hebdomadaires du praticien</h3>
            <p class="text-sm text-muted">Activez ou désactivez les plages horaires ouvertes à la réservation.</p>
          </div>
        </div>
        <div class="grid grid-3">
          @for (d of disponibilites(); track d.id) {
            <div class="dispo-card" [class.inactive]="!d.actif">
              <div class="flex items-center justify-between">
                <strong>{{ d.jourSemaine }}</strong>
                <label class="switch">
                  <input type="checkbox" [checked]="d.actif" (change)="toggleDispo(d.id)" />
                  <span>{{ d.actif ? 'Actif' : 'Inactif' }}</span>
                </label>
              </div>
              <div class="dispo-hours">
                <app-icon name="clock" [size]="15" />
                {{ d.debut }} — {{ d.fin }}
              </div>
              <app-status-badge [status]="d.type" [dot]="false" />
            </div>
          }
        </div>
      }
    </div>

    <!-- Détails RDV -->
    @if (selectedRdv(); as r) {
      <div class="modal-backdrop" (click)="selectedRdv.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>Rendez-vous {{ r.id }}</h3>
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
              <div><small>Patient</small><strong>{{ r.patientNom }}</strong></div>
              <div><small>Praticien</small><strong>{{ r.praticienNom }}</strong></div>
              <div><small>Spécialité</small><strong>{{ r.specialite }}</strong></div>
              <div><small>Établissement</small><strong>{{ r.cabinetNom }}</strong></div>
              <div class="full"><small>Motif</small><strong>{{ r.motif }}</strong></div>
              @if (r.type === 'DOMICILE') {
                <div class="full"><small>Adresse à domicile</small><strong>{{ r.adresseDomicile || 'Non précisée' }}</strong></div>
              }
            </div>
          </div>
          <div class="modal-footer">
            @if (r.statut === 'EN_ATTENTE') {
              <button type="button" class="btn btn-primary" (click)="updateStatut(r, 'CONFIRME'); selectedRdv.set(null)">Confirmer</button>
            }
            @if (r.statut !== 'ANNULE' && r.statut !== 'TERMINE') {
              <button type="button" class="btn btn-danger-soft" (click)="updateStatut(r, 'ANNULE'); selectedRdv.set(null)">Annuler le RDV</button>
            }
            <button type="button" class="btn btn-secondary" (click)="selectedRdv.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <!-- Réservation -->
    @if (bookingOpen()) {
      <div class="modal-backdrop" (click)="bookingOpen.set(false)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Réserver un rendez-vous</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="bookingOpen.set(false)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="form" (ngSubmit)="submitBooking()">
            <div class="modal-body form-grid">
              <div class="form-field">
                <label class="form-label">Patient <span class="req">*</span></label>
                <input class="form-control" formControlName="patientNom" placeholder="Nom du patient" />
              </div>
              <div class="form-field">
                <label class="form-label">Praticien <span class="req">*</span></label>
                <select class="form-control" formControlName="praticienId">
                  @for (p of praticiens(); track p.id) {
                    <option [value]="p.id">{{ p.prenom }} {{ p.nom }} — {{ p.specialite }}</option>
                  }
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Date <span class="req">*</span></label>
                <input type="date" class="form-control" formControlName="date" />
              </div>
              <div class="form-field">
                <label class="form-label">Heure <span class="req">*</span></label>
                <input type="time" class="form-control" formControlName="heure" />
              </div>
              <div class="form-field">
                <label class="form-label">Type de consultation</label>
                <select class="form-control" formControlName="type">
                  <option value="CABINET">Au cabinet</option>
                  <option value="TELECONSULTATION">Téléconsultation</option>
                  <option value="DOMICILE">À domicile</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Durée</label>
                <select class="form-control" formControlName="dureeMinutes">
                  <option [value]="20">20 minutes</option>
                  <option [value]="30">30 minutes</option>
                  <option [value]="45">45 minutes</option>
                  <option [value]="60">60 minutes</option>
                </select>
              </div>
              @if (form.controls.type.value === 'DOMICILE') {
                <div class="form-field full">
                  <label class="form-label">Adresse de consultation à domicile <span class="req">*</span></label>
                  <input class="form-control" formControlName="adresseDomicile" placeholder="Rue, ville, code postal..." />
                </div>
              }
              <div class="form-field full">
                <label class="form-label">Motif <span class="req">*</span></label>
                <textarea class="form-control" formControlName="motif" placeholder="Décrivez brièvement le motif de la consultation"></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="bookingOpen.set(false)">Annuler</button>
              <button type="submit" class="btn btn-primary">Confirmer la réservation</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .justify-end { justify-content: flex-end; }
    .mt-1 { margin-top: 4px; }
    .cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
    .cal-dow { text-align: center; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; color: var(--ml-text-muted); padding: 6px 0; }
    .cal-cell {
      min-height: 92px; padding: 7px; border-radius: 10px;
      border: 1px solid var(--ml-border); background: var(--ml-surface);
      display: flex; flex-direction: column; gap: 4px;
    }
    .cal-cell.empty { background: transparent; border-color: transparent; }
    .cal-cell.today { border-color: var(--ml-turquoise); background: var(--ml-turquoise-soft); }
    .cal-num { font-size: 0.78rem; font-weight: 700; color: var(--ml-navy); }
    .cal-events { display: flex; flex-direction: column; gap: 3px; }
    .cal-ev {
      border: none; text-align: left; padding: 3px 5px; border-radius: 5px;
      font-size: 0.68rem; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      background: var(--ml-navy-soft); color: var(--ml-navy);
    }
    .ev-CONFIRME { background: var(--ml-success-soft); color: #097254; }
    .ev-EN_ATTENTE { background: var(--ml-warning-soft); color: #9c5712; }
    .ev-ANNULE { background: var(--ml-danger-soft); color: #a12c36; text-decoration: line-through; }
    .dispo-card {
      padding: 16px; border-radius: 12px; border: 1px solid var(--ml-border);
      background: var(--ml-surface-alt); display: flex; flex-direction: column; gap: 10px; align-items: flex-start;
    }
    .dispo-card.inactive { opacity: 0.6; }
    .dispo-card .flex { width: 100%; }
    .dispo-hours { display: flex; align-items: center; gap: 6px; font-size: 0.88rem; font-weight: 600; color: var(--ml-navy); }
    .switch { display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; cursor: pointer; color: var(--ml-text-secondary); }
    .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .detail-grid .full { grid-column: 1 / -1; }
    .detail-grid small { display: block; font-size: 0.74rem; color: var(--ml-text-muted); margin-bottom: 2px; }
    .detail-grid strong { color: var(--ml-navy); font-size: 0.9rem; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
    @media (max-width: 720px) { .cal-grid { grid-template-columns: repeat(2, 1fr); } .cal-dow { display: none; } }
  `,
})
export class Rendezvous {
  private readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly activeTab = signal<'liste' | 'calendrier' | 'disponibilites'>('liste');
  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly dateFilter = signal('');
  readonly page = signal(1);
  readonly selectedRdv = signal<RendezVous | null>(null);
  readonly bookingOpen = signal(false);

  readonly allRdv = this.demo.rendezvous;
  readonly disponibilites = this.demo.disponibilites;
  readonly praticiens = computed(() => this.demo.users().filter((u) => u.roles.includes('MEDECIN')));
  readonly weekDays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  readonly columns: TableColumn[] = [
    { key: 'date', label: 'Date & Heure' },
    { key: 'patient', label: 'Patient' },
    { key: 'praticien', label: 'Praticien' },
    { key: 'type', label: 'Consultation' },
    { key: 'statut', label: 'Statut' },
    { key: 'actions', label: 'Actions', align: 'right' },
  ];

  readonly form = this.fb.nonNullable.group({
    patientNom: [this.auth.displayName(), Validators.required],
    praticienId: [201, Validators.required],
    date: ['2026-12-27', Validators.required],
    heure: ['10:00', Validators.required],
    type: ['CABINET' as TypeConsultation],
    dureeMinutes: [30],
    adresseDomicile: [''],
    motif: ['', Validators.required],
  });

  readonly filteredRdv = computed(() => {
    const q = this.search().toLowerCase().trim();
    const st = this.statutFilter();
    const dt = this.dateFilter();
    return this.allRdv().filter((r) => {
      const mQ = !q || r.patientNom.toLowerCase().includes(q) || r.praticienNom.toLowerCase().includes(q) || r.motif.toLowerCase().includes(q) || r.id.toLowerCase().includes(q);
      const mS = !st || r.statut === st;
      const mD = !dt || r.date === dt;
      return mQ && mS && mD;
    });
  });

  readonly pagedRdv = computed(() => {
    const start = (this.page() - 1) * 6;
    return this.filteredRdv().slice(start, start + 6);
  });

  readonly calendarDays = computed(() => {
    // Décembre 2026 commence un mardi (index 1 en Lun-Dim)
    const cells: { day: number; date: string; events: RendezVous[] }[] = [
      { day: 0, date: 'pad-0', events: [] },
    ];
    for (let d = 1; d <= 31; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        date,
        events: this.allRdv().filter((r) => r.date === date),
      });
    }
    return cells;
  });

  constructor() {
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('q')) this.search.set(qp.get('q')!);
    if (qp.get('tab') === 'disponibilites') this.activeTab.set('disponibilites');
    if (qp.get('action') === 'new') this.bookingOpen.set(true);
  }

  countStatut(s: StatutRendezVous): number {
    return this.allRdv().filter((r) => r.statut === s).length;
  }

  domicileCount(): number {
    return this.allRdv().filter((r) => r.type === 'DOMICILE').length;
  }

  openBooking(): void {
    this.form.patchValue({ patientNom: this.auth.displayName(), motif: '' });
    this.bookingOpen.set(true);
  }

  submitBooking(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const prat = this.praticiens().find((p) => p.id === Number(v.praticienId));
    const newRdv: RendezVous = {
      id: `RDV-${1050 + this.allRdv().length}`,
      patientId: this.auth.currentUser()?.id ?? 101,
      patientNom: v.patientNom,
      praticienId: Number(v.praticienId),
      praticienNom: prat ? `${prat.prenom} ${prat.nom}` : 'Dr. Karim Trabelsi',
      specialite: prat?.specialite ?? 'Médecine générale',
      cabinetNom: prat?.cabinetNom ?? 'Clinique Les Jasmins',
      date: v.date,
      heure: v.heure,
      dureeMinutes: Number(v.dureeMinutes),
      type: v.type,
      statut: 'EN_ATTENTE',
      motif: v.motif,
      adresseDomicile: v.type === 'DOMICILE' ? v.adresseDomicile : undefined,
    };
    this.demo.rendezvous.update((list) => [newRdv, ...list]);
    this.bookingOpen.set(false);
    this.notifications.success(`Rendez-vous ${newRdv.id} enregistré (mode démonstration).`);
  }

  updateStatut(rdv: RendezVous, statut: StatutRendezVous): void {
    this.demo.rendezvous.update((list) => list.map((r) => (r.id === rdv.id ? { ...r, statut } : r)));
    this.notifications.success(
      statut === 'CONFIRME' ? `Rendez-vous ${rdv.id} confirmé.` : `Rendez-vous ${rdv.id} annulé.`
    );
  }

  toggleDispo(id: string): void {
    this.demo.disponibilites.update((list) => list.map((d) => (d.id === id ? { ...d, actif: !d.actif } : d)));
    this.notifications.info('Disponibilité mise à jour (mode démonstration).');
  }
}
