import { Injectable, inject } from '@angular/core';
import { HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import {
  AnalyseHistorique,
  AnalyseMedicale,
  DocumentMedical,
  FichierMedical,
  OcrAnalyseResponse,
  QrMedicalStatus,
  QrScanAudit,
  QrVerificationResponse,
  TimelinePage,
} from '../../shared/models';

/**
 * Service connecté aux endpoints RÉELS de `dossier-service` (:8085)
 * via l'API Gateway (:8080).
 * Aucune route inventée : respect strict de DocumentController et FichierController.
 */
@Injectable({ providedIn: 'root' })
export class DossierService {
  private readonly api = inject(ApiService);

  // ---- Documents médicaux (/api/documents) ----
  getDocuments(patientId?: number, silent = false): Observable<DocumentMedical[]> {
    return this.api.get<DocumentMedical[]>(
      API_ENDPOINTS.dossier.documents,
      patientId ? { patientId } : undefined,
      silent
    );
  }

  getDocumentsByPatient(patientId: number, silent = false): Observable<DocumentMedical[]> {
    return this.api.get<DocumentMedical[]>(API_ENDPOINTS.dossier.documentsByPatient(patientId), undefined, silent);
  }

  getDocument(id: string): Observable<DocumentMedical> {
    return this.api.get<DocumentMedical>(API_ENDPOINTS.dossier.documentById(id));
  }

  createDocument(doc: DocumentMedical): Observable<DocumentMedical> {
    return this.api.post<DocumentMedical>(API_ENDPOINTS.dossier.documents, doc);
  }

  updateDocument(id: string, doc: DocumentMedical): Observable<DocumentMedical> {
    return this.api.put<DocumentMedical>(API_ENDPOINTS.dossier.documentById(id), doc);
  }

  deleteDocument(id: string): Observable<void> {
    return this.api.delete<void>(API_ENDPOINTS.dossier.documentById(id));
  }

  // ---- Fichiers GridFS (/api/fichiers) ----
  listFichiers(patientId?: number, silent = false): Observable<FichierMedical[]> {
    return this.api.get<FichierMedical[]>(
      API_ENDPOINTS.dossier.fichiers,
      patientId ? { patientId } : undefined,
      silent
    );
  }

  getFichierMetadata(id: string): Observable<FichierMedical> {
    return this.api.get<FichierMedical>(API_ENDPOINTS.dossier.fichierById(id));
  }

  uploadFichier(
    file: File,
    patientId: number,
    documentId?: string,
    description?: string
  ): Observable<HttpEvent<FichierMedical>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('patientId', String(patientId));
    if (documentId?.trim()) {
      formData.append('documentId', documentId.trim());
    }
    if (description?.trim()) {
      formData.append('description', description.trim());
    }
    return this.api.postFormData<FichierMedical>(API_ENDPOINTS.dossier.fichierUpload, formData);
  }

  downloadFichier(id: string): Observable<Blob> {
    return this.api.getBlob(API_ENDPOINTS.dossier.fichierDownload(id));
  }

  previewFichier(id: string): Observable<Blob> {
    return this.api.getBlob(API_ENDPOINTS.dossier.fichierPreview(id));
  }

  deleteFichier(id: string): Observable<void> {
    return this.api.delete<void>(API_ENDPOINTS.dossier.fichierById(id));
  }

  // ---- Timeline médicale (/api/timeline) ----
  getTimeline(
    patientId: number,
    params?: { type?: string; from?: string; to?: string; q?: string; page?: number; size?: number }
  ): Observable<TimelinePage> {
    return this.api.get<TimelinePage>(API_ENDPOINTS.dossier.timelineByPatient(patientId), params);
  }

  // ---- Analyses médicales (/api/analyses) ----
  listAnalyses(
    patientId: number,
    params?: { categorie?: string; from?: string; to?: string; q?: string }
  ): Observable<AnalyseMedicale[]> {
    return this.api.get<AnalyseMedicale[]>(API_ENDPOINTS.dossier.analysesByPatient(patientId), params);
  }

  getAnalyseHistorique(patientId: number, nom: string): Observable<AnalyseHistorique> {
    return this.api.get<AnalyseHistorique>(API_ENDPOINTS.dossier.analysesHistorique(patientId), { nom });
  }

  createAnalyse(payload: AnalyseMedicale): Observable<AnalyseMedicale> {
    return this.api.post<AnalyseMedicale>(API_ENDPOINTS.dossier.analyses, payload);
  }

  updateAnalyse(id: string, payload: AnalyseMedicale): Observable<AnalyseMedicale> {
    return this.api.put<AnalyseMedicale>(API_ENDPOINTS.dossier.analyseById(id), payload);
  }

  validerAnalyse(id: string, approuve: boolean): Observable<AnalyseMedicale> {
    return this.api.patch<AnalyseMedicale>(API_ENDPOINTS.dossier.analyseValider(id), { approuve });
  }

  deleteAnalyse(id: string): Observable<void> {
    return this.api.delete<void>(API_ENDPOINTS.dossier.analyseById(id));
  }

  // ---- OCR Intelligent (/api/ocr) ----
  analyserOcr(file: File, patientId: number, description?: string): Observable<HttpEvent<OcrAnalyseResponse>> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('patientId', String(patientId));
    if (description?.trim()) fd.append('description', description.trim());
    return this.api.postFormData<OcrAnalyseResponse>(API_ENDPOINTS.dossier.ocrAnalyser, fd);
  }

  validerOcr(payload: {
    patientId: number;
    fichierId?: string;
    categorie: string;
    titre: string;
    date?: string;
    laboratoire?: string;
    nomAnalyse?: string;
    valeurNumerique?: number | null;
    unite?: string;
    valeurMinRef?: number | null;
    valeurMaxRef?: number | null;
    texteExtrait?: string;
    creerAnalyse: boolean;
  }): Observable<Record<string, unknown>> {
    return this.api.post<Record<string, unknown>>(API_ENDPOINTS.dossier.ocrValider, payload);
  }

  // ---- QR Code Médical (/api/qr-medical) ----
  getQrMe(): Observable<QrMedicalStatus> {
    return this.api.get<QrMedicalStatus>(API_ENDPOINTS.dossier.qrMe);
  }

  genererQr(): Observable<QrMedicalStatus> {
    return this.api.post<QrMedicalStatus>(API_ENDPOINTS.dossier.qrGenerer, {});
  }

  revoquerQr(): Observable<QrMedicalStatus> {
    return this.api.patch<QrMedicalStatus>(API_ENDPOINTS.dossier.qrRevoquer, {});
  }

  updateQrProfil(payload: Partial<QrMedicalStatus>): Observable<QrMedicalStatus> {
    return this.api.put<QrMedicalStatus>(API_ENDPOINTS.dossier.qrProfilPartage, payload);
  }

  getQrAudit(): Observable<QrScanAudit[]> {
    return this.api.get<QrScanAudit[]>(API_ENDPOINTS.dossier.qrAudit);
  }

  getQrAdminAudit(): Observable<QrScanAudit[]> {
    return this.api.get<QrScanAudit[]>(API_ENDPOINTS.dossier.qrAdminAudit);
  }

  verifierQr(token: string, urgence = false, motif?: string): Observable<QrVerificationResponse> {
    return this.api.post<QrVerificationResponse>(API_ENDPOINTS.dossier.qrVerifier, { token, urgence, motif });
  }
}
