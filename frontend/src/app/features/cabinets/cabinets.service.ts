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

  /** Endpoints métier préparés (en attente d'implémentation sur cabinet-service :8084) */
  list(): Observable<Cabinet[]> {
    return this.api.get<Cabinet[]>(API_ENDPOINTS.cabinet.cabinets);
  }
}
