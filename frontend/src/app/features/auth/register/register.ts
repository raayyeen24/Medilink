import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { UserRole } from '../../../shared/models';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return pw && confirm && pw !== confirm ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  template: `
    <div class="auth-simple-page">
      <div class="auth-simple-card fade-in">
        <a routerLink="/auth/login" class="back-link">
          <app-icon name="arrow-left" [size]="15" />
          Retour à la connexion
        </a>

        <div class="head">
          <h2>Créer un compte MediLink</h2>
          <p>Inscription transmise à l’API Gateway (<code>POST /api/auth/register</code>).</p>
        </div>

        @if (errorMsg()) {
          <div class="alert alert-danger mb-3">
            <app-icon name="alert" [size]="18" />
            <span>{{ errorMsg() }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="reg-prenom">Prénom <span class="req">*</span></label>
              <input id="reg-prenom" class="form-control" formControlName="prenom" placeholder="Ex. Amira" />
              @if (invalid('prenom')) { <span class="form-error">Le prénom est requis.</span> }
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-nom">Nom <span class="req">*</span></label>
              <input id="reg-nom" class="form-control" formControlName="nom" placeholder="Ex. Ben Ali" />
              @if (invalid('nom')) { <span class="form-error">Le nom est requis.</span> }
            </div>

            <div class="form-field full">
              <label class="form-label" for="reg-email">Adresse email <span class="req">*</span></label>
              <input id="reg-email" type="email" class="form-control" formControlName="email" placeholder="amira@exemple.com" />
              @if (invalid('email')) { <span class="form-error">Adresse email invalide.</span> }
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-tel">Téléphone</label>
              <input id="reg-tel" type="tel" class="form-control" formControlName="telephone" placeholder="+216 22 000 000" />
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-role">Type de compte</label>
              <select id="reg-role" class="form-control" formControlName="role">
                <option value="PATIENT">Patient</option>
                <option value="MEDECIN">Praticien (Médecin)</option>
              </select>
              <span class="form-hint">Le rôle ADMIN n’est pas ouvert à l’auto-inscription.</span>
            </div>

            @if (form.controls.role.value === 'MEDECIN') {
              <div class="form-field">
                <label class="form-label" for="reg-specialite">Spécialité</label>
                <input id="reg-specialite" list="med-specialites" class="form-control" formControlName="specialite" placeholder="Ex. Cardiologie" />
                <datalist id="med-specialites">
                  <option value="Médecine générale"></option>
                  <option value="Cardiologie"></option>
                  <option value="Dermatologie"></option>
                  <option value="Pédiatrie"></option>
                  <option value="Gynécologie"></option>
                  <option value="Ophtalmologie"></option>
                  <option value="Neurologie"></option>
                  <option value="Orthopédie"></option>
                </datalist>
              </div>

              <div class="form-field">
                <label class="form-label" for="reg-cabinet">Cabinet / Établissement</label>
                <input id="reg-cabinet" class="form-control" formControlName="cabinetNom" placeholder="Ex. Cabinet Médical Centre" />
              </div>
            }

            <div class="form-field">
              <label class="form-label" for="reg-pw">Mot de passe <span class="req">*</span></label>
              <input id="reg-pw" type="password" class="form-control" formControlName="password" placeholder="Minimum 6 caractères" />
              @if (invalid('password')) { <span class="form-error">Minimum 6 caractères requis.</span> }
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-cpw">Confirmation <span class="req">*</span></label>
              <input id="reg-cpw" type="password" class="form-control" formControlName="confirmPassword" placeholder="Confirmez le mot de passe" />
              @if (form.errors?.['passwordMismatch'] && form.controls.confirmPassword.touched) {
                <span class="form-error">Les mots de passe ne correspondent pas.</span>
              }
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-lg w-full mt-4" [disabled]="submitting()">
            @if (submitting()) { <span class="spinner spinner-sm"></span> }
            Créer mon compte
          </button>
        </form>

        <p class="switch">
          Vous avez déjà un compte ?
          <a routerLink="/auth/login" class="fw-600">Se connecter</a>
        </p>
      </div>
    </div>
  `,
  styles: `
    .auth-simple-page {
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 28px 18px;
      background: radial-gradient(circle at 12% 15%, rgba(18, 184, 176, 0.12), transparent 40%), var(--ml-bg);
    }
    .auth-simple-card {
      width: 100%; max-width: 560px; background: var(--ml-surface);
      border: 1px solid var(--ml-border); border-radius: var(--ml-radius-lg);
      padding: 32px; box-shadow: var(--ml-shadow-sm);
    }
    .back-link { display: inline-flex; align-items: center; gap: 6px; font-size: 0.84rem; font-weight: 600; margin-bottom: 18px; color: var(--ml-text-secondary); }
    .head { margin-bottom: 22px; }
    .head h2 { font-size: 1.5rem; margin-bottom: 6px; }
    .head p { font-size: 0.87rem; }
    .w-full { width: 100%; }
    .switch { text-align: center; margin-top: 18px; font-size: 0.86rem; }
    code { background: var(--ml-bg); padding: 2px 6px; border-radius: 5px; font-size: 0.8rem; color: var(--ml-navy); }
  `,
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly submitting = signal(false);
  readonly errorMsg = signal('');

  readonly form = this.fb.nonNullable.group(
    {
      prenom: ['', [Validators.required]],
      nom: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      telephone: [''],
      role: ['PATIENT' as UserRole],
      specialite: [''],
      cabinetNom: [''],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordMatchValidator }
  );

  invalid(field: 'prenom' | 'nom' | 'email' | 'password'): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.dirty || c.touched);
  }

  onSubmit(): void {
    this.errorMsg.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    this.submitting.set(true);

    this.auth
      .register({
        prenom: v.prenom.trim(),
        nom: v.nom.trim(),
        email: v.email.trim(),
        telephone: v.telephone.trim() || null,
        specialite: v.role === 'MEDECIN' ? (v.specialite.trim() || null) : null,
        cabinetNom: v.role === 'MEDECIN' ? (v.cabinetNom.trim() || null) : null,
        mot_de_passe: v.password,
        roles: [v.role],
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.notifications.success('Compte créé avec succès ! Vous pouvez maintenant vous connecter.');
          this.router.navigate(['/auth/login']);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMsg.set(
            err.status === 0
              ? "API Gateway inaccessible. Impossible de créer un compte réel sans backend identite-service."
              : err.error?.detail || err.error?.message || "Erreur lors de l'inscription."
          );
        },
      });
  }
}
