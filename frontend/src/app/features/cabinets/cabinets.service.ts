import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { Cabinet } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class CabinetService {
  private readonly api = inject(ApiService);

  ping(): Observable<string> {
    return this.api.getText(API_ENDPOINTS.cabinet.ping);
  }

  list(q?: string, ville?: string): Observable<Cabinet[]> {
    return this.api.get<Cabinet[]>(API_ENDPOINTS.cabinet.cabinets, { q, ville });
  }

  getById(id: string): Observable<Cabinet> {
    return this.api.get<Cabinet>(`${API_ENDPOINTS.cabinet.cabinets}/${id}`);
  }

  getMyCabinet(): Observable<Cabinet | null> {
    return this.api.get<Cabinet | null>(API_ENDPOINTS.cabinet.monCabinet);
  }

  saveMyCabinet(payload: Partial<Cabinet>): Observable<Cabinet> {
    return this.api.put<Cabinet>(API_ENDPOINTS.cabinet.monCabinet, payload);
  }

  create(payload: Partial<Cabinet>): Observable<Cabinet> {
    return this.api.post<Cabinet>(API_ENDPOINTS.cabinet.cabinets, payload);
  }

  update(id: string, payload: Partial<Cabinet>): Observable<Cabinet> {
    return this.api.put<Cabinet>(`${API_ENDPOINTS.cabinet.cabinets}/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.cabinet.cabinets}/${id}`);
  }
}
