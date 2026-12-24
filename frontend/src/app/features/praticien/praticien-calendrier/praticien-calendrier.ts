import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { DemoDataService } from '../../../core/services/demo-data.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmationDialog } from '../../../shared/components/confirmation-dialog/confirmation-dialog';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { IndisponibilitePraticien, RendezVous } from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

@Component({
  selector: 'app-praticien-calendrier',
  imports: [Icon, PageHeader, StatusBadge, ConfirmationDialog],
  template: `
    <app-page-header
      title="Calendrier professionnel"
      subtitle="Visualisez vos consultations confirmées, demandes en attente, refus et indisponibilités."
      [breadcrumbs]="[
        { label: 'Tableau de bord', route: '/praticien/dashboard' },
        { label: 'Calendrier' }
      ]"
    >
      <div class="view-switch">
        <button type="button" class="btn btn-sm" [class.btn-primary]="view() === 'jour'" [class.btn-secondary]="view() !== 'jour'" (click)="view.set('jour')">Jour</button>
        <button type="button" class="btn btn-sm" [class.btn-primary]="view() === 'semaine'" [class.btn-secondary]="view() !== 'semaine'" (click)="view.set('semaine')">Semaine</button>
        <button type="button" class="btn btn-sm" [class.btn-primary]="view() === 'mois'" [class.btn-secondary]="view() !== 'mois'" (click)="view.set('mois')">Mois</button>
      </div>
    </app-page-header>

    <div class="card">
      <div class="cal-toolbar">
        <div class="flex items-center gap-2">
          <button type="button" class="btn btn-secondary btn-sm" (click)="shiftPeriod(-1)">
            <app-icon name="chevron-left" [size]="15" />
          </button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="goToday()">Aujourd'hui</button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="shiftPeriod(1)">
            <app-icon name="chevron-right" [size]="15" />
          </button>
          <h3 class="ml-2">{{ periodTitle() }}</h3>
        </div>
        <div class="legend">
          <span class="leg"><i class="dot-c"></i> Confirmé</span>
          <span class="leg"><i class="dot-p"></i> En attente</span>
          <span class="leg"><i class="dot-r"></i> Refusé</span>
          <span class="leg"><i class="dot-b"></i> Indisponible</span>
        </div>
      </div>

      @if (view() === 'jour') {
        @if (dayBlockedReason(anchorIso())) {
          <div class="alert alert-warning mb-3">
            <app-icon name="alert" [size]="16" />
            <span>Indisponibilité active ce jour : <strong>{{ dayBlockedReason(anchorIso()) }}</strong></span>
          </div>
        }
        <div class="day-timeline">
          @for (h of dayHours; track h) {
            <div class="hour-row">
              <div class="hour-label">{{ h }}</div>
              <div class="hour-slots">
                @for (ev of eventsForHour(anchorIso(), h); track ev.id) {
                  <button type="button" class="cal-ev-card" [class]="'ev-' + ev.statut" (click)="selectedRdv.set(ev)">
                    <strong>{{ ev.heure }} ({{ ev.dureeMinutes }} min)</strong> — {{ ev.patientNom }}
                    <span class="text-xs"> · {{ ev.motif }}</span>
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (view() === 'semaine') {
        <div class="week-grid">
          @for (day of weekDaysData(); track day.iso) {
            <div class="week-col" [class.today]="day.iso === todayIso" [class.blocked]="!!day.blocked">
              <div class="week-col-head">
                <strong>{{ day.label }}</strong>
                <span>{{ day.iso.slice(5) }}</span>
              </div>
              @if (day.blocked) {
                <div class="blocked-tag">{{ day.blocked }}</div>
              }
              <div class="cal-events">
                @for (ev of day.events; track ev.id) {
                  <button type="button" class="cal-ev" [class]="'ev-' + ev.statut" (click)="selectedRdv.set(ev)">
                    <strong>{{ ev.heure }}</strong> {{ ev.patientNom }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (view() === 'mois') {
        <div class="cal-grid">
          @for (d of weekHeaders; track d) {
            <div class="cal-dow">{{ d }}</div>
          }
          @for (cell of monthCells(); track cell.key) {
            <div class="cal-cell" [class.empty]="!cell.day" [class.today]="cell.iso === todayIso" [class.blocked]="!!cell.blocked">
              @if (cell.day) {
                <div class="flex items-center justify-between">
                  <span class="cal-num">{{ cell.day }}</span>
                  @if (cell.blocked) { <span class="blocked-mini" title="Indisponible">Bloqué</span> }
                </div>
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
    </div>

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
            <div class="flex gap-2 mb-3">
              <app-status-badge [status]="r.statut" />
              <app-status-badge [status]="r.type" [dot]="false" />
            </div>
            <div class="detail-grid">
              <div><small>Patient</small><strong>{{ r.patientNom }}</strong></div>
              <div><small>Cabinet</small><strong>{{ r.cabinetNom }}</strong></div>
              <div class="full"><small>Motif</small><strong>{{ r.motif }}</strong></div>
              @if (r.adresseDomicile) {
                <div class="full"><small>Adresse domicile</small><strong>{{ r.adresseDomicile }}</strong></div>
              }
            </div>
          </div>
          <div class="modal-footer">
            @if (r.statut === 'EN_ATTENTE') {
              <button type="button" class="btn btn-primary" (click)="accepter(r); selectedRdv.set(null)">Accepter</button>
              <button type="button" class="btn btn-danger-soft" (click)="refuseTarget.set(r); selectedRdv.set(null)">Refuser</button>
            }
            <button type="button" class="btn btn-secondary" (click)="selectedRdv.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="refuseTarget() !== null"
      title="Refuser ce rendez-vous"
      [message]="'Confirmer le refus de ' + (refuseTarget()?.patientNom ?? '') + ' ?'"
      confirmLabel="Refuser"
      (confirmed)="confirmRefuse()"
      (cancelled)="refuseTarget.set(null)"
    />
  `,
  styles: `
    .view-switch { display: flex; gap: 6px; }
    .cal-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
    .ml-2 { margin-left: 8px; }
    .legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 0.78rem; color: var(--ml-text-secondary); }
    .leg { display: inline-flex; align-items: center; gap: 6px; }
    .leg i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
    .dot-c { background: var(--ml-success); }
    .dot-p { background: var(--ml-warning); }
    .dot-r { background: var(--ml-danger); }
    .dot-b { background: var(--ml-violet); }
    .day-timeline { display: flex; flex-direction: column; border: 1px solid var(--ml-border); border-radius: 12px; overflow: hidden; }
    .hour-row { display: grid; grid-template-columns: 74px 1fr; min-height: 48px; border-bottom: 1px solid var(--ml-border); }
    .hour-row:last-child { border-bottom: none; }
    .hour-label { padding: 10px 12px; font-size: 0.78rem; font-weight: 700; color: var(--ml-text-muted); background: var(--ml-surface-alt); border-right: 1px solid var(--ml-border); }
    .hour-slots { padding: 6px 10px; display: flex; flex-direction: column; gap: 6px; }
    .cal-ev-card { border: none; text-align: left; padding: 8px 10px; border-radius: 8px; cursor: pointer; font-size: 0.82rem; }
    .week-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; }
    .week-col { min-height: 220px; border: 1px solid var(--ml-border); border-radius: 10px; padding: 8px; background: var(--ml-surface); display: flex; flex-direction: column; gap: 6px; }
    .week-col.today { border-color: var(--ml-turquoise); background: var(--ml-turquoise-soft); }
    .week-col.blocked { background: #f6f4ff; border-color: #d6cffb; }
    .week-col-head { display: flex; justify-content: space-between; font-size: 0.78rem; color: var(--ml-navy); border-bottom: 1px solid var(--ml-border); padding-bottom: 4px; }
    .blocked-tag { font-size: 0.7rem; font-weight: 700; color: var(--ml-violet-dark); background: var(--ml-violet-soft); padding: 2px 6px; border-radius: 6px; }
    .blocked-mini { font-size: 0.62rem; font-weight: 700; color: var(--ml-violet-dark); background: var(--ml-violet-soft); padding: 1px 5px; border-radius: 5px; }
    .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; }
    .cal-dow { text-align: center; font-size: 0.74rem; font-weight: 700; color: var(--ml-text-muted); padding: 6px 0; text-transform: uppercase; }
    .cal-cell { min-height: 92px; padding: 7px; border-radius: 10px; border: 1px solid var(--ml-border); background: var(--ml-surface); display: flex; flex-direction: column; gap: 4px; }
    .cal-cell.empty { background: transparent; border-color: transparent; }
    .cal-cell.today { border-color: var(--ml-turquoise); background: var(--ml-turquoise-soft); }
    .cal-cell.blocked { background: #f6f4ff; }
    .cal-num { font-size: 0.78rem; font-weight: 700; color: var(--ml-navy); }
    .cal-events { display: flex; flex-direction: column; gap: 3px; }
    .cal-ev { border: none; text-align: left; padding: 3px 6px; border-radius: 5px; font-size: 0.7rem; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ev-CONFIRME { background: var(--ml-success-soft); color: #097254; }
    .ev-EN_ATTENTE { background: var(--ml-warning-soft); color: #9c5712; }
    .ev-REFUSE { background: var(--ml-danger-soft); color: #a12c36; }
    .ev-ANNULE { background: #eef2f7; color: #64748b; text-decoration: line-through; }
    .ev-TERMINE { background: var(--ml-info-soft); color: #1d57a8; }
    .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .detail-grid .full { grid-column: 1 / -1; }
    .detail-grid small { display: block; font-size: 0.74rem; color: var(--ml-text-muted); margin-bottom: 2px; }
    @media (max-width: 900px) { .week-grid, .cal-grid { grid-template-columns: repeat(2, 1fr); } .cal-dow { display: none; } }
  `,
})
export class PraticienCalendrier implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly notifications = inject(NotificationService);

  readonly todayIso = new Date().toISOString().slice(0, 10);
  readonly view = signal<'jour' | 'semaine' | 'mois'>('mois');
  readonly anchorDate = signal(new Date());
  readonly rdvs = signal<RendezVous[]>([]);
  readonly indispos = signal<IndisponibilitePraticien[]>([]);
  readonly selectedRdv = signal<RendezVous | null>(null);
  readonly refuseTarget = signal<RendezVous | null>(null);

  readonly weekHeaders = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  readonly dayHours = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

  readonly anchorIso = computed(() => this.toIso(this.anchorDate()));

  readonly periodTitle = computed(() => {
    const d = this.anchorDate();
    if (this.view() === 'jour') {
      return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }
    if (this.view() === 'semaine') {
      const start = this.startOfWeek(d);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return `${start.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}`;
    }
    return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  });

  readonly weekDaysData = computed(() => {
    const start = this.startOfWeek(this.anchorDate());
    return Array.from({ length: 7 }, (_, i) => {
      const cur = new Date(start);
      cur.setDate(start.getDate() + i);
      const iso = this.toIso(cur);
      return {
        label: this.weekHeaders[i],
        iso,
        blocked: this.dayBlockedReason(iso),
        events: this.rdvs().filter((r) => r.date === iso),
      };
    });
  });

  readonly monthCells = computed(() => {
    const d = this.anchorDate();
    const year = d.getFullYear();
    const month = d.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const offset = first.getDay() === 0 ? 6 : first.getDay() - 1;

    const cells: { key: string; day: number; iso: string; blocked: string | null; events: RendezVous[] }[] = [];
    for (let i = 0; i < offset; i++) {
      cells.push({ key: `pad-${i}`, day: 0, iso: '', blocked: null, events: [] });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({
        key: iso,
        day,
        iso,
        blocked: this.dayBlockedReason(iso),
        events: this.rdvs().filter((r) => r.date === iso),
      });
    }
    return cells;
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    if (this.auth.isDemoMode()) {
      const pid = this.auth.currentUser()?.id ?? 201;
      this.rdvs.set(this.demo.rendezvous().filter((r) => r.praticienId === pid));
      return;
    }
    this.rdvApi.list().subscribe({ next: (list) => this.rdvs.set(list), error: () => {} });
    this.rdvApi.getMyDisponibilites().subscribe({
      next: (res) => this.indispos.set(res.indisponibilites),
      error: () => {},
    });
  }

  eventsForHour(iso: string, hourPrefix: string): RendezVous[] {
    const hh = hourPrefix.slice(0, 2);
    return this.rdvs().filter((r) => r.date === iso && r.heure.startsWith(hh));
  }

  dayBlockedReason(iso: string): string | null {
    const found = this.indispos().find((ind) => iso >= ind.dateDebut && iso <= ind.dateFin);
    if (!found) return null;
    return found.motif || found.type;
  }

  shiftPeriod(delta: number): void {
    const d = new Date(this.anchorDate());
    if (this.view() === 'jour') d.setDate(d.getDate() + delta);
    else if (this.view() === 'semaine') d.setDate(d.getDate() + delta * 7);
    else d.setMonth(d.getMonth() + delta);
    this.anchorDate.set(d);
  }

  goToday(): void {
    this.anchorDate.set(new Date());
  }

  accepter(rdv: RendezVous): void {
    this.rdvApi.accepter(rdv.id).subscribe({
      next: () => {
        this.notifications.success(`Rendez-vous ${rdv.id} confirmé.`);
        this.loadData();
      },
      error: (err) => this.notifications.error(err.error?.message || "Impossible d'accepter."),
    });
  }

  confirmRefuse(): void {
    const rdv = this.refuseTarget();
    if (!rdv) return;
    this.rdvApi.refuser(rdv.id).subscribe({
      next: () => {
        this.refuseTarget.set(null);
        this.notifications.success(`Rendez-vous ${rdv.id} refusé.`);
        this.loadData();
      },
      error: (err) => {
        this.refuseTarget.set(null);
        this.notifications.error(err.error?.message || 'Impossible de refuser.');
      },
    });
  }

  private startOfWeek(d: Date): Date {
    const res = new Date(d);
    const day = res.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    res.setDate(res.getDate() + diff);
    return res;
  }

  private toIso(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
