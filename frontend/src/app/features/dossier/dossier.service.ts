import { Injectable, inject } from '@angular/core';
import { HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../../core/constants';
import { ApiService } from '../../core/services/api.service';
import { DocumentMedical, FichierMedical } from '../../shared/models';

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
}
