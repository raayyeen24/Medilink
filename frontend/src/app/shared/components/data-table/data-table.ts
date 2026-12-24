import { Component, computed, input, model } from '@angular/core';
import { Icon } from '../icon/icon';

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

@Component({
  selector: 'app-data-table',
  imports: [Icon],
  template: `
    <div class="table-card">
      @if (loading()) {
        <div class="loading-row">
          <div class="spinner"></div>
          <span>Chargement des données...</span>
        </div>
      } @else if (totalItems() === 0) {
        <div class="empty-state">
          <div class="empty-icon"><app-icon name="folder" [size]="24" /></div>
          <h3>{{ emptyTitle() }}</h3>
          <p class="text-sm">{{ emptyMessage() }}</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="ml-table">
            <thead>
              <tr>
                @for (col of columns(); track col.key) {
                  <th [style.text-align]="col.align ?? 'left'">{{ col.label }}</th>
                }
              </tr>
            </thead>
            <tbody>
              <ng-content />
            </tbody>
          </table>
        </div>
        @if (showPagination() && totalPages() > 1) {
          <div class="pagination table-pagination">
            <span>
              Page {{ page() }} sur {{ totalPages() }} · {{ totalItems() }} résultat{{ totalItems() > 1 ? 's' : '' }}
            </span>
            <div class="pagination-btns">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                [disabled]="page() <= 1"
                (click)="page.set(page() - 1)"
              >
                <app-icon name="chevron-left" [size]="15" />
                Précédent
              </button>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                [disabled]="page() >= totalPages()"
                (click)="page.set(page() + 1)"
              >
                Suivant
                <app-icon name="chevron-right" [size]="15" />
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .table-card { width: 100%; }
    .loading-row {
      display: flex; align-items: center; justify-content: center;
      gap: 12px; padding: 40px 20px; color: var(--ml-text-muted); font-size: 0.9rem;
    }
    .table-pagination { padding: 14px 4px 2px; border-top: 1px solid var(--ml-border); margin-top: 4px; }
  `,
})
export class DataTable {
  readonly columns = input.required<TableColumn[]>();
  readonly loading = input<boolean>(false);
  readonly totalItems = input<number>(0);
  readonly pageSize = input<number>(8);
  readonly page = model<number>(1);
  readonly showPagination = input<boolean>(true);
  readonly emptyTitle = input<string>('Aucun résultat');
  readonly emptyMessage = input<string>('Ajustez vos filtres ou ajoutez une nouvelle entrée.');

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalItems() / this.pageSize())));
}
