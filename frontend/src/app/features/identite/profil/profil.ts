import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-profil',
  imports: [ReactiveFormsModule, Icon, PageHeader, StatusBadge],
  template: `
    <app-page-header
      title="Mon profil"
      subtitle="Consultez et mettez à jour vos informations personnelles."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Profil' }]"
    />

    <div class="grid grid-asymmetric-rev">
      <div class="card profile-side">
        <span class="avatar avatar-lg" style="width:74px;height:74px;font-size:1.6rem">{{ auth.initials() }}</span>
        <h2 class="mt-3">{{ auth.displayName() }}</h2>
        <p class="text-sm">{{ auth.currentUser()?.email }}</p>
        <div class="flex gap-2 mt-3 flex-wrap justify-center">
          @for (r of auth.currentUser()?.roles ?? []; track r) {
            <app-status-badge [status]="r" [dot]="false" />
          }
          <app-status-badge [status]="auth.currentUser()?.statut || 'ACTIF'" />
        </div>
        <div class="divider" style="width:100%"></div>
        <div class="info-list">
          <div><app-icon name="phone" [size]="15" /> {{ auth.currentUser()?.telephone || 'Non renseigné' }}</div>
          <div><app-icon name="shield" [size]="15" /> ID compte : #{{ auth.currentUser()?.id }}</div>
          @if (auth.currentUser()?.specialite) {
            <div><app-icon name="stethoscope" [size]="15" /> {{ auth.currentUser()?.specialite }}</div>
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Informations personnelles</div>
            <div class="card-subtitle">Les modifications sont locales tant que l’endpoint PUT profil n’est pas disponible</div>
          </div>
        </div>
        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label">Nom complet <span class="req">*</span></label>
              <input class="form-control" formControlName="nom" />
            </div>
            <div class="form-field">
              <label class="form-label">Téléphone</label>
              <input class="form-control" formControlName="telephone" placeholder="+216 ..." />
            </div>
            <div class="form-field full">
              <label class="form-label">Adresse email</label>
              <input class="form-control" formControlName="email" [attr.disabled]="true" />
              <span class="form-hint">L’adresse email ne peut pas être modifiée directement.</span>
            </div>
          </div>
          <div class="mt-4 flex gap-3">
            <button type="submit" class="btn btn-primary" [disabled]="saving()">
              @if (saving()) { <span class="spinner spinner-sm"></span> }
              Enregistrer les modifications
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: `
    .profile-side { display: flex; flex-direction: column; align-items: center; text-align: center; }
    .justify-center { justify-content: center; }
    .info-list { width: 100%; display: flex; flex-direction: column; gap: 10px; text-align: left; font-size: 0.86rem; color: var(--ml-text-secondary); }
    .info-list div { display: flex; align-items: center; gap: 9px; }
  `,
})
export class Profil {
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);

  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    nom: [this.auth.displayName(), Validators.required],
    telephone: [this.auth.currentUser()?.telephone ?? ''],
    email: [this.auth.currentUser()?.email ?? ''],
  });

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    setTimeout(() => {
      this.saving.set(false);
      this.notifications.info(
        'Modifications enregistrées localement (endpoint Backend de mise à jour du profil en attente).',
        'Profil'
      );
    }, 350);
  }
}
