import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { NotificationService } from '../services/notification.service';

/**
 * Intercepteur global des erreurs HTTP.
 * Les requêtes portant l'en-tête `X-Silent-Error` (ex: sondes de disponibilité / mode démo)
 * n'affichent pas de toast automatique.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notifications = inject(NotificationService);
  const router = inject(Router);
  const silent = req.headers.has('X-Silent-Error');

  const cleanReq = silent ? req.clone({ headers: req.headers.delete('X-Silent-Error') }) : req;

  return next(cleanReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (!silent) {
        const backendMsg =
          (error.error && (error.error.message || error.error.detail)) || null;

        if (error.status === 0) {
          notifications.error(
            "Impossible de joindre l'API Gateway (http://localhost:8080). Vérifiez que le backend est démarré.",
            'Serveur inaccessible'
          );
        } else if (error.status === 401) {
          notifications.warning(
            backendMsg || 'Votre session a expiré. Veuillez vous reconnecter.',
            'Authentification requise'
          );
          if (!req.url.includes('/auth/login')) {
            router.navigate(['/auth/login']);
          }
        } else if (error.status === 403) {
          notifications.error(
            backendMsg || "Vous n'avez pas les droits nécessaires pour cette action.",
            'Accès refusé'
          );
        } else if (error.status === 404) {
          notifications.warning(backendMsg || 'La ressource demandée est introuvable.', 'Introuvable');
        } else if (error.status === 413) {
          notifications.error(
            backendMsg || 'Le fichier dépasse la taille maximale autorisée (10 Mo).',
            'Fichier trop volumineux'
          );
        } else if (error.status >= 500) {
          notifications.error(
            backendMsg || 'Une erreur interne est survenue sur le serveur.',
            'Erreur serveur'
          );
        }
      }
      return throwError(() => error);
    })
  );
};
