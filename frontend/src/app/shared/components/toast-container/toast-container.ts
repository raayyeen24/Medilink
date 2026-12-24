import { Component, inject } from '@angular/core';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-toast-container',
  imports: [Icon],
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="true">
      @for (toast of notifications.toasts(); track toast.id) {
        <div class="toast" [class]="'toast-' + toast.type" role="status">
          <div class="toast-icon">
            <app-icon
              [name]="
                toast.type === 'success'
                  ? 'check-circle'
                  : toast.type === 'error'
                  ? 'alert'
                  : toast.type === 'warning'
                  ? 'alert'
                  : 'info'
              "
              [size]="18"
            />
          </div>
          <div class="toast-content">
            @if (toast.title) {
              <strong>{{ toast.title }}</strong>
            }
            <span>{{ toast.message }}</span>
          </div>
          <button type="button" class="toast-close" (click)="notifications.dismiss(toast.id)" aria-label="Fermer">
            <app-icon name="x" [size]="15" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed; right: 20px; bottom: 20px;
      display: flex; flex-direction: column; gap: 10px;
      z-index: 1200; max-width: 390px; width: calc(100vw - 40px);
      pointer-events: none;
    }
    .toast {
      pointer-events: auto;
      display: flex; align-items: flex-start; gap: 11px;
      padding: 13px 14px; border-radius: 12px;
      background: var(--ml-surface);
      border: 1px solid var(--ml-border);
      box-shadow: var(--ml-shadow-md);
      animation: ml-fade-in 0.2s ease-out;
    }
    .toast-success { border-left: 4px solid var(--ml-success); }
    .toast-success .toast-icon { color: var(--ml-success); }
    .toast-error { border-left: 4px solid var(--ml-danger); }
    .toast-error .toast-icon { color: var(--ml-danger); }
    .toast-warning { border-left: 4px solid var(--ml-warning); }
    .toast-warning .toast-icon { color: var(--ml-warning); }
    .toast-info { border-left: 4px solid var(--ml-info); }
    .toast-info .toast-icon { color: var(--ml-info); }
    .toast-content { flex: 1; display: flex; flex-direction: column; gap: 2px; font-size: 0.84rem; }
    .toast-content strong { color: var(--ml-navy); font-size: 0.85rem; }
    .toast-content span { color: var(--ml-text-secondary); }
    .toast-close {
      background: transparent; border: none; color: var(--ml-text-muted);
      cursor: pointer; padding: 2px; border-radius: 6px; display: flex;
    }
    .toast-close:hover { background: var(--ml-bg); color: var(--ml-navy); }
  `,
})
export class ToastContainer {
  readonly notifications = inject(NotificationService);
}
