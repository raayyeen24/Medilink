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
      {
        path: 'identite',
        children: [
          {
            path: '',
            canActivate: [roleGuard],
            data: { roles: ['ADMIN', 'MEDECIN'] },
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
