import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../../shared/models';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const notifications = inject(NotificationService);

  const allowedRoles = (route.data?.['roles'] as UserRole[] | undefined) ?? [];
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/auth/login']);
  }

  if (allowedRoles.length === 0 || auth.hasRole(allowedRoles)) {
    return true;
  }

  notifications.warning(
    "Vous n'avez pas l'autorisation d'accéder à cette section avec votre rôle actuel.",
    'Accès restreint'
  );
  return router.createUrlTree(['/dashboard']);
};
