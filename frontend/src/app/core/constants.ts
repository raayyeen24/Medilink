import { UserRole } from '../shared/models';

export const ROLE_LABELS: Record<UserRole, string> = {
  PATIENT: 'Patient',
  MEDECIN: 'Praticien',
  ADMIN: 'Administrateur',
};

export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    register: '/auth/register',
    me: '/users/me',
    users: '/users',
    medecins: '/users/medecins',
    medecinById: (id: number) => `/users/medecins/${id}`,
    authorizedPatients: '/users/patients/authorized',
    exists: (id: number) => `/users/${id}/exists`,
  },
  utilisateurs: {
    base: '/utilisateurs',
    ping: '/utilisateurs/ping',
  },
  rendezvous: {
    base: '/rendezvous',
    ping: '/rendezvous/ping',
    byPatient: (id: number) => `/rendezvous/patient/${id}`,
    byPraticien: (id: number) => `/rendezvous/praticien/${id}`,
    annuler: (id: string) => `/rendezvous/${id}/annuler`,
    creneauxOccupes: '/rendezvous/creneaux-occupes',
    mesPatients: '/rendezvous/mes-patients',
    autorisation: '/rendezvous/autorisation',
    praticiens: '/praticiens',
  },
  disponibilites: {
    me: '/disponibilites/me',
    indisponibilites: '/disponibilites/me/indisponibilites',
    praticien: (id: number) => `/disponibilites/praticien/${id}`,
    slots: (id: number) => `/disponibilites/praticien/${id}/slots`,
  },
  consultations: {
    base: '/consultations',
    byId: (id: string) => `/consultations/${id}`,
  },
  notifications: {
    base: '/notifications',
    read: (id: string) => `/notifications/${id}/read`,
    readAll: '/notifications/read-all',
  },
  dossier: {
    documents: '/documents',
    documentsPing: '/documents/ping',
    documentsByPatient: (patientId: number) => `/documents/patient/${patientId}`,
    documentById: (id: string) => `/documents/${id}`,
    fichiers: '/fichiers',
    fichierUpload: '/fichiers/upload',
    fichierById: (id: string) => `/fichiers/${id}`,
    fichierDownload: (id: string) => `/fichiers/${id}/download`,
    fichierPreview: (id: string) => `/fichiers/${id}/preview`,
    timelineByPatient: (patientId: number) => `/timeline/patient/${patientId}`,
    analysesByPatient: (patientId: number) => `/analyses/patient/${patientId}`,
    analysesHistorique: (patientId: number) => `/analyses/patient/${patientId}/historique`,
    analyses: '/analyses',
    analyseById: (id: string) => `/analyses/${id}`,
    analyseValider: (id: string) => `/analyses/${id}/valider`,
    ocrAnalyser: '/ocr/analyser',
    ocrValider: '/ocr/valider',
    qrMe: '/qr-medical/me',
    qrGenerer: '/qr-medical/generer',
    qrRevoquer: '/qr-medical/revoquer',
    qrProfilPartage: '/qr-medical/profil-partage',
    qrAudit: '/qr-medical/audit',
    qrAdminAudit: '/qr-medical/admin/audit',
    qrVerifier: '/qr-medical/verifier',
  },
  facturation: {
    factures: '/factures',
    ping: '/factures/ping',
    paiements: '/paiements',
    tarifs: '/tarifs',
    tarifsByPraticien: (id: number) => `/tarifs/praticien/${id}`,
    cnamConfig: '/cnam/config',
  },
  cabinet: {
    cabinets: '/cabinets',
    monCabinet: '/cabinets/mon-cabinet',
    ping: '/cabinets/ping',
    locaux: '/locaux',
  },
} as const;

export const STORAGE_KEYS = {
  token: 'token',
  demoRole: 'medilink_demo_role',
  sidebarCollapsed: 'medilink_sidebar_collapsed',
  rememberEmail: 'medilink_remember_email',
} as const;

export const ALLOWED_UPLOAD_EXTENSIONS = '.pdf,.jpg,.jpeg,.png,.webp';
export const MAX_UPLOAD_LABEL = '10 Mo';
