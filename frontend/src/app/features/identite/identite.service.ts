import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { MedecinPublic, PatientSummary, ProfileUpdatePayload, User } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class IdentiteService {
  private readonly api = inject(ApiService);

  getMe(): Observable<User> {
    return this.api.get<User>(API_ENDPOINTS.auth.me);
  }

  updateMe(payload: ProfileUpdatePayload): Observable<User> {
    return this.api.put<User>(API_ENDPOINTS.auth.me, payload);
  }

  listMedecins(q?: string, specialite?: string): Observable<MedecinPublic[]> {
    return this.api.get<MedecinPublic[]>(API_ENDPOINTS.auth.medecins, { q, specialite });
  }

  getMedecin(id: number): Observable<MedecinPublic> {
    return this.api.get<MedecinPublic>(API_ENDPOINTS.auth.medecinById(id));
  }

  listAuthorizedPatients(): Observable<PatientSummary[]> {
    return this.api.get<PatientSummary[]>(API_ENDPOINTS.auth.authorizedPatients);
  }

  userExists(userId: number): Observable<{ exists: boolean }> {
    return this.api.get<{ exists: boolean }>(API_ENDPOINTS.auth.exists(userId));
  }

  ping(): Observable<string> {
    return this.api.getText(API_ENDPOINTS.utilisateurs.ping);
  }

  listUsers(): Observable<User[]> {
    return this.api.get<User[]>(API_ENDPOINTS.auth.users);
  }

  createUser(payload: Partial<User>): Observable<User> {
    return this.api.post<User>(API_ENDPOINTS.auth.register, payload);
  }

  updateUser(id: number, payload: Partial<User>): Observable<User> {
    return this.api.put<User>(`${API_ENDPOINTS.auth.users}/${id}`, payload);
  }

  deleteUser(id: number): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.auth.users}/${id}`);
  }
}
