import { Component, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-confirmation-dialog',
  imports: [Icon],
  template: `
    @if (open()) {
      <div class="modal-backdrop" (click)="cancelled.emit()" role="dialog" aria-modal="true">
        <div class="modal-panel confirm-panel" (click)="$event.stopPropagation()">
          <div class="modal-body confirm-body">
            <div class="confirm-icon" [class.danger]="danger()">
              <app-icon [name]="danger() ? 'alert' : 'info'" [size]="24" />
            </div>
            <h3>{{ title() }}</h3>
            <p>{{ message() }}</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="cancelled.emit()" [disabled]="loading()">
              {{ cancelLabel() }}
            </button>
            <button
              type="button"
              class="btn"
              [class.btn-danger]="danger()"
              [class.btn-primary]="!danger()"
              (click)="confirmed.emit()"
              [disabled]="loading()"
            >
              @if (loading()) { <span class="spinner spinner-sm"></span> }
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .confirm-panel { max-width: 440px; }
    .confirm-body { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px; padding: 28px 24px 22px; }
    .confirm-icon {
      width: 52px; height: 52px; border-radius: 14px;
      display: flex; align-items: center; justify-content: center;
      background: var(--ml-info-soft); color: var(--ml-info);
    }
    .confirm-icon.danger { background: var(--ml-danger-soft); color: var(--ml-danger); }
    p { font-size: 0.9rem; color: var(--ml-text-secondary); }
  `,
})
export class ConfirmationDialog {
  readonly open = input<boolean>(false);
  readonly title = input<string>('Confirmer l’action');
  readonly message = input<string>('Êtes-vous sûr de vouloir continuer ?');
  readonly confirmLabel = input<string>('Confirmer');
  readonly cancelLabel = input<string>('Annuler');
  readonly danger = input<boolean>(true);
  readonly loading = input<boolean>(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
