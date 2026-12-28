import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { DemoDataService } from '../../../core/services/demo-data.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { RendezVous, User } from '../../../shared/models';
import { IdentiteService } from '../../identite/identite.service';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, Icon, PageHeader, StatCard, StatusBadge],
  template: `
    <app-page-header
      title="Tableau de bord Administrateur"
      subtitle="Vue globale des utilisateurs, de l’activité des modules et de l’architecture microservices."
    >
      <a routerLink="/identite" class="btn btn-secondary">
        <app-icon name="users" [size]="16" />
        Gérer les utilisateurs
      </a>
      <a routerLink="/administration" class="btn btn-navy">
        <app-icon name="server" [size]="16" />
        Supervision microservices
      </a>
    </app-page-header>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Utilisateurs" [value]="usersCount()" icon="users" tone="navy" trend="+8%" hint="tous rôles confondus" />
      <app-stat-card label="Patients" [value]="patientsCount()" icon="heart" tone="turquoise" trend="+14%" hint="inscrits actifs" />
      <app-stat-card label="Praticiens" [value]="praticiensCount()" icon="stethoscope" tone="violet" hint="comptes médicaux" />
      <app-stat-card label="Rendez-vous" [value]="rdvCount()" icon="calendar" tone="success" [hint]="auth.isDemoMode() ? 'volume global démo' : 'données temps réel'" />
    </div>

    <div class="grid grid-asymmetric mb-4">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Répartition des rôles & volume mensuel</div>
            <div class="card-subtitle">Indicateurs simulés pour la vue d’ensemble</div>
          </div>
        </div>
        <div class="metrics-split">
          <div class="donut-wrap">
            <svg viewBox="0 0 120 120" class="donut" role="img" aria-label="Répartition des utilisateurs">
              <circle cx="60" cy="60" r="46" fill="none" stroke="#e3e9f2" stroke-width="14" />
              <circle cx="60" cy="60" r="46" fill="none" stroke="#12B8B0" stroke-width="14"
                stroke-dasharray="145 289" stroke-dashoffset="0" transform="rotate(-90 60 60)" />
              <circle cx="60" cy="60" r="46" fill="none" stroke="#7767E8" stroke-width="14"
                stroke-dasharray="115 289" stroke-dashoffset="-145" transform="rotate(-90 60 60)" />
              <circle cx="60" cy="60" r="46" fill="none" stroke="#10264B" stroke-width="14"
                stroke-dasharray="29 289" stroke-dashoffset="-260" transform="rotate(-90 60 60)" />
              <text x="60" y="57" text-anchor="middle" class="donut-big">{{ usersCount() }}</text>
              <text x="60" y="73" text-anchor="middle" class="donut-sub">comptes</text>
            </svg>
            <div class="legend">
              <div><span class="leg-dot" style="background:var(--ml-turquoise)"></span> Patients ({{ patientsCount() }})</div>
              <div><span class="leg-dot" style="background:var(--ml-violet)"></span> Praticiens ({{ praticiensCount() }})</div>
              <div><span class="leg-dot" style="background:var(--ml-navy)"></span> Admins ({{ adminsCount() }})</div>
            </div>
          </div>
          <div class="mini-bars">
            @for (m of moduleActivity; track m.label) {
              <div class="mbar-row">
                <div class="flex justify-between text-sm">
                  <span class="fw-600">{{ m.label }}</span>
                  <span class="text-muted">{{ m.pct }}%</span>
                </div>
                <div class="mbar-track">
                  <div class="mbar-fill" [style.width.%]="m.pct" [style.background]="m.color"></div>
                </div>
              </div>
            }
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Activité récente</div>
          <a routerLink="/administration" class="text-sm fw-600">Journal</a>
        </div>
        <div class="activity-list">
          @for (log of logs(); track log.id) {
            <div class="act-item">
              <span class="act-dot" [class]="'lvl-' + log.niveau"></span>
              <div>
                <div class="text-sm"><strong>{{ log.acteur }}</strong> — {{ log.action }}</div>
                <div class="text-xs text-muted">{{ log.module }} · {{ log.date }}</div>
              </div>
            </div>
          }
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">État des microservices Backend</div>
          <div class="card-subtitle">Inventaire basé sur l’analyse réelle du repository (ports Gateway → services)</div>
        </div>
        <a routerLink="/administration" class="btn btn-secondary btn-sm">Tester les pings</a>
      </div>
      <div class="table-wrap">
        <table class="ml-table">
          <thead><tr><th>Service</th><th>Port</th><th>Base de données</th><th>Technologie</th><th>État API</th></tr></thead>
          <tbody>
            @for (svc of services(); track svc.cle) {
              <tr>
                <td class="fw-600">{{ svc.nom }}</td>
                <td><code>:{{ svc.port }}</code></td>
                <td class="text-secondary">{{ svc.base }}</td>
                <td class="text-secondary">{{ svc.technologie }}</td>
                <td><app-status-badge [status]="svc.statutApi" /></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .metrics-split { display: grid; grid-template-columns: auto 1fr; gap: 28px; align-items: center; }
    .donut-wrap { display: flex; flex-direction: column; align-items: center; gap: 12px; }
    .donut { width: 148px; height: 148px; }
    .donut-big { font-family: var(--ml-font-display); font-size: 24px; font-weight: 800; fill: var(--ml-navy); }
    .donut-sub { font-size: 11px; fill: var(--ml-text-muted); }
    .legend { display: flex; flex-direction: column; gap: 5px; font-size: 0.8rem; color: var(--ml-text-secondary); }
    .leg-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }
    .mini-bars { display: flex; flex-direction: column; gap: 14px; }
    .mbar-track { height: 9px; background: var(--ml-bg); border-radius: 99px; overflow: hidden; margin-top: 5px; }
    .mbar-fill { height: 100%; border-radius: 99px; }
    .activity-list { display: flex; flex-direction: column; gap: 13px; }
    .act-item { display: flex; align-items: flex-start; gap: 10px; }
    .act-dot { width: 9px; height: 9px; border-radius: 50%; margin-top: 6px; flex-shrink: 0; background: var(--ml-info); }
    .lvl-success { background: var(--ml-success); }
    .lvl-warning { background: var(--ml-warning); }
    code { background: var(--ml-bg); padding: 2px 7px; border-radius: 6px; font-size: 0.8rem; color: var(--ml-navy); }
    @media (max-width: 720px) { .metrics-split { grid-template-columns: 1fr; } }
  `,
})
export class AdminDashboard implements OnInit {
  readonly auth = inject(AuthService);
  private readonly identiteApi = inject(IdentiteService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly demo = inject(DemoDataService);

  private readonly realUsers = signal<User[]>([]);
  private readonly realRdv = signal<RendezVous[]>([]);

  readonly moduleActivity = [
    { label: 'Dossier médical (MongoDB + GridFS)', pct: 100, color: '#12B8B0' },
    { label: 'Identité (FastAPI + PostgreSQL)', pct: 100, color: '#7767E8' },
    { label: 'Rendez-vous & Disponibilités', pct: 100, color: '#10264B' },
    { label: 'Facturation & Cabinets (Eureka)', pct: 100, color: '#2F80ED' },
  ];

  private readonly effectiveUsers = computed(() =>
    this.auth.isDemoMode() ? this.demo.users() : this.realUsers()
  );

  readonly usersCount = computed(() => this.effectiveUsers().length);
  readonly patientsCount = computed(() => this.effectiveUsers().filter((u) => u.roles.includes('PATIENT')).length);
  readonly praticiensCount = computed(() => this.effectiveUsers().filter((u) => u.roles.includes('MEDECIN')).length);
  readonly adminsCount = computed(() => this.effectiveUsers().filter((u) => u.roles.includes('ADMIN')).length);
  readonly rdvCount = computed(() =>
    this.auth.isDemoMode() ? this.demo.rendezvous().length : this.realRdv().length
  );
  readonly logs = this.demo.activityLogs;
  readonly services = this.demo.servicesStatus;

  ngOnInit(): void {
    if (!this.auth.isDemoMode()) {
      this.identiteApi.listUsers().subscribe({ next: (u) => this.realUsers.set(u), error: () => {} });
      this.rdvApi.list().subscribe({ next: (r) => this.realRdv.set(r), error: () => {} });
    }
  }
}
