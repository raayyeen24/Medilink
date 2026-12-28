export type UserRole = 'PATIENT' | 'MEDECIN' | 'ADMIN';

export interface User {
  id: number;
  nom: string;
  prenom?: string | null;
  email: string;
  telephone?: string | null;
  roles: UserRole[];
  specialite?: string | null;
  cabinetNom?: string | null;
  cabinetAdresse?: string | null;
  photoUrl?: string | null;
  bioProfessionnelle?: string | null;
  horairesConsultation?: string | null;
  statut?: 'ACTIF' | 'INACTIF' | 'SUSPENDU';
  dateCreation?: string;
}

export interface MedecinPublic {
  id: number;
  prenom?: string | null;
  nom: string;
  specialite?: string | null;
  telephone?: string | null;
  cabinetNom?: string | null;
  cabinetAdresse?: string | null;
  photoUrl?: string | null;
  bioProfessionnelle?: string | null;
  horairesConsultation?: string | null;
  statut: string;
}

export interface PatientSummary {
  id: number;
  prenom?: string | null;
  nom: string;
  email: string;
  telephone?: string | null;
  photoUrl?: string | null;
  statut: string;
}

export interface LoginPayload {
  email: string;
  mot_de_passe: string;
}

export interface RegisterPayload {
  nom: string;
  prenom?: string | null;
  email: string;
  mot_de_passe: string;
  telephone?: string | null;
  specialite?: string | null;
  cabinetNom?: string | null;
  cabinetAdresse?: string | null;
  roles: UserRole[];
}

export interface ProfileUpdatePayload {
  nom: string;
  prenom?: string | null;
  telephone?: string | null;
  specialite?: string | null;
  cabinetNom?: string | null;
  cabinetAdresse?: string | null;
  photoUrl?: string | null;
  bioProfessionnelle?: string | null;
  horairesConsultation?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export type StatutRendezVous = 'CONFIRME' | 'EN_ATTENTE' | 'REFUSE' | 'ANNULE' | 'TERMINE';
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
  latitude?: number;
  longitude?: number;
  notes?: string;
  createdAt?: string;
}

export interface PatientRdvSummary {
  patientId: number;
  patientNom: string;
  totalRdv: number;
  enAttenteCount: number;
  confirmeCount: number;
  refuseCount: number;
  annuleCount: number;
  termineCount: number;
  dernierRdvDate?: string | null;
  prochainRdvDate?: string | null;
  dossierAutorise: boolean;
  historique: RendezVous[];
}

export interface DisponibilitePraticien {
  id?: string;
  praticienId?: number;
  jourIndex?: number;
  jourSemaine: string;
  debut: string;
  fin: string;
  pauseDebut?: string | null;
  pauseFin?: string | null;
  dureeMinutes?: number;
  type: TypeConsultation;
  actif: boolean;
}

export interface IndisponibilitePraticien {
  id: string;
  praticienId?: number;
  dateDebut: string;
  dateFin: string;
  journeeEntiere: boolean;
  heureDebut?: string | null;
  heureFin?: string | null;
  type: 'CONGE' | 'BLOCAGE' | 'PAUSE_EXCEPTIONNELLE';
  motif?: string | null;
}

export interface DisponibiliteMeResponse {
  regles: DisponibilitePraticien[];
  indisponibilites: IndisponibilitePraticien[];
}

export interface SlotItem {
  heure: string;
  disponible: boolean;
  statut: 'LIBRE' | 'PAUSE' | 'BLOQUE' | 'RESERVE';
}

export interface SlotsDayResponse {
  praticienId: number;
  date: string;
  disponible: boolean;
  dureeMinutes: number;
  raison?: string | null;
  slots: SlotItem[];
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

export interface Consultation {
  id: string;
  rendezVousId?: string | null;
  patientId: number;
  patientNom: string;
  praticienId: number;
  praticienNom: string;
  cabinetNom?: string | null;
  dateConsultation: string;
  motif: string;
  symptomes?: string | null;
  observations?: string | null;
  diagnostic?: string | null;
  compteRendu?: string | null;
  prescriptions?: string | null;
  tarifMontant?: number | null;
  documentIds?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TarifPraticien {
  id: string;
  praticienId?: number;
  nom: string;
  typeConsultation?: string | null;
  description?: string | null;
  montantHT: number;
  tva: number;
  actif: boolean;
  createdAt?: string;
}

export type StatutFacture = 'PAYEE' | 'EN_ATTENTE' | 'NON_PAYEE' | 'EN_RETARD' | 'ANNULEE';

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
  praticienId?: number;
  rendezVousId?: string | null;
  consultationId?: string | null;
  tarifId?: string | null;
  cabinetNom?: string | null;
  description?: string | null;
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
  proprietaireId?: number;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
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
  createdAt?: string;
  rdvId?: string | null;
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
