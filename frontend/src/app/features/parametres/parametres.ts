import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { NotificationService } from '../../core/services/notification.service';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';

@Component({
  selector: 'app-parametres',
  imports: [FormsModule, Icon, PageHeader],
  template: `
    <app-page-header
      title="Paramètres de l’application"
      subtitle="Préférences d’affichage, notifications et informations de configuration API."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Paramètres' }]"
    />

    <div class="grid grid-2">
      <div class="card">
        <div class="card-header">
          <div class="card-title">Préférences générales</div>
        </div>
        <div class="pref-list">
          <label class="pref-row">
            <div>
              <strong>Notifications par email</strong>
              <span class="text-xs text-muted">Rappels de rendez-vous et nouveaux documents médicaux.</span>
            </div>
            <input type="checkbox" [(ngModel)]="notifEmail" />
          </label>
          <label class="pref-row">
            <div>
              <strong>Alertes facturation</strong>
              <span class="text-xs text-muted">Prévenir avant l’échéance des factures en attente.</span>
            </div>
            <input type="checkbox" [(ngModel)]="notifFactures" />
          </label>
          <label class="pref-row">
            <div>
              <strong>Langue de l’interface</strong>
              <span class="text-xs text-muted">Langue principale de MediLink.</span>
            </div>
            <select class="filter-select" [(ngModel)]="langue">
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        <button type="button" class="btn btn-primary mt-4" (click)="savePrefs()">
          <app-icon name="check" [size]="16" />
          Enregistrer
        </button>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Configuration API Gateway</div>
        </div>
        <div class="cfg-list">
          <div><small>URL Passerelle</small><code>{{ env.apiUrl }}</code></div>
          <div><small>Version frontend</small><strong>{{ env.version }}</strong></div>
          <div><small>Limite d’upload GridFS</small><strong>10 Mo</strong></div>
          <div><small>Formats autorisés</small><strong>PDF, JPEG, PNG, WEBP</strong></div>
        </div>
        <div class="alert alert-info mt-4">
          <app-icon name="shield" [size]="18" />
          <span>Aucun secret ni mot de passe n’est exposé ou stocké côté frontend.</span>
        </div>
      </div>
    </div>
  `,
  styles: `
    .pref-list { display: flex; flex-direction: column; gap: 14px; }
    .pref-row {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 12px; border-radius: 10px; background: var(--ml-surface-alt); border: 1px solid var(--ml-border);
      cursor: pointer;
    }
    .pref-row strong { display: block; font-size: 0.9rem; color: var(--ml-navy); }
    .cfg-list { display: flex; flex-direction: column; gap: 12px; }
    .cfg-list div { display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px solid var(--ml-border); font-size: 0.88rem; }
    .cfg-list div:last-child { border-bottom: none; padding-bottom: 0; }
    .cfg-list small { color: var(--ml-text-muted); }
    code { background: var(--ml-bg); padding: 2px 7px; border-radius: 6px; font-size: 0.82rem; color: var(--ml-navy); }
  `,
})
export class Parametres {
  private readonly notifications = inject(NotificationService);
  readonly env = environment;

  notifEmail = true;
  notifFactures = true;
  langue = 'fr';
  readonly saved = signal(false);

  savePrefs(): void {
    this.saved.set(true);
    this.notifications.success('Préférences enregistrées localement.');
  }
}
