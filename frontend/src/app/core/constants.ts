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
    medecins: '/users/medecins',
    exists: (id: number) => `/users/${id}/exists`,
  },
  utilisateurs: {
    base: '/utilisateurs',
    ping: '/utilisateurs/ping',
  },
  rendezvous: {
    base: '/rendezvous',
    ping: '/rendezvous/ping',
    creneauxOccupes: '/rendezvous/creneaux-occupes',
    praticiens: '/praticiens',
  },
  dossier: {
    documents: '/documents',
    documentsByPatient: (patientId: number) => `/documents/patient/${patientId}`,
    documentById: (id: string) => `/documents/${id}`,
    fichiers: '/fichiers',
    fichierUpload: '/fichiers/upload',
    fichierById: (id: string) => `/fichiers/${id}`,
    fichierDownload: (id: string) => `/fichiers/${id}/download`,
  },
  facturation: {
    factures: '/factures',
    ping: '/factures/ping',
    paiements: '/paiements',
  },
  cabinet: {
    cabinets: '/cabinets',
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
