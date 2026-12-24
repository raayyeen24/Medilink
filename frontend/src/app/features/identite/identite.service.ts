import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { MedecinPublic, User } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class IdentiteService {
  private readonly api = inject(ApiService);

  /** Endpoints réellement présents sur origin/develop (FastAPI) */
  getMe(): Observable<User> {
    return this.api.get<User>(API_ENDPOINTS.auth.me);
  }

  listMedecins(q?: string, specialite?: string): Observable<MedecinPublic[]> {
    return this.api.get<MedecinPublic[]>(API_ENDPOINTS.auth.medecins, { q, specialite });
  }

  userExists(userId: number): Observable<{ exists: boolean }> {
    return this.api.get<{ exists: boolean }>(API_ENDPOINTS.auth.exists(userId));
  }

  /** Endpoint ping présent sur local develop (Spring Boot) */
  ping(): Observable<string> {
    return this.api.getText(API_ENDPOINTS.utilisateurs.ping);
  }

  /**
   * Endpoints CRUD utilisateurs préparés (en attente d'implémentation côté Backend).
   * Toute communication passe exclusivement par l'API Gateway.
   */
  listUsers(): Observable<User[]> {
    return this.api.get<User[]>(API_ENDPOINTS.utilisateurs.base);
  }

  createUser(payload: Partial<User>): Observable<User> {
    return this.api.post<User>(API_ENDPOINTS.utilisateurs.base, payload);
  }

  updateUser(id: number, payload: Partial<User>): Observable<User> {
    return this.api.put<User>(`${API_ENDPOINTS.utilisateurs.base}/${id}`, payload);
  }

  deleteUser(id: number): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.utilisateurs.base}/${id}`);
  }
}
