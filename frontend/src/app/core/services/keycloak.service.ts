import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { STORAGE_KEYS } from '../constants';

interface KeycloakTokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in: number;
  token_type: string;
}

const PKCE_VERIFIER_KEY = 'medilink_kc_verifier';
const PKCE_STATE_KEY = 'medilink_kc_state';
const KC_REFRESH_KEY = 'medilink_kc_refresh';
const KC_ID_TOKEN_KEY = 'medilink_kc_id_token';

@Injectable({ providedIn: 'root' })
export class KeycloakService {
  private readonly baseUrl = `${environment.keycloak.url}/realms/${environment.keycloak.realm}/protocol/openid-connect`;
  private readonly clientId = environment.keycloak.clientId;

  async login(redirectPath = '/dashboard'): Promise<void> {
    const verifier = this.randomString(64);
    const state = this.randomString(24);
    const challenge = await this.sha256Base64Url(verifier);

    sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
    sessionStorage.setItem(PKCE_STATE_KEY, JSON.stringify({ state, redirectPath }));

    const redirectUri = `${window.location.origin}/auth/login`;
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid profile email',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    window.location.assign(`${this.baseUrl}/auth?${params.toString()}`);
  }

  async handleCallbackIfPresent(): Promise<{ token: string; redirectPath: string } | null> {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('error');
    if (authError) {
      const desc = params.get('error_description') || authError;
      sessionStorage.removeItem(PKCE_STATE_KEY);
      sessionStorage.removeItem(PKCE_VERIFIER_KEY);
      window.history.replaceState({}, document.title, window.location.pathname);
      throw new Error(`Erreur Keycloak : ${desc}`);
    }
    const code = params.get('code');
    const state = params.get('state');
    if (!code || !state) return null;

    const rawState = sessionStorage.getItem(PKCE_STATE_KEY);
    const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
    sessionStorage.removeItem(PKCE_STATE_KEY);
    sessionStorage.removeItem(PKCE_VERIFIER_KEY);

    if (!rawState || !verifier) return null;
    const saved = JSON.parse(rawState) as { state: string; redirectPath: string };
    if (saved.state !== state) return null;

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: this.clientId,
      code,
      redirect_uri: `${window.location.origin}/auth/login`,
      code_verifier: verifier,
    });

    const resp = await fetch(`${this.baseUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!resp.ok) {
      throw new Error(`Keycloak token exchange failed (${resp.status})`);
    }
    const tokens = (await resp.json()) as KeycloakTokenResponse;
    this.storeTokens(tokens);

    // Clean query params from URL
    window.history.replaceState({}, document.title, window.location.pathname);
    return { token: tokens.access_token, redirectPath: saved.redirectPath || '/dashboard' };
  }

  async refreshToken(): Promise<string | null> {
    const refresh = localStorage.getItem(KC_REFRESH_KEY);
    if (!refresh) return null;

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: this.clientId,
      refresh_token: refresh,
    });
    const resp = await fetch(`${this.baseUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!resp.ok) {
      this.clearTokens();
      return null;
    }
    const tokens = (await resp.json()) as KeycloakTokenResponse;
    this.storeTokens(tokens);
    return tokens.access_token;
  }

  logout(redirectToKeycloak = true): void {
    const idToken = localStorage.getItem(KC_ID_TOKEN_KEY);
    this.clearTokens();
    if (redirectToKeycloak && idToken) {
      const params = new URLSearchParams({
        post_logout_redirect_uri: `${window.location.origin}/auth/login`,
        id_token_hint: idToken,
      });
      window.location.assign(`${this.baseUrl}/logout?${params.toString()}`);
    }
  }

  hasKeycloakSession(): boolean {
    return !!localStorage.getItem(KC_REFRESH_KEY);
  }

  private storeTokens(tokens: KeycloakTokenResponse): void {
    localStorage.setItem(STORAGE_KEYS.token, tokens.access_token);
    localStorage.removeItem(STORAGE_KEYS.demoRole);
    if (tokens.refresh_token) localStorage.setItem(KC_REFRESH_KEY, tokens.refresh_token);
    if (tokens.id_token) localStorage.setItem(KC_ID_TOKEN_KEY, tokens.id_token);
  }

  private clearTokens(): void {
    localStorage.removeItem(KC_REFRESH_KEY);
    localStorage.removeItem(KC_ID_TOKEN_KEY);
    localStorage.removeItem(STORAGE_KEYS.token);
  }

  private randomString(length: number): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => chars[b % chars.length]).join('');
  }

  private async sha256Base64Url(input: string): Promise<string> {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(digest);
    let binary = '';
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
}
