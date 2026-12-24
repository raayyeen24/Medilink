import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEvent, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  readonly baseUrl = environment.apiUrl;

  private buildUrl(path: string): string {
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${this.baseUrl}${clean}`;
  }

  get<T>(
    path: string,
    params?: Record<string, string | number | boolean | undefined | null>,
    silent = false
  ): Observable<T> {
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          httpParams = httpParams.set(key, String(val));
        }
      });
    }
    const headers = silent ? new HttpHeaders({ 'X-Silent-Error': 'true' }) : undefined;
    return this.http.get<T>(this.buildUrl(path), { params: httpParams, headers });
  }

  getBlob(path: string): Observable<Blob> {
    return this.http.get(this.buildUrl(path), { responseType: 'blob' });
  }

  getText(path: string): Observable<string> {
    return this.http.get(this.buildUrl(path), { responseType: 'text' });
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<T>(this.buildUrl(path), body);
  }

  postFormData<T>(path: string, formData: FormData): Observable<HttpEvent<T>> {
    return this.http.post<T>(this.buildUrl(path), formData, {
      reportProgress: true,
      observe: 'events',
    });
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.http.put<T>(this.buildUrl(path), body);
  }

  patch<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.patch<T>(this.buildUrl(path), body);
  }

  delete<T = void>(path: string): Observable<T> {
    return this.http.delete<T>(this.buildUrl(path));
  }
}
