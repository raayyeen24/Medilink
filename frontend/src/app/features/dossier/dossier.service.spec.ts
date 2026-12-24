import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { DossierService } from './dossier.service';

describe('DossierService', () => {
  let service: DossierService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DossierService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should request patient documents through API Gateway', () => {
    service.getDocumentsByPatient(101).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/documents/patient/101`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('should list GridFS files through API Gateway with patientId query param', () => {
    service.listFichiers(101, true).subscribe();
    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/fichiers` && r.params.get('patientId') === '101'
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('X-Silent-Error')).toBe('true');
    req.flush([]);
  });
});
