import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { RendezVous } from '../../shared/models';

export interface CreneauOccupe {
  id: string;
  heure: string;
  dureeMinutes: number;
  statut: string;
}

@Injectable({ providedIn: 'root' })
export class RendezvousService {
  private readonly api = inject(ApiService);

  ping(): Observable<string> {
    return this.api.getText(API_ENDPOINTS.rendezvous.ping);
  }

  list(params?: {
    patientId?: number;
    praticienId?: number;
    date?: string;
    statut?: string;
  }): Observable<RendezVous[]> {
    return this.api.get<RendezVous[]>(API_ENDPOINTS.rendezvous.base, params);
  }

  creneauxOccupes(praticienId: number, date: string): Observable<CreneauOccupe[]> {
    return this.api.get<CreneauOccupe[]>(API_ENDPOINTS.rendezvous.creneauxOccupes, {
      praticienId,
      date,
    });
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
