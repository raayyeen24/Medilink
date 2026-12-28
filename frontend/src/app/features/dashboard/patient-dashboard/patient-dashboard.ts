import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { DemoDataService } from '../../../core/services/demo-data.service';
import { RendezvousService } from '../../rendezvous/rendezvous.service';
import { DossierService } from '../../dossier/dossier.service';
import { FacturationService } from '../../facturation/facturation.service';
import { DocumentMedical, Facture, RendezVous } from '../../../shared/models';
import { Icon } from '../../../shared/components/icon/icon';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-patient-dashboard',
  imports: [RouterLink, Icon, StatCard, StatusBadge],
  template: `
    <div class="hero-card mb-4">
      <div>
        <span class="hero-eyebrow">Espace Patient</span>
        <h1>Bonjour, {{ auth.displayName() }}</h1>
        <p>Retrouvez vos prochains rendez-vous, vos documents médicaux et vos factures en un clin d’œil.</p>
      </div>
      <div class="hero-actions">
        <a routerLink="/rendezvous" [queryParams]="{ action: 'new' }" class="btn btn-primary">
          <app-icon name="plus" [size]="17" />
          Prendre un rendez-vous
        </a>
        <a routerLink="/dossier" class="btn btn-hero-ghost">
          <app-icon name="folder" [size]="17" />
          Mon dossier médical
        </a>
      </div>
    </div>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Mes rendez-vous" [value]="myRdv().length" icon="calendar" tone="turquoise" [hint]="upcomingCount() + ' à venir'" />
      <app-stat-card label="Prochain RDV" [value]="nextRdv()?.date || 'Aucun'" icon="clock" tone="violet" [hint]="nextRdv() ? nextRdv()!.heure + ' · ' + nextRdv()!.praticienNom : ''" />
      <app-stat-card label="Documents médicaux" [value]="myDocs().length" icon="file-text" tone="navy" hint="Stockés sur GridFS" />
      <app-stat-card label="Factures en attente" [value]="pendingTotal() + ' DT'" icon="receipt" tone="warning" [hint]="pendingCount() + ' facture(s) à régler'" />
    </div>

    <div class="grid grid-asymmetric mb-4">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Historique & prochains rendez-vous</div>
            <div class="card-subtitle">Suivi de vos consultations récentes et à venir</div>
          </div>
          <a routerLink="/rendezvous" class="btn btn-secondary btn-sm">Tout voir</a>
        </div>
        <div class="table-wrap">
          <table class="ml-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Praticien</th>
                <th>Type</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              @for (rdv of myRdv(); track rdv.id) {
                <tr>
                  <td>
                    <div class="fw-600">{{ rdv.date }}</div>
                    <div class="text-xs text-muted">{{ rdv.heure }} · {{ rdv.dureeMinutes }} min</div>
                  </td>
                  <td>
                    <div class="fw-600">{{ rdv.praticienNom }}</div>
                    <div class="text-xs text-muted">{{ rdv.specialite }}</div>
                  </td>
                  <td><app-status-badge [status]="rdv.type" [dot]="false" /></td>
                  <td><app-status-badge [status]="rdv.statut" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="flex-col gap-4">
        <div class="card">
          <div class="card-header">
            <div class="card-title">Actions rapides</div>
          </div>
          <div class="quick-grid">
            <a routerLink="/rendezvous" [queryParams]="{ action: 'new' }" class="quick-item">
              <span class="qi-icon tq"><app-icon name="calendar" [size]="18" /></span>
              <div><strong>Prendre un RDV</strong><small>Cabinet, téléconsultation ou domicile</small></div>
            </a>
            <a routerLink="/dossier" class="quick-item">
              <span class="qi-icon vl"><app-icon name="folder" [size]="18" /></span>
              <div><strong>Dossier médical</strong><small>Ordonnances, bilans et analyses</small></div>
            </a>
            <a routerLink="/facturation" class="quick-item">
              <span class="qi-icon nv"><app-icon name="credit-card" [size]="18" /></span>
              <div><strong>Voir mes factures</strong><small>Historique et statuts de paiement</small></div>
            </a>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Documents récents</div>
            <a routerLink="/dossier" class="text-sm fw-600">Ouvrir</a>
          </div>
          <div class="list-stack">
            @for (doc of myDocs(); track doc.id) {
              <div class="list-row">
                <span class="doc-ico"><app-icon name="file-text" [size]="16" /></span>
                <div class="flex-1 min-w-0">
                  <div class="fw-600 truncate text-sm">{{ doc.titre }}</div>
                  <div class="text-xs text-muted">{{ doc.date }}</div>
                </div>
                <app-status-badge [status]="doc.type" [dot]="false" />
              </div>
            }
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Factures récentes</div>
          <div class="card-subtitle">Vos derniers relevés d’honoraires</div>
        </div>
        <a routerLink="/facturation" class="btn btn-secondary btn-sm">Gérer mes factures</a>
      </div>
      <div class="table-wrap">
        <table class="ml-table">
          <thead>
            <tr><th>N° Facture</th><th>Praticien</th><th>Émission</th><th>Échéance</th><th>Montant TTC</th><th>Statut</th></tr>
          </thead>
          <tbody>
            @for (fac of myFactures(); track fac.id) {
              <tr>
                <td class="fw-600">{{ fac.numero }}</td>
                <td>{{ fac.praticienNom }}</td>
                <td>{{ fac.dateEmission }}</td>
                <td>{{ fac.dateEcheance }}</td>
                <td class="fw-700">{{ fac.montantTTC.toFixed(2) }} DT</td>
                <td><app-status-badge [status]="fac.statut" /></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .hero-card {
      background:
        radial-gradient(circle at 88% 18%, rgba(18, 184, 176, 0.35), transparent 44%),
        radial-gradient(circle at 70% 100%, rgba(119, 103, 232, 0.3), transparent 46%),
        var(--ml-navy);
      color: #fff; border-radius: var(--ml-radius-lg); padding: 26px 28px;
      display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap;
    }
    .hero-eyebrow { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: #5eead4; font-weight: 700; }
    .hero-card h1 { color: #fff; margin: 4px 0 6px; }
    .hero-card p { color: #c7d5ec; max-width: 520px; font-size: 0.92rem; }
    .hero-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn-hero-ghost { background: rgba(255,255,255,0.12); color: #fff; border: 1px solid rgba(255,255,255,0.2); }
    .btn-hero-ghost:hover { background: rgba(255,255,255,0.2); }
    .quick-grid { display: flex; flex-direction: column; gap: 10px; }
    .quick-item {
      display: flex; align-items: center; gap: 12px; padding: 11px 12px;
      border-radius: 12px; border: 1px solid var(--ml-border); background: var(--ml-surface-alt);
      text-decoration: none; transition: all var(--ml-transition);
    }
    .quick-item:hover { border-color: var(--ml-turquoise); background: #fff; text-decoration: none; transform: translateX(2px); }
    .quick-item strong { display: block; font-size: 0.88rem; color: var(--ml-navy); }
    .quick-item small { font-size: 0.76rem; color: var(--ml-text-muted); }
    .qi-icon { width: 38px; height: 38px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .qi-icon.tq { background: var(--ml-turquoise-soft); color: var(--ml-turquoise-dark); }
    .qi-icon.vl { background: var(--ml-violet-soft); color: var(--ml-violet); }
    .qi-icon.nv { background: var(--ml-navy-soft); color: var(--ml-navy); }
    .list-stack { display: flex; flex-direction: column; gap: 10px; }
    .list-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--ml-border); }
    .list-row:last-child { border-bottom: none; padding-bottom: 0; }
    .doc-ico { width: 34px; height: 34px; border-radius: 9px; background: var(--ml-bg); color: var(--ml-navy); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .flex-1 { flex: 1; }
    .min-w-0 { min-width: 0; }
  `,
})
export class PatientDashboard implements OnInit {
  readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly dossierApi = inject(DossierService);
  private readonly facturationApi = inject(FacturationService);

  private readonly realRdv = signal<RendezVous[]>([]);
  private readonly realDocs = signal<DocumentMedical[]>([]);
  private readonly realFactures = signal<Facture[]>([]);

  readonly myRdv = computed(() => {
    if (this.auth.isDemoMode()) {
      return this.demo.rendezvous().filter((r) => r.patientId === 101);
    }
    return this.realRdv();
  });

  ngOnInit(): void {
    const userId = this.auth.currentUser()?.id;
    if (!this.auth.isDemoMode() && userId) {
      this.rdvApi.list({ patientId: userId }).subscribe({
        next: (list) => this.realRdv.set(list),
        error: () => {},
      });
      this.dossierApi.getDocumentsByPatient(userId, true).subscribe({
        next: (docs) => this.realDocs.set(docs),
        error: () => {},
      });
      this.facturationApi.listFactures(userId).subscribe({
        next: (facts) => this.realFactures.set(facts),
        error: () => {},
      });
    }
  }
  readonly upcomingCount = computed(() =>
    this.myRdv().filter((r) => r.statut === 'CONFIRME' || r.statut === 'EN_ATTENTE').length
  );
  readonly nextRdv = computed(() =>
    this.myRdv().find((r) => r.statut === 'CONFIRME' || r.statut === 'EN_ATTENTE') ?? null
  );
  readonly myDocs = computed(() =>
    this.auth.isDemoMode()
      ? this.demo.documents().filter((d) => d.patientId === 101)
      : this.realDocs()
  );
  readonly myFactures = computed(() =>
    this.auth.isDemoMode()
      ? this.demo.factures().filter((f) => f.patientId === 101)
      : this.realFactures()
  );
  readonly pendingCount = computed(() =>
    this.myFactures().filter((f) => f.statut === 'EN_ATTENTE' || f.statut === 'NON_PAYEE' || f.statut === 'EN_RETARD').length
  );
  readonly pendingTotal = computed(() =>
    this.myFactures()
      .filter((f) => f.statut === 'EN_ATTENTE' || f.statut === 'NON_PAYEE' || f.statut === 'EN_RETARD')
      .reduce((acc, f) => acc + f.montantTTC, 0)
      .toFixed(0)
  );
}
