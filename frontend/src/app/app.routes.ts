import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { MainLayout } from './shared/layout/main-layout/main-layout';

export const routes: Routes = [
  // Authentification (hors layout principal)
  {
    path: 'auth',
    children: [
      {
        path: 'login',
        loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'register',
        loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
      },
      {
        path: 'mot-de-passe-oublie',
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password').then((m) => m.ForgotPassword),
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },
  // Compatibilité avec l'ancienne route /connexion
  { path: 'connexion', redirectTo: 'auth/login', pathMatch: 'full' },

  // Application principale (layout commun Sidebar + Navbar)
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      // Espace professionnel PRATICIEN (strictement réservé au rôle MEDECIN)
      {
        path: 'praticien',
        canActivate: [roleGuard],
        data: { roles: ['MEDECIN'] },
        children: [
          {
            path: 'dashboard',
            loadComponent: () =>
              import('./features/dashboard/praticien-dashboard/praticien-dashboard').then(
                (m) => m.PraticienDashboard
              ),
          },
          {
            path: 'rendezvous',
            loadComponent: () =>
              import('./features/praticien/praticien-rendezvous/praticien-rendezvous').then(
                (m) => m.PraticienRendezvous
              ),
          },
          {
            path: 'demandes',
            data: { roles: ['MEDECIN'], mode: 'demandes' },
            loadComponent: () =>
              import('./features/praticien/praticien-rendezvous/praticien-rendezvous').then(
                (m) => m.PraticienRendezvous
              ),
          },
          {
            path: 'calendrier',
            loadComponent: () =>
              import('./features/praticien/praticien-calendrier/praticien-calendrier').then(
                (m) => m.PraticienCalendrier
              ),
          },
          {
            path: 'disponibilites',
            loadComponent: () =>
              import('./features/praticien/praticien-disponibilites/praticien-disponibilites').then(
                (m) => m.PraticienDisponibilites
              ),
          },
          {
            path: 'patients',
            loadComponent: () =>
              import('./features/praticien/praticien-patients/praticien-patients').then(
                (m) => m.PraticienPatients
              ),
          },
          {
            path: 'consultations',
            loadComponent: () =>
              import('./features/praticien/praticien-consultations/praticien-consultations').then(
                (m) => m.PraticienConsultations
              ),
          },
          {
            path: 'tarifs',
            loadComponent: () =>
              import('./features/praticien/praticien-tarifs/praticien-tarifs').then(
                (m) => m.PraticienTarifs
              ),
          },
          {
            path: 'factures',
            loadComponent: () =>
              import('./features/facturation/facturation').then((m) => m.Facturation),
          },
          {
            path: 'dossiers',
            loadComponent: () => import('./features/dossier/dossier').then((m) => m.Dossier),
          },
          {
            path: 'cabinet',
            loadComponent: () =>
              import('./features/praticien/praticien-cabinet/praticien-cabinet').then(
                (m) => m.PraticienCabinet
              ),
          },
          {
            path: 'profil',
            loadComponent: () =>
              import('./features/praticien/praticien-profil/praticien-profil').then(
                (m) => m.PraticienProfil
              ),
          },
          { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
        ],
      },
      {
        path: 'identite',
        children: [
          {
            path: '',
            canActivate: [roleGuard],
            data: { roles: ['ADMIN'] },
            loadComponent: () => import('./features/identite/identite').then((m) => m.Identite),
          },
          {
            path: 'profil',
            loadComponent: () => import('./features/identite/profil/profil').then((m) => m.Profil),
          },
        ],
      },
      {
        path: 'rendezvous',
        loadComponent: () => import('./features/rendezvous/rendezvous').then((m) => m.Rendezvous),
      },
      {
        path: 'consultations',
        loadComponent: () =>
          import('./features/patient/patient-consultations/patient-consultations').then(
            (m) => m.PatientConsultations
          ),
      },
      {
        path: 'dossier',
        loadComponent: () => import('./features/dossier/dossier').then((m) => m.Dossier),
      },
      {
        path: 'facturation',
        loadComponent: () => import('./features/facturation/facturation').then((m) => m.Facturation),
      },
      {
        path: 'cabinets',
        loadComponent: () => import('./features/cabinets/cabinets').then((m) => m.Cabinets),
      },
      {
        path: 'administration',
        canActivate: [roleGuard],
        data: { roles: ['ADMIN'] },
        loadComponent: () =>
          import('./features/administration/administration').then((m) => m.Administration),
      },
      {
        path: 'parametres',
        loadComponent: () => import('./features/parametres/parametres').then((m) => m.Parametres),
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },

  { path: '**', redirectTo: 'dashboard' },
];
