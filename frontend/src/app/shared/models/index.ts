export type UserRole = 'PATIENT' | 'MEDECIN' | 'ADMIN';

export interface User {
  id: number;
  nom: string;
  prenom?: string;
  email: string;
  telephone?: string | null;
  roles: UserRole[];
  statut?: 'ACTIF' | 'INACTIF' | 'SUSPENDU';
  specialite?: string;
  cabinetNom?: string;
  dateCreation?: string;
}

export interface LoginPayload {
  email: string;
  mot_de_passe: string;
}

export interface RegisterPayload {
  nom: string;
  prenom?: string;
  email: string;
  mot_de_passe: string;
  telephone?: string | null;
  specialite?: string | null;
  cabinetNom?: string | null;
  roles?: UserRole[];
}

export interface MedecinPublic {
  id: number;
  prenom?: string | null;
  nom: string;
  specialite?: string | null;
  telephone?: string | null;
  cabinetNom?: string | null;
  statut: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export type StatutRendezVous = 'CONFIRME' | 'EN_ATTENTE' | 'ANNULE' | 'TERMINE';
export type TypeConsultation = 'CABINET' | 'TELECONSULTATION' | 'DOMICILE';

export interface RendezVous {
  id: string;
  patientId: number;
  patientNom: string;
  praticienId: number;
  praticienNom: string;
  specialite: string;
  cabinetNom: string;
  date: string;       // YYYY-MM-DD
  heure: string;      // HH:mm
  dureeMinutes: number;
  type: TypeConsultation;
  statut: StatutRendezVous;
  motif: string;
  adresseDomicile?: string;
  notes?: string;
}

export interface DisponibilitePraticien {
  id: string;
  praticienId: number;
  jourSemaine: string;
  debut: string;
  fin: string;
  type: TypeConsultation;
  actif: boolean;
}

/** Correspond exactement à l'entité Java DocumentMedical (dossier-service) */
export type TypeDocumentMedical = 'ORDONNANCE' | 'ANALYSE' | 'COMPTE_RENDU';

export interface DocumentMedical {
  id?: string;
  patientId: number;
  type: TypeDocumentMedical;
  titre: string;
  auteurId?: number | null;
  date?: string | null;
  fichier?: string | null;
}

/** Correspond exactement au DTO Java FichierResponseDto (dossier-service / GridFS) */
export interface FichierMedical {
  id: string;
  nomFichier: string;
  contentType: string;
  tailleOctets: number;
  patientId: number;
  documentId?: string | null;
  description?: string | null;
  dateUpload?: string | null;
}

export type StatutFacture = 'PAYEE' | 'EN_ATTENTE' | 'EN_RETARD' | 'ANNULEE';

export interface LigneFacture {
  libelle: string;
  quantite: number;
  prixUnitaire: number;
}

export interface Facture {
  id: string;
  numero: string;
  patientId: number;
  patientNom: string;
  praticienNom: string;
  dateEmission: string;
  dateEcheance: string;
  montantHT: number;
  tva: number;
  montantTTC: number;
  statut: StatutFacture;
  lignes: LigneFacture[];
  modePaiement?: string;
}

export interface Paiement {
  id: string;
  factureId: string;
  factureNumero: string;
  patientNom: string;
  date: string;
  montant: number;
  methode: 'CARTE' | 'VIREMENT' | 'ESPECES' | 'CHEQUE';
  reference: string;
  statut: 'VALIDE' | 'EN_COURS' | 'ECHOUE';
}

export interface LocalCabinet {
  id: string;
  nom: string;
  type: 'CONSULTATION' | 'IMAGERIE' | 'ANALYSES' | 'SOINS';
  etage: string;
  superficieM2: number;
  statut: 'DISPONIBLE' | 'OCCUPE' | 'MAINTENANCE';
  equipements: string[];
}

export interface Cabinet {
  id: string;
  nom: string;
  type: 'CABINET' | 'CLINIQUE' | 'CENTRE_MEDICAL';
  adresse: string;
  ville: string;
  telephone: string;
  email: string;
  horaires: string;
  nbPraticiens: number;
  nbLocaux: number;
  tauxOccupation: number;
  statut: 'ACTIF' | 'EN_RENOVATION' | 'INACTIF';
  specialites: string[];
  locaux: LocalCabinet[];
}

export interface AppNotification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  message: string;
  timestamp?: string;
  read?: boolean;
}

export interface BreadcrumbItem {
  label: string;
  route?: string;
}

export interface ServiceStatus {
  nom: string;
  cle: string;
  port: number;
  technologie: string;
  base: string;
  statutApi: 'OPERATIONNEL' | 'PING_OK' | 'NON_TESTE' | 'INDISPONIBLE';
  endpoints: string[];
  note?: string;
}

export interface ActivityLog {
  id: string;
  acteur: string;
  role: UserRole;
  action: string;
  module: string;
  date: string;
  niveau: 'info' | 'warning' | 'success';
}
