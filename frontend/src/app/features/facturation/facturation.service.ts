import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { Facture, Paiement } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class FacturationService {
  private readonly api = inject(ApiService);

  ping(): Observable<string> {
    return this.api.getText(API_ENDPOINTS.facturation.ping);
  }

  /** Endpoints métier préparés (en attente d'implémentation sur facturation-service :8083) */
  listFactures(): Observable<Facture[]> {
    return this.api.get<Facture[]>(API_ENDPOINTS.facturation.factures);
  }

  listPaiements(): Observable<Paiement[]> {
    return this.api.get<Paiement[]>(API_ENDPOINTS.facturation.paiements);
  }
}
