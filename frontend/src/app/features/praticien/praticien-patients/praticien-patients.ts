import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SearchBar } from '../../../shared/components/search-bar/search-bar';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { PatientRdvSummary, PatientSummary } from '../../../shared/models';
import { IdentiteService } from '../../identite/identite.service';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

interface PatientViewRow extends PatientRdvSummary {
  email?: string;
  telephone?: string | null;
  statut?: string;
}

@Component({
  selector: 'app-praticien-patients',
  imports: [RouterLink, Icon, PageHeader, SearchBar, StatCard, StatusBadge],
  template: `
    <app-page-header
      title="Mes patients"
      subtitle="Patients liés à vos consultations. L'accès aux dossiers médicaux est strictement contrôlé par autorisation."
      [breadcrumbs]="[
        { label: 'Tableau de bord', route: '/praticien/dashboard' },
        { label: 'Mes patients' }
      ]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadPatients()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
    </app-page-header>

    @if (errorMsg()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span>{{ errorMsg() }}</span>
      </div>
    }

    <div class="grid grid-3 mb-4">
      <app-stat-card label="Patients suivis" [value]="patients().length" icon="users" tone="navy" />
      <app-stat-card label="Dossiers autorisés" [value]="authorizedCount()" icon="folder" tone="turquoise" hint="Consultations confirmées / terminées" />
      <app-stat-card label="Demandes en attente" [value]="pendingPatientsCount()" icon="clock" tone="warning" />
    </div>

    <div class="card">
      <div class="toolbar">
        <app-search-bar [(value)]="search" placeholder="Rechercher un patient (nom, email, téléphone)..." />
      </div>

      @if (loading()) {
        <div class="state-box"><span class="spinner"></span><span>Chargement de votre patientèle...</span></div>
      } @else if (filtered().length === 0) {
        <div class="empty-state">
          <div class="empty-icon"><app-icon name="users" [size]="26" /></div>
          <h3>Aucun patient trouvé</h3>
          <p class="text-sm text-muted">Seuls les patients ayant pris rendez-vous avec vous apparaissent ici, conformément au secret médical.</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="ml-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Contact autorisé</th>
                <th>Consultations</th>
                <th>Dernier / Prochain RDV</th>
                <th>Dossier médical</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (p of filtered(); track p.patientId) {
                <tr>
                  <td>
                    <div class="fw-600">{{ p.patientNom }}</div>
                    <div class="text-xs text-muted">Patient #{{ p.patientId }}</div>
                  </td>
                  <td>
                    <div>{{ p.email || 'Contact via dossier' }}</div>
                    <div class="text-xs text-muted">{{ p.telephone || 'Tél. non renseigné' }}</div>
                  </td>
                  <td>
                    <span class="chip">{{ p.totalRdv }} RDV</span>
                    <span class="text-xs text-muted ml-1">({{ p.confirmeCount }} conf. / {{ p.enAttenteCount }} att.)</span>
                  </td>
                  <td>
                    <div class="text-xs">Dernier : <strong>{{ p.dernierRdvDate || '—' }}</strong></div>
                    <div class="text-xs text-muted">Prochain : {{ p.prochainRdvDate || '—' }}</div>
                  </td>
                  <td>
                    @if (p.dossierAutorise) {
                      <app-status-badge status="VALIDE" label="Accès autorisé" />
                    } @else {
                      <app-status-badge status="EN_ATTENTE" label="Confirmation requise" />
                    }
                  </td>
                  <td style="text-align:right">
                    <div class="flex gap-2 justify-end">
                      <button type="button" class="btn btn-secondary btn-sm" (click)="selectedPatient.set(p)">
                        <app-icon name="calendar" [size]="14" /> Historique
                      </button>
                      @if (p.dossierAutorise) {
                        <a [routerLink]="['/praticien/dossiers']" [queryParams]="{ patientId: p.patientId }" class="btn btn-primary btn-sm">
                          <app-icon name="folder" [size]="14" /> Dossier
                        </a>
                      } @else {
                        <button type="button" class="btn btn-secondary btn-sm" disabled title="Accès bloqué tant qu'aucun RDV n'est confirmé">
                          <app-icon name="lock" [size]="14" /> Protégé
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (selectedPatient(); as sp) {
      <div class="modal-backdrop" (click)="selectedPatient.set(null)">
        <div class="modal-panel modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>Historique des rendez-vous — {{ sp.patientNom }}</h3>
              <span class="text-xs text-muted">Patient #{{ sp.patientId }} · {{ sp.email || 'Email protégé' }}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedPatient.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <div class="table-wrap">
              <table class="ml-table">
                <thead>
                  <tr><th>Date</th><th>Heure</th><th>Type</th><th>Motif</th><th>Statut</th></tr>
                </thead>
                <tbody>
                  @for (r of sp.historique; track r.id) {
                    <tr>
                      <td class="fw-600">{{ r.date }}</td>
                      <td>{{ r.heure }} ({{ r.dureeMinutes }} min)</td>
                      <td><app-status-badge [status]="r.type" [dot]="false" /></td>
                      <td>{{ r.motif }}</td>
                      <td><app-status-badge [status]="r.statut" /></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
          <div class="modal-footer">
            @if (sp.dossierAutorise) {
              <a [routerLink]="['/praticien/dossiers']" [queryParams]="{ patientId: sp.patientId }" (click)="selectedPatient.set(null)" class="btn btn-primary">
                <app-icon name="folder" [size]="15" /> Ouvrir le dossier médical
              </a>
            }
            <button type="button" class="btn btn-secondary" (click)="selectedPatient.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; color: var(--ml-text-muted); }
    .justify-end { justify-content: flex-end; }
    .ml-1 { margin-left: 6px; }
  `,
})
export class PraticienPatients implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly identiteApi = inject(IdentiteService);
  private readonly notifications = inject(NotificationService);

  readonly loading = signal(false);
  readonly errorMsg = signal('');
  readonly search = signal('');
  readonly patients = signal<PatientViewRow[]>([]);
  readonly selectedPatient = signal<PatientViewRow | null>(null);

  readonly authorizedCount = computed(() => this.patients().filter((p) => p.dossierAutorise).length);
  readonly pendingPatientsCount = computed(() => this.patients().filter((p) => p.enAttenteCount > 0).length);

  readonly filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.patients().filter(
      (p) =>
        !q ||
        p.patientNom.toLowerCase().includes(q) ||
        (p.email ?? '').toLowerCase().includes(q) ||
        (p.telephone ?? '').includes(q) ||
        String(p.patientId).includes(q)
    );
  });

  ngOnInit(): void {
    this.loadPatients();
  }

  loadPatients(): void {
    if (this.auth.isDemoMode()) return;
    this.loading.set(true);
    this.errorMsg.set('');

    this.rdvApi.mesPatients().subscribe({
      next: (summaries) => {
        this.identiteApi.listAuthorizedPatients().subscribe({
          next: (profiles: PatientSummary[]) => {
            const byId = new Map(profiles.map((u) => [u.id, u]));
            this.patients.set(
              summaries.map((s) => {
                const u = byId.get(s.patientId);
                return {
                  ...s,
                  patientNom: u ? `${u.prenom ? u.prenom + ' ' : ''}${u.nom}` : s.patientNom,
                  email: u?.email,
                  telephone: u?.telephone,
                  statut: u?.statut,
                };
              })
            );
            this.loading.set(false);
          },
          error: () => {
            this.patients.set(summaries);
            this.loading.set(false);
          },
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Impossible de charger votre liste de patients.');
        this.notifications.error(this.errorMsg());
      },
    });
  }
}
