import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import {
  Consultation,
  DisponibiliteMeResponse,
  DisponibilitePraticien,
  IndisponibilitePraticien,
  PatientRdvSummary,
  RendezVous,
  SlotsDayResponse,
} from '../../shared/models';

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

  accepter(id: string): Observable<RendezVous> {
    return this.api.patch<RendezVous>(`${API_ENDPOINTS.rendezvous.base}/${id}/accepter`, {});
  }

  refuser(id: string): Observable<RendezVous> {
    return this.api.patch<RendezVous>(`${API_ENDPOINTS.rendezvous.base}/${id}/refuser`, {});
  }

  terminer(id: string): Observable<RendezVous> {
    return this.api.patch<RendezVous>(`${API_ENDPOINTS.rendezvous.base}/${id}/terminer`, {});
  }

  annuler(id: string): Observable<RendezVous> {
    return this.api.patch<RendezVous>(API_ENDPOINTS.rendezvous.annuler(id), {});
  }

  cancel(id: string): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.rendezvous.base}/${id}`);
  }

  mesPatients(): Observable<PatientRdvSummary[]> {
    return this.api.get<PatientRdvSummary[]>(API_ENDPOINTS.rendezvous.mesPatients);
  }

  checkDossierAutorisation(patientId: number): Observable<{ authorized: boolean }> {
    return this.api.get<{ authorized: boolean }>(API_ENDPOINTS.rendezvous.autorisation, { patientId });
  }

  // ---- Disponibilités praticien ----
  getMyDisponibilites(): Observable<DisponibiliteMeResponse> {
    return this.api.get<DisponibiliteMeResponse>(API_ENDPOINTS.disponibilites.me);
  }

  saveMyDisponibilites(regles: DisponibilitePraticien[]): Observable<DisponibilitePraticien[]> {
    return this.api.put<DisponibilitePraticien[]>(API_ENDPOINTS.disponibilites.me, { regles });
  }

  addIndisponibilite(payload: Omit<IndisponibilitePraticien, 'id' | 'praticienId'>): Observable<IndisponibilitePraticien> {
    return this.api.post<IndisponibilitePraticien>(API_ENDPOINTS.disponibilites.indisponibilites, payload);
  }

  deleteIndisponibilite(id: string): Observable<void> {
    return this.api.delete<void>(`${API_ENDPOINTS.disponibilites.indisponibilites}/${id}`);
  }

  getPraticienDisponibilites(praticienId: number): Observable<DisponibiliteMeResponse> {
    return this.api.get<DisponibiliteMeResponse>(API_ENDPOINTS.disponibilites.praticien(praticienId));
  }

  getAvailableSlots(praticienId: number, date: string): Observable<SlotsDayResponse> {
    return this.api.get<SlotsDayResponse>(API_ENDPOINTS.disponibilites.slots(praticienId), { date });
  }

  // ---- Consultations médicales ----
  listConsultations(patientId?: number): Observable<Consultation[]> {
    return this.api.get<Consultation[]>(API_ENDPOINTS.consultations.base, { patientId });
  }

  getConsultation(id: string): Observable<Consultation> {
    return this.api.get<Consultation>(API_ENDPOINTS.consultations.byId(id));
  }

  createConsultation(payload: Partial<Consultation>): Observable<Consultation> {
    return this.api.post<Consultation>(API_ENDPOINTS.consultations.base, payload);
  }

  updateConsultation(id: string, payload: Partial<Consultation>): Observable<Consultation> {
    return this.api.put<Consultation>(API_ENDPOINTS.consultations.byId(id), payload);
  }

  deleteConsultation(id: string): Observable<void> {
    return this.api.delete<void>(API_ENDPOINTS.consultations.byId(id));
  }
}
