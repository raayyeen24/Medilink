import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import {
  LoginPayload,
  RegisterPayload,
  TokenResponse,
  User,
  UserRole,
} from '../../shared/models';
import { API_ENDPOINTS, ROLE_LABELS, STORAGE_KEYS } from '../constants';
import { ApiService } from './api.service';
import { KeycloakService } from './keycloak.service';

const DEMO_USERS: Record<UserRole, User> = {
  PATIENT: {
    id: 101,
    nom: 'Ben Ali',
    prenom: 'Amira',
    email: 'amira.benali@medilink.demo',
    telephone: '+216 22 410 890',
    roles: ['PATIENT'],
    statut: 'ACTIF',
    dateCreation: '2026-01-12',
  },
  MEDECIN: {
    id: 201,
    nom: 'Trabelsi',
    prenom: 'Dr. Karim',
    email: 'k.trabelsi@medilink.demo',
    telephone: '+216 71 845 320',
    roles: ['MEDECIN'],
    specialite: 'Cardiologie',
    cabinetNom: 'Clinique Les Jasmins',
    statut: 'ACTIF',
    dateCreation: '2025-09-03',
  },
  ADMIN: {
    id: 1,
    nom: 'Mansouri',
    prenom: 'Salma',
    email: 'admin@medilink.demo',
    telephone: '+216 71 900 100',
    roles: ['ADMIN'],
    statut: 'ACTIF',
    dateCreation: '2025-06-01',
  },
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly keycloak = inject(KeycloakService);

  private readonly _currentUser = signal<User | null>(null);
  private readonly _isDemoMode = signal<boolean>(false);
  private readonly _initialized = signal<boolean>(false);

  readonly currentUser = this._currentUser.asReadonly();
  readonly isDemoMode = this._isDemoMode.asReadonly();
  readonly initialized = this._initialized.asReadonly();

  readonly isAuthenticated = computed(() => this._currentUser() !== null);

  readonly activeRole = computed<UserRole>(() => {
    const roles = this._currentUser()?.roles ?? [];
    if (roles.includes('ADMIN')) return 'ADMIN';
    if (roles.includes('MEDECIN')) return 'MEDECIN';
    return 'PATIENT';
  });

  readonly activeRoleLabel = computed(() => ROLE_LABELS[this.activeRole()]);

  readonly displayName = computed(() => {
    const u = this._currentUser();
    if (!u) return 'Invité';
    return u.prenom ? `${u.prenom} ${u.nom}` : u.nom;
  });

  readonly initials = computed(() => {
    const name = this.displayName().replace('Dr. ', '').trim();
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || 'ML';
  });

  constructor() {
    this.restoreSession();
  }

  private restoreSession(): void {
    const demoRole = this.readStorage(STORAGE_KEYS.demoRole) as UserRole | null;
    const token = this.readStorage(STORAGE_KEYS.token);

    if (demoRole && DEMO_USERS[demoRole] && !token) {
      this._currentUser.set(DEMO_USERS[demoRole]);
      this._isDemoMode.set(true);
      this._initialized.set(true);
      return;
    }

    if (token) {
      const payload = this.decodeJwt(token);
      if (payload && (!payload['exp'] || (payload['exp'] as number) * 1000 > Date.now())) {
        const roles = this.extractRoles(payload);
        const numericId = Number(payload['sub']);
        this._currentUser.set({
          id: Number.isFinite(numericId) ? numericId : 0,
          nom: String(payload['family_name'] || payload['email'] || payload['preferred_username'] || 'Utilisateur').split('@')[0],
          prenom: payload['given_name'] ? String(payload['given_name']) : undefined,
          email: String(payload['email'] || payload['preferred_username'] || ''),
          roles,
        });
        this._isDemoMode.set(false);
        this.fetchProfile().subscribe({ error: () => {} });
      } else {
        this.removeStorage(STORAGE_KEYS.token);
      }
    }
    this._initialized.set(true);
  }

  /** Appel réel vers l'API Gateway (/api/auth/login) puis chargement du profil complet (/api/users/me) */
  login(payload: LoginPayload): Observable<TokenResponse> {
    return this.api.post<TokenResponse>(API_ENDPOINTS.auth.login, payload).pipe(
      switchMap((res) => {
        this.removeStorage(STORAGE_KEYS.demoRole);
        this.writeStorage(STORAGE_KEYS.token, res.access_token);
        this._isDemoMode.set(false);
        const decoded = this.decodeJwt(res.access_token);
        const roles = decoded ? this.extractRoles(decoded) : [];
        this._currentUser.set({
          id: Number(decoded?.['sub'] ?? 0),
          nom: payload.email.split('@')[0],
          email: payload.email,
          roles,
        });
        return this.fetchProfile().pipe(
          map(() => res),
          catchError(() => of(res))
        );
      }),
      catchError((err) => throwError(() => err))
    );
  }

  /** Appel réel vers l'API Gateway (/api/auth/register) */
  register(payload: RegisterPayload): Observable<User> {
    return this.api.post<User>(API_ENDPOINTS.auth.register, payload);
  }

  /** Appel réel vers l'API Gateway (/api/users/me) */
  fetchProfile(): Observable<User> {
    return this.api.get<User>(API_ENDPOINTS.auth.me).pipe(
      tap((user) => {
        this._currentUser.set(user);
        this._isDemoMode.set(false);
      })
    );
  }

  setCurrentUser(user: User): void {
    this._currentUser.set(user);
  }

  /**
   * Mode aperçu UI explicitement séparé de l'authentification réelle.
   * Aucun faux jeton JWT n'est stocké dans localStorage['token'].
   */
  enterDemoMode(role: UserRole): void {
    this.removeStorage(STORAGE_KEYS.token);
    this.writeStorage(STORAGE_KEYS.demoRole, role);
    this._currentUser.set({ ...DEMO_USERS[role] });
    this._isDemoMode.set(true);
  }

  switchDemoRole(role: UserRole): void {
    if (!this._isDemoMode()) return;
    this.enterDemoMode(role);
  }

  /** Démarre l'authentification centralisée Keycloak (OAuth2 Authorization Code + PKCE) */
  loginWithKeycloak(redirectPath = '/dashboard'): Promise<void> {
    return this.keycloak.login(redirectPath);
  }

  /** Traite le callback OAuth2 Keycloak (?code=...&state=...) */
  async completeKeycloakCallback(): Promise<string | null> {
    const result = await this.keycloak.handleCallbackIfPresent();
    if (!result) return null;
    const decoded = this.decodeJwt(result.token);
    if (decoded) {
      const numericId = Number(decoded['sub']);
      this._currentUser.set({
        id: Number.isFinite(numericId) ? numericId : 0,
        nom: String(decoded['family_name'] || decoded['email'] || decoded['preferred_username'] || 'Utilisateur').split('@')[0],
        prenom: decoded['given_name'] ? String(decoded['given_name']) : undefined,
        email: String(decoded['email'] || decoded['preferred_username'] || ''),
        roles: this.extractRoles(decoded),
      });
    }
    this._isDemoMode.set(false);
    await new Promise<void>((resolve) => {
      this.fetchProfile().subscribe({ next: () => resolve(), error: () => resolve() });
    });
    return result.redirectPath;
  }

  logout(): void {
    const hadKeycloak = this.keycloak.hasKeycloakSession();
    this.removeStorage(STORAGE_KEYS.token);
    this.removeStorage(STORAGE_KEYS.demoRole);
    this._currentUser.set(null);
    this._isDemoMode.set(false);
    if (hadKeycloak) {
      this.keycloak.logout(true);
    }
  }

  private extractRoles(payload: Record<string, unknown>): UserRole[] {
    const realmAccess = payload['realm_access'] as { roles?: string[] } | undefined;
    const raw = Array.isArray(realmAccess?.roles)
      ? realmAccess.roles
      : Array.isArray(payload['roles'])
        ? (payload['roles'] as string[])
        : [];
    const allowed: UserRole[] = ['PATIENT', 'MEDECIN', 'ADMIN'];
    const matched = raw
      .map((r) => String(r).toUpperCase() as UserRole)
      .filter((r) => allowed.includes(r));
    return matched.length ? Array.from(new Set(matched)) : [];
  }

  hasRole(allowedRoles: UserRole[]): boolean {
    if (!allowedRoles.length) return true;
    const userRoles = this._currentUser()?.roles ?? [];
    return allowedRoles.some((r) => userRoles.includes(r));
  }

  getToken(): string | null {
    return this.readStorage(STORAGE_KEYS.token);
  }

  private decodeJwt(token: string): Record<string, unknown> | null {
    try {
      const part = token.split('.')[1];
      if (!part) return null;
      const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(json) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage errors in restricted environments
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}
