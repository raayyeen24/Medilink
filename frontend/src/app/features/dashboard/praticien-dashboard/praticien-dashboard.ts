import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { DemoDataService } from '../../../core/services/demo-data.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmationDialog } from '../../../shared/components/confirmation-dialog/confirmation-dialog';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { DisponibilitePraticien, PatientRdvSummary, RendezVous } from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

@Component({
  selector: 'app-praticien-dashboard',
  imports: [RouterLink, Icon, PageHeader, StatCard, StatusBadge, ConfirmationDialog],
  template: `
    <app-page-header
      [title]="'Bonjour, ' + auth.displayName()"
      [subtitle]="(auth.currentUser()?.specialite || 'Praticien MediLink') + (auth.currentUser()?.cabinetNom ? ' · ' + auth.currentUser()?.cabinetNom : '')"
    >
      <a routerLink="/praticien/demandes" class="btn btn-violet">
        <app-icon name="bell" [size]="16" />
        Demandes ({{ pendingRdv().length }})
      </a>
      <a routerLink="/praticien/disponibilites" class="btn btn-secondary">
        <app-icon name="clock" [size]="16" />
        Mes disponibilités
      </a>
      <a routerLink="/praticien/dossiers" class="btn btn-primary">
        <app-icon name="folder" [size]="16" />
        Dossiers autorisés
      </a>
    </app-page-header>

    @if (errorMsg()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ errorMsg() }}</span>
        <button type="button" class="btn btn-sm btn-secondary" (click)="loadAll()">Réessayer</button>
      </div>
    }

    <div class="grid grid-4 mb-4">
      <app-stat-card
        label="Rendez-vous aujourd'hui"
        [value]="todayRdv().length"
        icon="calendar"
        tone="turquoise"
        [hint]="todayIso"
      />
      <app-stat-card
        label="Demandes en attente"
        [value]="pendingRdv().length"
        icon="clock"
        tone="warning"
        hint="À valider ou refuser"
      />
      <app-stat-card
        label="Rendez-vous confirmés"
        [value]="confirmedCount()"
        icon="check-circle"
        tone="success"
        [hint]="patientsCount() + ' patient(s) suivis'"
      />
      <app-stat-card
        label="Rendez-vous refusés"
        [value]="refusedCount()"
        icon="x"
        tone="danger"
        [hint]="totalRdvCount() + ' rendez-vous au total'"
      />
    </div>

    <div class="grid grid-asymmetric mb-4">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Prochains rendez-vous &amp; demandes</div>
            <div class="card-subtitle">Vos consultations confirmées et demandes en attente de décision</div>
          </div>
          <a routerLink="/praticien/rendezvous" class="btn btn-secondary btn-sm">Tout gérer</a>
        </div>

        @if (loading()) {
          <div class="state-box"><span class="spinner"></span><span>Chargement des rendez-vous...</span></div>
        } @else if (upcomingOrPending().length === 0) {
          <div class="empty-state">
            <div class="empty-icon"><app-icon name="calendar" [size]="24" /></div>
            <h3>Aucun rendez-vous à venir</h3>
            <p class="text-sm">Vos prochaines demandes et consultations apparaîtront ici.</p>
          </div>
        } @else {
          <div class="agenda-list">
            @for (rdv of upcomingOrPending(); track rdv.id) {
              <div class="agenda-item">
                <div class="agenda-time">
                  <strong>{{ rdv.heure }}</strong>
                  <span>{{ rdv.date }}</span>
                </div>
                <div class="agenda-bar" [class]="'bar-' + rdv.statut"></div>
                <div class="agenda-info">
                  <div class="fw-600">{{ rdv.patientNom }}</div>
                  <div class="text-xs text-muted">{{ rdv.motif }} · {{ rdv.dureeMinutes }} min</div>
                </div>
                <div class="agenda-badges">
                  <app-status-badge [status]="rdv.type" [dot]="false" />
                  <app-status-badge [status]="rdv.statut" />
                </div>
                @if (rdv.statut === 'EN_ATTENTE') {
                  <div class="flex gap-1">
                    <button
                      type="button"
                      class="btn btn-ghost btn-icon btn-sm"
                      style="color:var(--ml-success)"
                      (click)="accepter(rdv)"
                      title="Accepter"
                    >
                      <app-icon name="check" [size]="16" />
                    </button>
                    <button
                      type="button"
                      class="btn btn-ghost btn-icon btn-sm"
                      style="color:var(--ml-danger)"
                      (click)="refuseTarget.set(rdv)"
                      title="Refuser"
                    >
                      <app-icon name="x" [size]="16" />
                    </button>
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Activité par jour (semaine)</div>
            <div class="card-subtitle">Répartition réelle de vos rendez-vous</div>
          </div>
        </div>
        <div class="bar-chart" role="img" aria-label="Statistiques hebdomadaires réelles">
          @for (day of weekStats(); track day.label) {
            <div class="bar-col">
              <span class="bar-val">{{ day.count }}</span>
              <div class="bar-track">
                <div class="bar-fill" [style.height.%]="day.percent" [class.highlight]="day.highlight"></div>
              </div>
              <span class="bar-label">{{ day.label }}</span>
            </div>
          }
        </div>
        <div class="divider"></div>
        <div class="flex items-center justify-between text-sm">
          <span class="text-muted">Total actif (hors annulés/refusés)</span>
          <strong class="fw-700" style="color:var(--ml-navy)">{{ activeRdvCount() }} rendez-vous</strong>
        </div>
      </div>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <div class="card-header">
          <div class="card-title">Mes disponibilités hebdomadaires</div>
          <a routerLink="/praticien/disponibilites" class="text-sm fw-600">Configurer</a>
        </div>
        <div class="dispo-grid">
          @for (d of disponibilites(); track d.jourSemaine) {
            <div class="dispo-item" [class.off]="!d.actif">
              <strong>{{ d.jourSemaine }}</strong>
              <span class="text-xs text-muted">{{ d.actif ? d.debut + ' – ' + d.fin : 'Fermé / Indisponible' }}</span>
              <app-status-badge [status]="d.actif ? d.type : 'INACTIF'" [dot]="false" />
            </div>
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Notifications importantes</div>
          <button type="button" class="link-btn" (click)="notifications.markAllRead()">Tout marquer lu</button>
        </div>
        @if (notifications.inbox().length === 0) {
          <div class="empty-state" style="padding:24px">
            <p class="text-sm text-muted">Aucune notification pour le moment.</p>
          </div>
        } @else {
          <div class="notif-stack">
            @for (n of notifications.inbox().slice(0, 5); track n.id) {
              <div class="notif-row" [class.unread]="!n.read" (click)="notifications.markRead(n.id)">
                <span class="notif-dot-ind" [class]="'dot-' + n.type"></span>
                <div class="flex-1 min-w-0">
                  <div class="fw-600 text-sm">{{ n.title }}</div>
                  <div class="text-xs text-secondary">{{ n.message }}</div>
                  <div class="text-xs text-muted mt-1">{{ n.timestamp }}</div>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>

    <app-confirmation-dialog
      [open]="refuseTarget() !== null"
      title="Refuser cette demande"
      [message]="'Confirmez-vous le refus du rendez-vous ' + (refuseTarget()?.id ?? '') + ' pour ' + (refuseTarget()?.patientNom ?? '') + ' ?'"
      confirmLabel="Refuser"
      (confirmed)="confirmRefuse()"
      (cancelled)="refuseTarget.set(null)"
    />
  `,
  styles: `
    .flex-1 { flex: 1; }
    .min-w-0 { min-width: 0; }
    .mt-1 { margin-top: 3px; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 32px; color: var(--ml-text-muted); }
    .agenda-list { display: flex; flex-direction: column; gap: 10px; }
    .agenda-item {
      display: flex; align-items: center; gap: 12px; padding: 12px 14px;
      border-radius: 12px; border: 1px solid var(--ml-border); background: var(--ml-surface-alt);
      flex-wrap: wrap;
    }
    .agenda-time { min-width: 78px; display: flex; flex-direction: column; }
    .agenda-time strong { font-family: var(--ml-font-display); color: var(--ml-navy); font-size: 0.95rem; }
    .agenda-time span { font-size: 0.72rem; color: var(--ml-text-muted); }
    .agenda-bar { width: 4px; height: 34px; border-radius: 99px; background: var(--ml-turquoise); }
    .bar-EN_ATTENTE { background: var(--ml-warning); }
    .bar-REFUSE, .bar-ANNULE { background: var(--ml-danger); }
    .bar-TERMINE { background: var(--ml-info); }
    .agenda-info { flex: 1; min-width: 150px; }
    .agenda-badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .bar-chart { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; align-items: end; height: 185px; padding-top: 12px; }
    .bar-col { display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; }
    .bar-val { font-size: 0.74rem; font-weight: 700; color: var(--ml-navy); }
    .bar-track { flex: 1; width: 100%; max-width: 34px; background: var(--ml-bg); border-radius: 10px; display: flex; align-items: flex-end; overflow: hidden; }
    .bar-fill { width: 100%; border-radius: 10px; background: linear-gradient(180deg, var(--ml-turquoise), #0d9992); transition: height 0.4s ease; min-height: 4px; }
    .bar-fill.highlight { background: linear-gradient(180deg, var(--ml-violet), var(--ml-violet-dark)); }
    .bar-label { font-size: 0.74rem; font-weight: 600; color: var(--ml-text-muted); }
    .dispo-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .dispo-item {
      padding: 11px 12px; border-radius: 11px; border: 1px solid var(--ml-border);
      display: flex; flex-direction: column; gap: 5px; align-items: flex-start;
    }
    .dispo-item.off { opacity: 0.6; background: var(--ml-surface-alt); }
    .notif-stack { display: flex; flex-direction: column; gap: 8px; }
    .notif-row {
      display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px;
      border-radius: 10px; border: 1px solid var(--ml-border); cursor: pointer;
    }
    .notif-row.unread { background: #f4fbff; border-color: #cde7f5; }
    .notif-dot-ind { width: 8px; height: 8px; border-radius: 50%; margin-top: 6px; flex-shrink: 0; background: var(--ml-info); }
    .dot-success { background: var(--ml-success); }
    .dot-warning { background: var(--ml-warning); }
    .dot-error { background: var(--ml-danger); }
    .link-btn { background: none; border: none; color: var(--ml-turquoise-dark); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
  `,
})
export class PraticienDashboard implements OnInit {
  readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly rdvApi = inject(RendezvousService);
  readonly notifications = inject(NotificationService);

  readonly todayIso = new Date().toISOString().slice(0, 10);
  readonly loading = signal(false);
  readonly errorMsg = signal('');
  readonly rdvs = signal<RendezVous[]>([]);
  readonly disponibilites = signal<DisponibilitePraticien[]>([]);
  readonly patientsCount = signal(0);
  readonly refuseTarget = signal<RendezVous | null>(null);

  readonly todayRdv = computed(() =>
    this.rdvs().filter((r) => r.date === this.todayIso && r.statut !== 'ANNULE' && r.statut !== 'REFUSE')
  );
  readonly pendingRdv = computed(() => this.rdvs().filter((r) => r.statut === 'EN_ATTENTE'));
  readonly confirmedCount = computed(() => this.rdvs().filter((r) => r.statut === 'CONFIRME').length);
  readonly refusedCount = computed(() => this.rdvs().filter((r) => r.statut === 'REFUSE').length);
  readonly totalRdvCount = computed(() => this.rdvs().length);
  readonly activeRdvCount = computed(() =>
    this.rdvs().filter((r) => r.statut !== 'ANNULE' && r.statut !== 'REFUSE').length
  );

  readonly upcomingOrPending = computed(() =>
    this.rdvs()
      .filter((r) => r.statut === 'EN_ATTENTE' || (r.statut === 'CONFIRME' && r.date >= this.todayIso))
      .slice(0, 6)
  );

  readonly weekStats = computed(() => {
    const labels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    const counts = [0, 0, 0, 0, 0, 0];
    for (const r of this.rdvs()) {
      if (r.statut === 'ANNULE' || r.statut === 'REFUSE') continue;
      const d = new Date(`${r.date}T00:00:00`);
      const dayIdx = d.getDay(); // 0=Sun..6=Sat
      const monBased = dayIdx === 0 ? 6 : dayIdx - 1;
      if (monBased >= 0 && monBased < 6) {
        counts[monBased]++;
      }
    }
    const max = Math.max(...counts, 1);
    const todayDow = new Date().getDay();
    const todayIdx = todayDow === 0 ? -1 : todayDow - 1;
    return labels.map((label, i) => ({
      label,
      count: counts[i],
      percent: Math.round((counts[i] / max) * 100),
      highlight: i === todayIdx,
    }));
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    if (this.auth.isDemoMode()) {
      const pid = this.auth.currentUser()?.id ?? 201;
      const list = this.demo.rendezvous().filter((r) => r.praticienId === pid);
      this.rdvs.set(list);
      this.disponibilites.set(this.demo.disponibilites());
      this.patientsCount.set(new Set(list.map((r) => r.patientId)).size);
      return;
    }

    this.loading.set(true);
    this.errorMsg.set('');
    this.notifications.refreshInbox();

    this.rdvApi.list().subscribe({
      next: (list) => {
        this.rdvs.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Impossible de charger vos rendez-vous.');
      },
    });

    this.rdvApi.getMyDisponibilites().subscribe({
      next: (res) => this.disponibilites.set(res.regles),
      error: () => {},
    });

    this.rdvApi.mesPatients().subscribe({
      next: (pts: PatientRdvSummary[]) => this.patientsCount.set(pts.length),
      error: () => {},
    });
  }

  accepter(rdv: RendezVous): void {
    if (this.auth.isDemoMode()) {
      this.demo.rendezvous.update((l) => l.map((x) => (x.id === rdv.id ? { ...x, statut: 'CONFIRME' } : x)));
      this.loadAll();
      this.notifications.success(`Rendez-vous ${rdv.id} accepté.`);
      return;
    }
    this.rdvApi.accepter(rdv.id).subscribe({
      next: () => {
        this.notifications.success(`Rendez-vous ${rdv.id} accepté et confirmé.`);
        this.loadAll();
      },
      error: (err) => this.notifications.error(err.error?.message || "Impossible d'accepter ce rendez-vous."),
    });
  }

  confirmRefuse(): void {
    const rdv = this.refuseTarget();
    if (!rdv) return;
    if (this.auth.isDemoMode()) {
      this.demo.rendezvous.update((l) => l.map((x) => (x.id === rdv.id ? { ...x, statut: 'REFUSE' } : x)));
      this.refuseTarget.set(null);
      this.loadAll();
      this.notifications.success(`Rendez-vous ${rdv.id} refusé.`);
      return;
    }
    this.rdvApi.refuser(rdv.id).subscribe({
      next: () => {
        this.refuseTarget.set(null);
        this.notifications.success(`Rendez-vous ${rdv.id} refusé.`);
        this.loadAll();
      },
      error: (err) => {
        this.refuseTarget.set(null);
        this.notifications.error(err.error?.message || 'Impossible de refuser ce rendez-vous.');
      },
    });
  }
}
