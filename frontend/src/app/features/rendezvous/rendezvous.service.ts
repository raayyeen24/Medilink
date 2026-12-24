import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { RendezVous } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class RendezvousService {
  private readonly api = inject(ApiService);

  ping(): Observable<string> {
    return this.api.getText(API_ENDPOINTS.rendezvous.ping);
  }

  /** Endpoints métier préparés (en attente d'implémentation sur rendezvous-service :8082) */
  list(): Observable<RendezVous[]> {
    return this.api.get<RendezVous[]>(API_ENDPOINTS.rendezvous.base);
  }

  create(payload: Partial<RendezVous>): Observable<RendezVous> {
    return this.api.post<RendezVous>(API_ENDPOINTS.rendezvous.base, payload);
  }

  update(id: string, payload: Partial<RendezVous>): Observable<RendezVous> {
    return this.api.put<RendezVous>(`${API_ENDPOINTS.rendezvous.base}/${id}`, payload);
  }

  cancel(id: string): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.rendezvous.base}/${id}`);
  }
}
