import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { STORAGE_KEYS } from '../constants';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  let token: string | null = null;
  try {
    token = localStorage.getItem(STORAGE_KEYS.token);
  } catch {
    token = null;
  }

  if (!token || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
