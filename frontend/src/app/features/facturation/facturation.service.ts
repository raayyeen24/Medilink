import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { Facture, Paiement, TarifPraticien } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class FacturationService {
  private readonly api = inject(ApiService);

  ping(): Observable<string> {
    return this.api.getText(API_ENDPOINTS.facturation.ping);
  }

  listFactures(patientId?: number, statut?: string): Observable<Facture[]> {
    return this.api.get<Facture[]>(API_ENDPOINTS.facturation.factures, { patientId, statut });
  }

  getFacture(id: string): Observable<Facture> {
    return this.api.get<Facture>(`${API_ENDPOINTS.facturation.factures}/${id}`);
  }

  createFacture(payload: Partial<Facture>): Observable<Facture> {
    return this.api.post<Facture>(API_ENDPOINTS.facturation.factures, payload);
  }

  updateFacture(id: string, payload: Partial<Facture>): Observable<Facture> {
    return this.api.put<Facture>(`${API_ENDPOINTS.facturation.factures}/${id}`, payload);
  }

  annulerFacture(id: string): Observable<Facture> {
    return this.api.patch<Facture>(`${API_ENDPOINTS.facturation.factures}/${id}/annuler`, {});
  }

  deleteFacture(id: string): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.facturation.factures}/${id}`);
  }

  listPaiements(factureId?: string): Observable<Paiement[]> {
    return this.api.get<Paiement[]>(API_ENDPOINTS.facturation.paiements, { factureId });
  }

  createPaiement(payload: Partial<Paiement>): Observable<Paiement> {
    return this.api.post<Paiement>(API_ENDPOINTS.facturation.paiements, payload);
  }

  // ---- Tarifs praticien ----
  listTarifs(): Observable<TarifPraticien[]> {
    return this.api.get<TarifPraticien[]>(API_ENDPOINTS.facturation.tarifs);
  }

  listTarifsByPraticien(praticienId: number): Observable<TarifPraticien[]> {
    return this.api.get<TarifPraticien[]>(API_ENDPOINTS.facturation.tarifsByPraticien(praticienId));
  }

  createTarif(payload: Partial<TarifPraticien>): Observable<TarifPraticien> {
    return this.api.post<TarifPraticien>(API_ENDPOINTS.facturation.tarifs, payload);
  }

  updateTarif(id: string, payload: Partial<TarifPraticien>): Observable<TarifPraticien> {
    return this.api.put<TarifPraticien>(`${API_ENDPOINTS.facturation.tarifs}/${id}`, payload);
  }

  deleteTarif(id: string): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.facturation.tarifs}/${id}`);
  }
}
