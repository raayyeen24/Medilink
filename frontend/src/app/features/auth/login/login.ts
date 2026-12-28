import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { STORAGE_KEYS } from '../../../core/constants';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { UserRole } from '../../../shared/models';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  template: `
    <div class="auth-page">
      <section class="auth-brand-panel">
        <div class="brand-logo">
          <span class="mark">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 4v16M4 12h16" stroke="white" stroke-width="3.2" stroke-linecap="round" />
            </svg>
          </span>
          <span>Medi<strong>Link</strong></span>
        </div>

        <div class="brand-copy">
          <h1>La santé connectée, simple et fluide pour tous.</h1>
          <p>
            Une plateforme unifiée pour piloter les rendez-vous, dossiers médicaux GridFS,
            cabinets et facturations à travers l’architecture microservices MediLink.
          </p>
        </div>

        <div class="brand-features">
          <div class="feat"><app-icon name="check-circle" [size]="18" /> Rendez-vous en cabinet, téléconsultation et à domicile</div>
          <div class="feat"><app-icon name="check-circle" [size]="18" /> Dossier médical centralisé et sécurisé (PDF, PNG, JPEG, WEBP)</div>
          <div class="feat"><app-icon name="check-circle" [size]="18" /> Tableaux de bord adaptés à chaque rôle médical</div>
        </div>
      </section>

      <section class="auth-form-panel">
        <div class="auth-card fade-in">
          <div class="auth-head">
            <h2>Connexion</h2>
            <p>Accédez à votre espace MediLink via l’API Gateway sécurisée.</p>
          </div>

          @if (errorMsg()) {
            <div class="alert alert-danger mb-3">
              <app-icon name="alert" [size]="18" />
              <span>{{ errorMsg() }}</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
            <div class="form-field mb-3">
              <label class="form-label" for="login-email">Adresse email <span class="req">*</span></label>
              <input
                id="login-email"
                type="email"
                class="form-control"
                [class.is-invalid]="invalid('email')"
                formControlName="email"
                placeholder="nom@exemple.com"
                autocomplete="email"
              />
              @if (invalid('email')) {
                <span class="form-error">Veuillez saisir une adresse email valide.</span>
              }
            </div>

            <div class="form-field mb-3">
              <label class="form-label" for="login-password">Mot de passe <span class="req">*</span></label>
              <div class="password-wrap">
                <input
                  id="login-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="form-control"
                  [class.is-invalid]="invalid('password')"
                  formControlName="password"
                  placeholder="Votre mot de passe"
                  autocomplete="current-password"
                />
                <button
                  type="button"
                  class="pw-toggle"
                  (click)="showPassword.set(!showPassword())"
                  [attr.aria-label]="showPassword() ? 'Masquer' : 'Afficher'"
                >
                  <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="17" />
                </button>
              </div>
              @if (invalid('password')) {
                <span class="form-error">Le mot de passe est obligatoire (minimum 4 caractères).</span>
              }
            </div>

            <div class="auth-options mb-4">
              <label class="checkbox-label">
                <input type="checkbox" formControlName="rememberMe" />
                <span>Se souvenir de moi</span>
              </label>
              <a routerLink="/auth/mot-de-passe-oublie" class="text-sm fw-600">Mot de passe oublié ?</a>
            </div>

            <button type="submit" class="btn btn-primary btn-lg w-full" [disabled]="submitting()">
              @if (submitting()) { <span class="spinner spinner-sm"></span> }
              Se connecter
            </button>
          </form>

          <button type="button" class="btn btn-secondary btn-lg w-full mt-2" (click)="loginKeycloak()">
            Connexion sécurisée Keycloak (SSO)
          </button>

          <p class="auth-switch">
            Pas encore de compte ?
            <a routerLink="/auth/register" class="fw-600">Créer un compte</a>
          </p>

          <div class="demo-box">
            <div class="demo-box-head">
              <span class="demo-pill">Aperçu UI</span>
              <span class="text-xs text-muted">Explorer sans backend (données fictives)</span>
            </div>
            <div class="demo-btns">
              <button type="button" class="btn btn-secondary btn-sm" (click)="openDemo('PATIENT')">Patient</button>
              <button type="button" class="btn btn-secondary btn-sm" (click)="openDemo('MEDECIN')">Praticien</button>
              <button type="button" class="btn btn-secondary btn-sm" (click)="openDemo('ADMIN')">Administrateur</button>
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: `
    .auth-page { min-height: 100vh; display: grid; grid-template-columns: 1.05fr 1fr; background: var(--ml-bg); }
    .auth-brand-panel {
      background:
        radial-gradient(circle at 18% 20%, rgba(18, 184, 176, 0.28), transparent 46%),
        radial-gradient(circle at 85% 82%, rgba(119, 103, 232, 0.28), transparent 44%),
        var(--ml-navy);
      color: #fff; padding: 48px 52px;
      display: flex; flex-direction: column; justify-content: space-between; gap: 36px;
    }
    .brand-logo { display: flex; align-items: center; gap: 12px; font-family: var(--ml-font-display); font-size: 1.45rem; font-weight: 800; }
    .brand-logo strong { color: var(--ml-turquoise); }
    .mark {
      width: 42px; height: 42px; border-radius: 12px;
      background: linear-gradient(135deg, var(--ml-turquoise), #0d9992);
      display: inline-flex; align-items: center; justify-content: center;
      box-shadow: 0 8px 22px rgba(18, 184, 176, 0.35);
    }
    .brand-copy h1 { color: #fff; font-size: 2.15rem; line-height: 1.2; max-width: 460px; margin-bottom: 16px; }
    .brand-copy p { color: #c7d5ec; font-size: 1rem; max-width: 460px; }
    .brand-features { display: flex; flex-direction: column; gap: 12px; }
    .feat { display: flex; align-items: center; gap: 10px; font-size: 0.9rem; color: #dbe7fa; }
    .feat app-icon { color: #5eead4; }
    .auth-form-panel { display: flex; align-items: center; justify-content: center; padding: 36px 24px; }
    .auth-card {
      width: 100%; max-width: 440px; background: var(--ml-surface);
      border: 1px solid var(--ml-border); border-radius: var(--ml-radius-lg);
      padding: 34px 32px; box-shadow: var(--ml-shadow-sm);
    }
    .auth-head { margin-bottom: 22px; }
    .auth-head h2 { font-size: 1.55rem; margin-bottom: 6px; }
    .auth-head p { font-size: 0.88rem; }
    .password-wrap { position: relative; }
    .password-wrap .form-control { padding-right: 42px; }
    .pw-toggle {
      position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
      border: none; background: transparent; color: var(--ml-text-muted);
      cursor: pointer; padding: 6px; display: flex; border-radius: 6px;
    }
    .pw-toggle:hover { color: var(--ml-navy); background: var(--ml-bg); }
    .auth-options { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .checkbox-label { display: inline-flex; align-items: center; gap: 8px; font-size: 0.84rem; color: var(--ml-text-secondary); cursor: pointer; }
    .w-full { width: 100%; }
    .auth-switch { text-align: center; margin-top: 18px; font-size: 0.87rem; }
    .demo-box {
      margin-top: 22px; padding-top: 16px; border-top: 1px dashed var(--ml-border-strong);
      display: flex; flex-direction: column; gap: 10px;
    }
    .demo-box-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .demo-btns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    @media (max-width: 920px) {
      .auth-page { grid-template-columns: 1fr; }
      .auth-brand-panel { padding: 32px 24px; }
      .brand-copy h1 { font-size: 1.6rem; }
    }
  `,
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);

  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly errorMsg = signal('');

  readonly form = this.fb.nonNullable.group({
    email: [this.getSavedEmail(), [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(4)]],
    rememberMe: [!!this.getSavedEmail()],
  });

  constructor() {
    this.handleKeycloakReturn();
  }

  private async handleKeycloakReturn(): Promise<void> {
    try {
      const redirect = await this.auth.completeKeycloakCallback();
      if (redirect) {
        this.notifications.success('Connexion Keycloak réussie.');
        this.notifications.refreshInbox();
        const target = this.auth.activeRole() === 'MEDECIN' ? '/praticien/dashboard' : redirect;
        this.router.navigateByUrl(target);
      }
    } catch {
      this.errorMsg.set("Échec de l'échange de jeton Keycloak. Vérifiez que le serveur Keycloak (port 8086) est actif.");
    }
  }

  loginKeycloak(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
    this.auth.loginWithKeycloak(returnUrl);
  }

  invalid(field: 'email' | 'password'): boolean {
    const ctrl = this.form.controls[field];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  onSubmit(): void {
    this.errorMsg.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password, rememberMe } = this.form.getRawValue();
    this.submitting.set(true);

    try {
      if (rememberMe) {
        localStorage.setItem(STORAGE_KEYS.rememberEmail, email);
      } else {
        localStorage.removeItem(STORAGE_KEYS.rememberEmail);
      }
    } catch {
      // ignore storage errors
    }

    this.auth.login({ email, mot_de_passe: password }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.notifications.success('Connexion réussie. Bienvenue sur MediLink !');
        this.notifications.refreshInbox();
        const defaultHome = this.auth.activeRole() === 'MEDECIN' ? '/praticien/dashboard' : '/dashboard';
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || defaultHome;
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.submitting.set(false);
        if (err.status === 0) {
          this.errorMsg.set(
            "Le serveur d'authentification est inaccessible (http://localhost:8080/api/auth/login). Démarrez le backend ou utilisez le mode aperçu ci-dessous."
          );
        } else if (err.status === 401) {
          this.errorMsg.set('Email ou mot de passe incorrect.');
        } else {
          this.errorMsg.set(
            err.error?.detail || err.error?.message || "Impossible de finaliser la connexion pour le moment."
          );
        }
      },
    });
  }

  openDemo(role: UserRole): void {
    this.auth.enterDemoMode(role);
    this.notifications.loadDemoInbox();
    this.notifications.info(
      `Vous êtes en mode aperçu (${this.auth.activeRoleLabel()}) avec des données fictives.`,
      'Mode aperçu activé'
    );
    this.router.navigate([role === 'MEDECIN' ? '/praticien/dashboard' : '/dashboard']);
  }

  private getSavedEmail(): string {
    try {
      return localStorage.getItem(STORAGE_KEYS.rememberEmail) ?? '';
    } catch {
      return '';
    }
  }
}
