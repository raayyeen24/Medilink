import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { DemoDataService } from '../../../core/services/demo-data.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-praticien-dashboard',
  imports: [RouterLink, Icon, PageHeader, StatCard, StatusBadge],
  template: `
    <app-page-header
      [title]="'Bonjour, ' + auth.displayName()"
      subtitle="Suivi de vos consultations du jour, disponibilités et dossiers patients autorisés."
    >
      <a routerLink="/rendezvous" [queryParams]="{ tab: 'disponibilites' }" class="btn btn-secondary">
        <app-icon name="clock" [size]="16" />
        Gérer mes disponibilités
      </a>
      <a routerLink="/dossier" class="btn btn-primary">
        <app-icon name="folder" [size]="16" />
        Accéder aux dossiers
      </a>
    </app-page-header>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Rendez-vous du jour" [value]="todayRdv().length" icon="calendar" tone="turquoise" trend="+12%" hint="vs semaine dernière" />
      <app-stat-card label="Patients suivis" value="128" icon="users" tone="violet" trend="+6" hint="nouveaux ce mois" />
      <app-stat-card label="Dossiers autorisés" [value]="docsCount()" icon="file-text" tone="navy" hint="Synchronisés via GridFS" />
      <app-stat-card label="Taux de présence" value="94%" icon="trending-up" tone="success" hint="Sur les 30 derniers jours" />
    </div>

    <div class="grid grid-asymmetric mb-4">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Prochains patients du jour</div>
            <div class="card-subtitle">Planning de consultations — 24 décembre 2026</div>
          </div>
          <a routerLink="/rendezvous" class="btn btn-secondary btn-sm">Planning complet</a>
        </div>
        <div class="agenda-list">
          @for (rdv of upcomingRdv(); track rdv.id) {
            <div class="agenda-item">
              <div class="agenda-time">
                <strong>{{ rdv.heure }}</strong>
                <span>{{ rdv.dureeMinutes }} min</span>
              </div>
              <div class="agenda-bar" [class]="'bar-' + rdv.statut"></div>
              <div class="agenda-info">
                <div class="fw-600">{{ rdv.patientNom }}</div>
                <div class="text-xs text-muted">{{ rdv.motif }} · {{ rdv.cabinetNom }}</div>
              </div>
              <div class="agenda-badges">
                <app-status-badge [status]="rdv.type" [dot]="false" />
                <app-status-badge [status]="rdv.statut" />
              </div>
            </div>
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Activité hebdomadaire</div>
            <div class="card-subtitle">Consultations réalisées par jour</div>
          </div>
        </div>
        <div class="bar-chart" role="img" aria-label="Graphique des consultations de la semaine">
          @for (day of weekStats; track day.label) {
            <div class="bar-col">
              <span class="bar-val">{{ day.count }}</span>
              <div class="bar-track">
                <div class="bar-fill" [style.height.%]="(day.count / 16) * 100" [class.highlight]="day.highlight"></div>
              </div>
              <span class="bar-label">{{ day.label }}</span>
            </div>
          }
        </div>
        <div class="divider"></div>
        <div class="flex items-center justify-between text-sm">
          <span class="text-muted">Total semaine</span>
          <strong class="fw-700" style="color:var(--ml-navy)">62 consultations</strong>
        </div>
      </div>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <div class="card-header">
          <div class="card-title">Mes disponibilités</div>
          <a routerLink="/rendezvous" [queryParams]="{ tab: 'disponibilites' }" class="text-sm fw-600">Modifier</a>
        </div>
        <div class="dispo-grid">
          @for (d of disponibilites(); track d.id) {
            <div class="dispo-item" [class.off]="!d.actif">
              <strong>{{ d.jourSemaine }}</strong>
              <span class="text-xs text-muted">{{ d.actif ? d.debut + ' – ' + d.fin : 'Indisponible' }}</span>
              <app-status-badge [status]="d.actif ? d.type : 'INACTIF'" [dot]="false" />
            </div>
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Dossiers récents autorisés</div>
          <a routerLink="/dossier" class="text-sm fw-600">Ouvrir le module</a>
        </div>
        <div class="table-wrap">
          <table class="ml-table">
            <thead><tr><th>Patient</th><th>Document</th><th>Type</th></tr></thead>
            <tbody>
              @for (doc of docs(); track doc.id) {
                <tr>
                  <td class="fw-600">#{{ doc.patientId }}</td>
                  <td>{{ doc.titre }}</td>
                  <td><app-status-badge [status]="doc.type" [dot]="false" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: `
    .agenda-list { display: flex; flex-direction: column; gap: 10px; }
    .agenda-item {
      display: flex; align-items: center; gap: 14px; padding: 12px 14px;
      border-radius: 12px; border: 1px solid var(--ml-border); background: var(--ml-surface-alt);
      flex-wrap: wrap;
    }
    .agenda-time { min-width: 56px; display: flex; flex-direction: column; }
    .agenda-time strong { font-family: var(--ml-font-display); color: var(--ml-navy); font-size: 0.95rem; }
    .agenda-time span { font-size: 0.72rem; color: var(--ml-text-muted); }
    .agenda-bar { width: 4px; height: 34px; border-radius: 99px; background: var(--ml-turquoise); }
    .bar-EN_ATTENTE { background: var(--ml-warning); }
    .bar-ANNULE { background: var(--ml-danger); }
    .bar-TERMINE { background: var(--ml-info); }
    .agenda-info { flex: 1; min-width: 160px; }
    .agenda-badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .bar-chart { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; align-items: end; height: 185px; padding-top: 12px; }
    .bar-col { display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; }
    .bar-val { font-size: 0.74rem; font-weight: 700; color: var(--ml-navy); }
    .bar-track { flex: 1; width: 100%; max-width: 34px; background: var(--ml-bg); border-radius: 10px; display: flex; align-items: flex-end; overflow: hidden; }
    .bar-fill { width: 100%; border-radius: 10px; background: linear-gradient(180deg, var(--ml-turquoise), #0d9992); transition: height 0.4s ease; }
    .bar-fill.highlight { background: linear-gradient(180deg, var(--ml-violet), var(--ml-violet-dark)); }
    .bar-label { font-size: 0.74rem; font-weight: 600; color: var(--ml-text-muted); }
    .dispo-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .dispo-item {
      padding: 11px 12px; border-radius: 11px; border: 1px solid var(--ml-border);
      display: flex; flex-direction: column; gap: 5px; align-items: flex-start;
    }
    .dispo-item.off { opacity: 0.6; background: var(--ml-surface-alt); }
  `,
})
export class PraticienDashboard {
  readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);

  readonly weekStats = [
    { label: 'Lun', count: 11, highlight: false },
    { label: 'Mar', count: 14, highlight: false },
    { label: 'Mer', count: 8, highlight: false },
    { label: 'Jeu', count: 15, highlight: true },
    { label: 'Ven', count: 10, highlight: false },
    { label: 'Sam', count: 4, highlight: false },
  ];

  readonly todayRdv = computed(() =>
    this.demo.rendezvous().filter((r) => r.date === '2026-12-24')
  );
  readonly upcomingRdv = computed(() =>
    this.demo.rendezvous().filter((r) => r.statut === 'CONFIRME' || r.statut === 'EN_ATTENTE').slice(0, 5)
  );
  readonly disponibilites = this.demo.disponibilites;
  readonly docs = computed(() => this.demo.documents().slice(0, 4));
  readonly docsCount = computed(() => this.demo.documents().length);
}
