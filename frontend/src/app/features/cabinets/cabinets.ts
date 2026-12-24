import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DemoDataService } from '../../core/services/demo-data.service';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { Cabinet } from '../../shared/models';

@Component({
  selector: 'app-cabinets',
  imports: [FormsModule, Icon, PageHeader, StatCard, SearchBar, StatusBadge],
  template: `
    <app-page-header
      title="Cabinets & Établissements"
      subtitle="Gestion des cliniques, cabinets médicaux, locaux techniques et équipements."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Cabinets' }]"
    />

    <div class="alert alert-info mb-4">
      <app-icon name="info" [size]="18" />
      <span>
        Le microservice <code>cabinet-service (:8084)</code> expose actuellement <code>GET /api/cabinets/ping</code>.
        Les établissements et locaux affichés proviennent de <strong>données de démonstration</strong>.
      </span>
    </div>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Établissements" [value]="cabinets().length" icon="building" tone="navy" />
      <app-stat-card label="Locaux & salles" [value]="totalLocaux()" icon="home" tone="turquoise" />
      <app-stat-card label="Praticiens rattachés" [value]="totalPraticiens()" icon="stethoscope" tone="violet" />
      <app-stat-card label="Occupation moyenne" [value]="avgOccupation() + '%'" icon="activity" tone="success" />
    </div>

    <div class="toolbar">
      <app-search-bar [(value)]="search" placeholder="Rechercher un cabinet, ville ou spécialité..." />
      <select class="filter-select" [ngModel]="statutFilter()" (ngModelChange)="statutFilter.set($event)">
        <option value="">Tous statuts</option>
        <option value="ACTIF">Actif</option>
        <option value="EN_RENOVATION">En rénovation</option>
        <option value="INACTIF">Inactif</option>
      </select>
    </div>

    <div class="grid grid-3 mb-4">
      @for (cab of filteredCabinets(); track cab.id) {
        <article class="card card-hover cab-card" [class.selected]="selectedCabinet()?.id === cab.id" (click)="selectedCabinet.set(cab)">
          <div class="flex items-center justify-between gap-2">
            <span class="cab-icon"><app-icon name="building" [size]="20" /></span>
            <app-status-badge [status]="cab.statut" />
          </div>
          <div>
            <h3>{{ cab.nom }}</h3>
            <p class="text-sm text-muted flex items-center gap-2 mt-1">
              <app-icon name="map-pin" [size]="14" />
              {{ cab.adresse }}, {{ cab.ville }}
            </p>
          </div>
          <div class="cab-stats">
            <div><strong>{{ cab.nbPraticiens }}</strong><span>Praticiens</span></div>
            <div><strong>{{ cab.nbLocaux }}</strong><span>Locaux</span></div>
            <div><strong>{{ cab.tauxOccupation }}%</strong><span>Occupation</span></div>
          </div>
          <div class="occ-bar"><div class="occ-fill" [style.width.%]="cab.tauxOccupation"></div></div>
          <div class="flex gap-2 flex-wrap">
            @for (sp of cab.specialites; track sp) {
              <span class="chip">{{ sp }}</span>
            }
          </div>
        </article>
      }
    </div>

    @if (selectedCabinet(); as c) {
      <div class="card fade-in">
        <div class="card-header">
          <div>
            <div class="card-title">Détails & locaux — {{ c.nom }}</div>
            <div class="card-subtitle">{{ c.horaires }} · {{ c.telephone }} · {{ c.email }}</div>
          </div>
          <app-status-badge [status]="c.statut" />
        </div>
        <div class="table-wrap">
          <table class="ml-table">
            <thead>
              <tr><th>Local</th><th>Type</th><th>Étage</th><th>Surface</th><th>Équipements</th><th>Statut</th></tr>
            </thead>
            <tbody>
              @for (loc of c.locaux; track loc.id) {
                <tr>
                  <td class="fw-600">{{ loc.nom }}</td>
                  <td>{{ loc.type }}</td>
                  <td>{{ loc.etage }}</td>
                  <td>{{ loc.superficieM2 }} m²</td>
                  <td>
                    <div class="flex gap-2 flex-wrap">
                      @for (eq of loc.equipements; track eq) {
                        <span class="chip chip-turquoise">{{ eq }}</span>
                      }
                    </div>
                  </td>
                  <td><app-status-badge [status]="loc.statut" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
  styles: `
    .cab-card { display: flex; flex-direction: column; gap: 14px; cursor: pointer; }
    .cab-card.selected { border-color: var(--ml-turquoise); box-shadow: 0 0 0 2px rgba(18, 184, 176, 0.2); }
    .cab-icon {
      width: 42px; height: 42px; border-radius: 12px;
      background: var(--ml-navy-soft); color: var(--ml-navy);
      display: flex; align-items: center; justify-content: center;
    }
    .mt-1 { margin-top: 4px; }
    .cab-stats {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
      padding: 10px; border-radius: 10px; background: var(--ml-surface-alt); text-align: center;
    }
    .cab-stats strong { display: block; font-family: var(--ml-font-display); font-size: 1.05rem; color: var(--ml-navy); }
    .cab-stats span { font-size: 0.72rem; color: var(--ml-text-muted); }
    .occ-bar { height: 7px; border-radius: 99px; background: var(--ml-bg); overflow: hidden; }
    .occ-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--ml-turquoise), var(--ml-violet)); }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
  `,
})
export class Cabinets {
  private readonly demo = inject(DemoDataService);

  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly cabinets = this.demo.cabinets;
  readonly selectedCabinet = signal<Cabinet | null>(this.demo.cabinets()[0] ?? null);

  readonly filteredCabinets = computed(() => {
    const q = this.search().toLowerCase().trim();
    const s = this.statutFilter();
    return this.cabinets().filter((c) => {
      const mQ = !q || c.nom.toLowerCase().includes(q) || c.ville.toLowerCase().includes(q) || c.specialites.some((sp) => sp.toLowerCase().includes(q));
      const mS = !s || c.statut === s;
      return mQ && mS;
    });
  });

  readonly totalLocaux = computed(() => this.cabinets().reduce((acc, c) => acc + c.nbLocaux, 0));
  readonly totalPraticiens = computed(() => this.cabinets().reduce((acc, c) => acc + c.nbPraticiens, 0));
  readonly avgOccupation = computed(() => {
    const list = this.cabinets();
    return list.length ? Math.round(list.reduce((acc, c) => acc + c.tauxOccupation, 0) / list.length) : 0;
  });
}
