import { Component, input } from '@angular/core';
import { Icon } from '../icon/icon';

export type StatTone = 'turquoise' | 'navy' | 'violet' | 'success' | 'warning' | 'danger';

@Component({
  selector: 'app-stat-card',
  imports: [Icon],
  template: `
    <div class="stat-card card card-hover">
      <div class="stat-top">
        <span class="stat-label">{{ label() }}</span>
        <span class="stat-icon" [class]="'tone-' + tone()">
          <app-icon [name]="icon()" [size]="19" />
        </span>
      </div>
      <div class="stat-value">{{ value() }}</div>
      @if (hint() || trend()) {
        <div class="stat-meta">
          @if (trend()) {
            <span class="stat-trend" [class.neg]="trendNegative()">{{ trend() }}</span>
          }
          @if (hint()) {
            <span class="stat-hint">{{ hint() }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .stat-card { padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
    .stat-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .stat-label { font-size: 0.82rem; font-weight: 600; color: var(--ml-text-secondary); }
    .stat-icon {
      width: 40px; height: 40px; border-radius: 12px;
      display: inline-flex; align-items: center; justify-content: center;
    }
    .tone-turquoise { background: var(--ml-turquoise-soft); color: var(--ml-turquoise-dark); }
    .tone-navy { background: var(--ml-navy-soft); color: var(--ml-navy); }
    .tone-violet { background: var(--ml-violet-soft); color: var(--ml-violet); }
    .tone-success { background: var(--ml-success-soft); color: var(--ml-success); }
    .tone-warning { background: var(--ml-warning-soft); color: var(--ml-warning); }
    .tone-danger { background: var(--ml-danger-soft); color: var(--ml-danger); }
    .stat-value {
      font-family: var(--ml-font-display);
      font-size: 1.65rem; font-weight: 800; color: var(--ml-navy);
      letter-spacing: -0.025em; line-height: 1.15;
    }
    .stat-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .stat-trend {
      font-size: 0.74rem; font-weight: 700; padding: 2px 7px; border-radius: 999px;
      background: var(--ml-success-soft); color: #097254;
    }
    .stat-trend.neg { background: var(--ml-danger-soft); color: #a12c36; }
    .stat-hint { font-size: 0.78rem; color: var(--ml-text-muted); }
  `,
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input<string>('activity');
  readonly tone = input<StatTone>('turquoise');
  readonly hint = input<string>('');
  readonly trend = input<string>('');
  readonly trendNegative = input<boolean>(false);
}
