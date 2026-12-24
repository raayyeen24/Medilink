import { Component, OnInit, inject, signal } from '@angular/core';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Consultation } from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

@Component({
  selector: 'app-patient-consultations',
  imports: [Icon, PageHeader],
  template: `
    <app-page-header
      title="Mes consultations & prescriptions"
      subtitle="Consultez les comptes rendus et ordonnances rédigés par vos praticiens."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Consultations' }]"
    >
      <button type="button" class="btn btn-secondary" (click)="load()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
    </app-page-header>

    @if (error()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ error() }}</span>
        <button type="button" class="btn btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    }

    @if (loading()) {
      <div class="card state-box"><span class="spinner"></span><span>Chargement de vos consultations...</span></div>
    } @else if (consultations().length === 0) {
      <div class="card empty-state">
        <div class="empty-icon"><app-icon name="clipboard" [size]="26" /></div>
        <h3>Aucune consultation enregistrée</h3>
        <p class="text-sm text-muted">Vos comptes rendus médicaux et prescriptions apparaîtront ici après vos rendez-vous.</p>
      </div>
    } @else {
      <div class="grid grid-2">
        @for (c of consultations(); track c.id) {
          <article class="card cons-card">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="fw-700">{{ c.praticienNom }}</div>
                <div class="text-xs text-muted">{{ c.dateConsultation }} · {{ c.cabinetNom || 'Cabinet médical' }}</div>
              </div>
              <span class="chip">{{ c.id }}</span>
            </div>
            <div>
              <div class="text-xs text-muted">Motif</div>
              <div class="fw-600">{{ c.motif }}</div>
            </div>
            @if (c.diagnostic) {
              <div>
                <div class="text-xs text-muted">Diagnostic</div>
                <div class="text-sm">{{ c.diagnostic }}</div>
              </div>
            }
            @if (c.compteRendu) {
              <div>
                <div class="text-xs text-muted">Compte rendu</div>
                <p class="text-sm m-0 pre-line">{{ c.compteRendu }}</p>
              </div>
            }
            @if (c.prescriptions) {
              <div class="rx-box">
                <div class="text-xs fw-700">Prescriptions / Ordonnance</div>
                <div class="text-sm pre-line">{{ c.prescriptions }}</div>
              </div>
            }
          </article>
        }
      </div>
    }
  `,
  styles: `
    .flex-1 { flex: 1; }
    .m-0 { margin: 0; }
    .pre-line { white-space: pre-line; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .cons-card { display: flex; flex-direction: column; gap: 10px; }
    .rx-box {
      padding: 10px 12px; border-radius: 10px;
      background: var(--ml-violet-soft); color: var(--ml-navy);
    }
  `,
})
export class PatientConsultations implements OnInit {
  private readonly api = inject(RendezvousService);

  readonly consultations = signal<Consultation[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.listConsultations().subscribe({
      next: (list) => {
        this.consultations.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message || 'Impossible de charger vos consultations.');
      },
    });
  }
}
