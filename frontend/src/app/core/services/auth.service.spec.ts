import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { STORAGE_KEYS } from '../constants';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should enter demo mode without writing a fake JWT token', () => {
    service.enterDemoMode('ADMIN');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.isDemoMode()).toBe(true);
    expect(service.activeRole()).toBe('ADMIN');
    expect(localStorage.getItem(STORAGE_KEYS.token)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.demoRole)).toBe('ADMIN');
  });

  it('should call Gateway /api/auth/login on real login', () => {
    service.login({ email: 'test@medilink.tn', mot_de_passe: 'secret' }).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush({ access_token: 'header.e30.sig', token_type: 'bearer' });
    expect(localStorage.getItem(STORAGE_KEYS.token)).toBe('header.e30.sig');
    expect(service.isDemoMode()).toBe(false);
    // Clean up background fetchProfile() request
    const meReq = httpMock.expectOne(`${environment.apiUrl}/users/me`);
    meReq.flush({ id: 1, nom: 'Test', email: 'test@medilink.tn', roles: ['PATIENT'] });
  });
});
