import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/components/icon/icon';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  template: `
    <div class="fp-page">
      <div class="fp-card fade-in">
        <a routerLink="/auth/login" class="back-link">
          <app-icon name="arrow-left" [size]="15" />
          Retour à la connexion
        </a>

        @if (!submitted()) {
          <div class="icon-badge"><app-icon name="lock" [size]="24" /></div>
          <h2>Mot de passe oublié ?</h2>
          <p class="mt-2 mb-4">
            Saisissez votre adresse email pour initier la procédure de réinitialisation.
          </p>

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="form-field mb-4">
              <label class="form-label" for="fp-email">Adresse email <span class="req">*</span></label>
              <input
                id="fp-email"
                type="email"
                class="form-control"
                formControlName="email"
                placeholder="nom@exemple.com"
              />
              @if (form.controls.email.invalid && form.controls.email.touched) {
                <span class="form-error">Veuillez saisir une adresse email valide.</span>
              }
            </div>
            <button type="submit" class="btn btn-primary btn-lg w-full">
              Envoyer la demande
            </button>
          </form>
        } @else {
          <div class="icon-badge success"><app-icon name="check-circle" [size]="26" /></div>
          <h2>Demande enregistrée (aperçu)</h2>
          <p class="mt-2">
            Si un compte correspond à <strong>{{ form.controls.email.value }}</strong>,
            un lien de réinitialisation sera envoyé une fois l’endpoint Backend de récupération activé.
          </p>
          <div class="alert alert-info mt-3">
            <app-icon name="info" [size]="18" />
            <span>Note technique : l’endpoint de réinitialisation n’est pas encore présent dans <code>identite-service</code>.</span>
          </div>
          <a routerLink="/auth/login" class="btn btn-secondary w-full mt-4">Revenir à la connexion</a>
        }
      </div>
    </div>
  `,
  styles: `
    .fp-page {
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 24px 16px; background: var(--ml-bg);
    }
    .fp-card {
      width: 100%; max-width: 440px; background: var(--ml-surface);
      border: 1px solid var(--ml-border); border-radius: var(--ml-radius-lg);
      padding: 32px; box-shadow: var(--ml-shadow-sm);
    }
    .back-link { display: inline-flex; align-items: center; gap: 6px; font-size: 0.84rem; font-weight: 600; color: var(--ml-text-secondary); margin-bottom: 20px; }
    .icon-badge {
      width: 52px; height: 52px; border-radius: 14px;
      background: var(--ml-violet-soft); color: var(--ml-violet);
      display: flex; align-items: center; justify-content: center; margin-bottom: 14px;
    }
    .icon-badge.success { background: var(--ml-success-soft); color: var(--ml-success); }
    .w-full { width: 100%; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
  `,
})
export class ForgotPassword {
  private readonly fb = inject(FormBuilder);
  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitted.set(true);
  }
}
