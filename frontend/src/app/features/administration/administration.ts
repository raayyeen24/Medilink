import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import { CabinetService } from '../cabinets/cabinets.service';
import { IdentiteService } from '../identite/identite.service';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { ServiceStatus } from '../../shared/models';

@Component({
  selector: 'app-administration',
  imports: [RouterLink, Icon, PageHeader, StatCard, StatusBadge],
  template: `
    <app-page-header
      title="Administration"
      subtitle="Supervision des microservices, matrice des rôles, journal d’activité et accès aux modules."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Administration' }]"
    >
      <button type="button" class="btn btn-navy" (click)="checkPings()" [disabled]="checking()">
        @if (checking()) { <span class="spinner spinner-sm"></span> } @else { <app-icon name="refresh" [size]="16" /> }
        Tester les services via Gateway
      </button>
    </app-page-header>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Microservices" [value]="services().length" icon="server" tone="navy" hint="Derrière Gateway :8080" />
      <app-stat-card label="Utilisateurs" [value]="usersCount()" icon="users" tone="turquoise" />
      <app-stat-card label="Cabinets" [value]="cabinetsCount()" icon="building" tone="violet" />
      <app-stat-card label="Événements récents" [value]="logs().length" icon="activity" tone="success" />
    </div>

    <div class="card mb-4">
      <div class="card-header">
        <div>
          <div class="card-title">Supervision des microservices</div>
          <div class="card-subtitle">Tous les appels passent par <code>{{ apiUrl }}</code> (jamais d’appel direct aux ports 8081–8085)</div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="ml-table">
          <thead>
            <tr><th>Microservice</th><th>Port</th><th>Base de données</th><th>Endpoints réels / prévus</th><th>État</th></tr>
          </thead>
          <tbody>
            @for (svc of services(); track svc.cle) {
              <tr>
                <td>
                  <div class="fw-600">{{ svc.nom }}</div>
                  <div class="text-xs text-muted">{{ svc.technologie }}</div>
                </td>
                <td><code>:{{ svc.port }}</code></td>
                <td class="text-secondary">{{ svc.base }}</td>
                <td>
                  <div class="flex gap-2 flex-wrap">
                    @for (ep of svc.endpoints; track ep) {
                      <code class="ep-chip">{{ ep }}</code>
                    }
                  </div>
                </td>
                <td><app-status-badge [status]="svc.statutApi" /></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <div class="card-header">
          <div class="card-title">Matrice des rôles & accès</div>
          <a routerLink="/identite" class="text-sm fw-600">Gérer les comptes</a>
        </div>
        <div class="table-wrap">
          <table class="ml-table">
            <thead>
              <tr><th>Module</th><th style="text-align:center">Patient</th><th style="text-align:center">Praticien</th><th style="text-align:center">Admin</th></tr>
            </thead>
            <tbody>
              @for (row of roleMatrix; track row.module) {
                <tr>
                  <td class="fw-600">{{ row.module }}</td>
                  <td style="text-align:center"><app-icon [name]="row.patient ? 'check-circle' : 'x'" [size]="17" [style.color]="row.patient ? 'var(--ml-success)' : 'var(--ml-text-muted)'" /></td>
                  <td style="text-align:center"><app-icon [name]="row.medecin ? 'check-circle' : 'x'" [size]="17" [style.color]="row.medecin ? 'var(--ml-success)' : 'var(--ml-text-muted)'" /></td>
                  <td style="text-align:center"><app-icon [name]="row.admin ? 'check-circle' : 'x'" [size]="17" [style.color]="row.admin ? 'var(--ml-success)' : 'var(--ml-text-muted)'" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Journal d’activité récente</div>
          <span class="demo-pill">Démo</span>
        </div>
        <div class="logs-list">
          @for (log of logs(); track log.id) {
            <div class="log-row">
              <app-status-badge [status]="log.role" [dot]="false" />
              <div class="flex-1">
                <div class="text-sm"><strong>{{ log.acteur }}</strong> — {{ log.action }}</div>
                <div class="text-xs text-muted">{{ log.module }} · {{ log.date }}</div>
              </div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .ep-chip { font-size: 0.7rem; padding: 2px 6px; border-radius: 5px; background: var(--ml-bg); color: var(--ml-navy); }
    code { background: var(--ml-bg); padding: 2px 6px; border-radius: 5px; font-size: 0.78rem; color: var(--ml-navy); }
    .logs-list { display: flex; flex-direction: column; gap: 12px; }
    .log-row { display: flex; align-items: flex-start; gap: 10px; padding-bottom: 11px; border-bottom: 1px solid var(--ml-border); }
    .log-row:last-child { border-bottom: none; padding-bottom: 0; }
    .flex-1 { flex: 1; }
  `,
})
export class Administration implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly identiteApi = inject(IdentiteService);
  private readonly cabinetApi = inject(CabinetService);
  private readonly demo = inject(DemoDataService);
  private readonly notifications = inject(NotificationService);

  readonly apiUrl = environment.apiUrl;
  readonly checking = signal(false);
  readonly services = this.demo.servicesStatus;
  readonly logs = this.demo.activityLogs;
  readonly realUsersCount = signal(0);
  readonly realCabinetsCount = signal(0);
  readonly usersCount = computed(() =>
    this.auth.isDemoMode() ? this.demo.users().length : this.realUsersCount()
  );
  readonly cabinetsCount = computed(() =>
    this.auth.isDemoMode() ? this.demo.cabinets().length : this.realCabinetsCount()
  );

  ngOnInit(): void {
    if (!this.auth.isDemoMode()) {
      this.identiteApi.listUsers().subscribe({ next: (u) => this.realUsersCount.set(u.length), error: () => {} });
      this.cabinetApi.list().subscribe({ next: (c) => this.realCabinetsCount.set(c.length), error: () => {} });
      this.checkPings();
    }
  }

  readonly roleMatrix = [
    { module: 'Dashboard', patient: true, medecin: true, admin: true },
    { module: 'Identité / Utilisateurs', patient: false, medecin: true, admin: true },
    { module: 'Rendez-vous', patient: true, medecin: true, admin: true },
    { module: 'Dossier médical', patient: true, medecin: true, admin: true },
    { module: 'Facturation', patient: true, medecin: true, admin: true },
    { module: 'Cabinets', patient: true, medecin: true, admin: true },
    { module: 'Administration', patient: false, medecin: false, admin: true },
  ];

  checkPings(): void {
    this.checking.set(true);
    const headers = new HttpHeaders({ 'X-Silent-Error': 'true' });
    const probes: { cle: string; path: string }[] = [
      { cle: 'identite', path: '/utilisateurs/ping' },
      { cle: 'rendezvous', path: '/rendezvous/ping' },
      { cle: 'facturation', path: '/factures/ping' },
      { cle: 'cabinet', path: '/cabinets/ping' },
      { cle: 'dossier', path: '/documents/ping' },
    ];

    let done = 0;
    let reachableCount = 0;
    probes.forEach((p) => {
      this.http.get(`${this.apiUrl}${p.path}`, { headers, responseType: 'text' }).subscribe({
        next: () => {
          reachableCount++;
          this.setStatus(p.cle, 'OPERATIONNEL');
          this.setStatus('gateway', 'OPERATIONNEL');
          this.setStatus('eureka', 'OPERATIONNEL');
          if (++done === probes.length) this.finishCheck(reachableCount);
        },
        error: () => {
          this.setStatus(p.cle, 'INDISPONIBLE');
          if (++done === probes.length) {
            if (reachableCount === 0) this.setStatus('gateway', 'INDISPONIBLE');
            this.finishCheck(reachableCount);
          }
        },
      });
    });
  }

  private setStatus(cle: string, statutApi: ServiceStatus['statutApi']): void {
    this.demo.servicesStatus.update((list) =>
      list.map((s) => (s.cle === cle ? { ...s, statutApi } : s))
    );
  }

  private finishCheck(reachableCount: number): void {
    this.checking.set(false);
    this.notifications.info(
      `Vérification Gateway terminée (${reachableCount}/5 services joignables).`,
      'Supervision'
    );
  }
}
