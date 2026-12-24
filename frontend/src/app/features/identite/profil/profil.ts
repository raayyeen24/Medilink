import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { IdentiteService } from '../identite.service';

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
          <div><app-icon name="phone" [size]="15" /> {{ form.controls.telephone.value || 'Non renseigné' }}</div>
          <div><app-icon name="shield" [size]="15" /> ID compte : #{{ auth.currentUser()?.id }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Informations personnelles</div>
            <div class="card-subtitle">Enregistrement sécurisé sur <code>identite-service</code></div>
          </div>
        </div>
        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label">Prénom</label>
              <input class="form-control" formControlName="prenom" placeholder="Votre prénom" />
            </div>
            <div class="form-field">
              <label class="form-label">Nom <span class="req">*</span></label>
              <input class="form-control" formControlName="nom" />
              @if (form.controls.nom.touched && form.controls.nom.invalid) {
                <span class="form-error">Le nom est obligatoire (min 2 caractères).</span>
              }
            </div>
            <div class="form-field">
              <label class="form-label">Téléphone</label>
              <input class="form-control" formControlName="telephone" placeholder="+216 ..." />
              @if (form.controls.telephone.touched && form.controls.telephone.invalid) {
                <span class="form-error">Format de téléphone invalide.</span>
              }
            </div>
            <div class="form-field">
              <label class="form-label">Adresse email</label>
              <input class="form-control" formControlName="email" [attr.disabled]="true" />
              <span class="form-hint">L’adresse email ne peut pas être modifiée directement.</span>
            </div>
          </div>
          <div class="mt-4 flex gap-3">
            <button type="submit" class="btn btn-primary" [disabled]="saving() || form.invalid">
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
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
  `,
})
export class Profil implements OnInit {
  readonly auth = inject(AuthService);
  private readonly identiteApi = inject(IdentiteService);
  private readonly fb = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);

  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    prenom: [this.auth.currentUser()?.prenom ?? ''],
    nom: [this.auth.currentUser()?.nom ?? '', [Validators.required, Validators.minLength(2)]],
    telephone: [this.auth.currentUser()?.telephone ?? '', [Validators.pattern(/^$|^[+0-9\s.\-()]{8,22}$/)]],
    email: [this.auth.currentUser()?.email ?? ''],
  });

  ngOnInit(): void {
    if (!this.auth.isDemoMode()) {
      this.identiteApi.getMe().subscribe({
        next: (u) => {
          this.auth.setCurrentUser(u);
          this.form.patchValue({
            prenom: u.prenom ?? '',
            nom: u.nom,
            telephone: u.telephone ?? '',
            email: u.email,
          });
        },
        error: () => {},
      });
    }
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    if (this.auth.isDemoMode()) {
      this.notifications.info('Modifications enregistrées localement (mode aperçu).', 'Profil');
      return;
    }
    this.saving.set(true);
    this.identiteApi
      .updateMe({
        nom: v.nom.trim(),
        prenom: v.prenom.trim() || null,
        telephone: v.telephone.trim() || null,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.auth.setCurrentUser(updated);
          this.notifications.success('Profil mis à jour avec succès.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.detail || err.error?.message || 'Erreur lors de la mise à jour.');
        },
      });
  }
}
