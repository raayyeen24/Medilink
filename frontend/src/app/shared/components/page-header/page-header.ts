import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BreadcrumbItem } from '../../models';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-page-header',
  imports: [RouterLink, Icon],
  template: `
    <header class="page-header">
      <div class="header-main">
        @if (breadcrumbs().length) {
          <nav class="breadcrumbs" aria-label="Fil d'Ariane">
            @for (item of breadcrumbs(); track item.label; let last = $last) {
              @if (item.route && !last) {
                <a [routerLink]="item.route">{{ item.label }}</a>
                <app-icon name="chevron-right" [size]="13" />
              } @else {
                <span [class.current]="last">{{ item.label }}</span>
              }
            }
          </nav>
        }
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p class="subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="header-actions">
        <ng-content />
      </div>
    </header>
  `,
  styles: `
    .page-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 22px;
    }
    .header-main { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .breadcrumbs {
      display: flex; align-items: center; gap: 6px;
      font-size: 0.78rem; color: var(--ml-text-muted); margin-bottom: 2px;
    }
    .breadcrumbs a { color: var(--ml-text-secondary); font-weight: 500; }
    .breadcrumbs a:hover { color: var(--ml-turquoise-dark); }
    .breadcrumbs .current { color: var(--ml-turquoise-dark); font-weight: 600; }
    .subtitle { font-size: 0.9rem; color: var(--ml-text-secondary); }
    .header-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly breadcrumbs = input<BreadcrumbItem[]>([]);
}
