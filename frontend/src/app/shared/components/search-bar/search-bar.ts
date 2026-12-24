import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-search-bar',
  imports: [FormsModule, Icon],
  template: `
    <div class="search-wrap" [class.compact]="compact()">
      <app-icon name="search" [size]="16" class="search-icon" />
      <input
        type="search"
        [placeholder]="placeholder()"
        [ngModel]="value()"
        (ngModelChange)="value.set($event)"
        [attr.aria-label]="placeholder()"
      />
      @if (value()) {
        <button type="button" class="clear-btn" (click)="value.set('')" aria-label="Effacer">
          <app-icon name="x" [size]="14" />
        </button>
      }
    </div>
  `,
  styles: `
    .search-wrap {
      position: relative;
      display: flex;
      align-items: center;
      min-width: 220px;
      flex: 1;
      max-width: 380px;
    }
    .search-icon {
      position: absolute; left: 12px;
      color: var(--ml-text-muted); pointer-events: none;
    }
    input {
      width: 100%;
      padding: 9px 34px 9px 36px;
      font-family: var(--ml-font-sans);
      font-size: 0.87rem;
      color: var(--ml-navy);
      background: var(--ml-surface);
      border: 1px solid var(--ml-border-strong);
      border-radius: var(--ml-radius-sm);
      transition: all var(--ml-transition);
    }
    input:focus {
      outline: none;
      border-color: var(--ml-turquoise);
      box-shadow: 0 0 0 3px rgba(18, 184, 176, 0.14);
    }
    .compact input { padding: 7px 30px 7px 34px; background: var(--ml-bg); border-color: transparent; }
    .compact input:focus { background: var(--ml-surface); border-color: var(--ml-turquoise); }
    .clear-btn {
      position: absolute; right: 8px;
      background: transparent; border: none; padding: 4px;
      color: var(--ml-text-muted); cursor: pointer; border-radius: 6px;
      display: flex; align-items: center;
    }
    .clear-btn:hover { background: var(--ml-bg); color: var(--ml-navy); }
  `,
})
export class SearchBar {
  readonly value = model<string>('');
  readonly placeholder = input<string>('Rechercher...');
  readonly compact = input<boolean>(false);
}
