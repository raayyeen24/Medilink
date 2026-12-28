import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SearchBar } from '../../../shared/components/search-bar/search-bar';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { PatientRdvSummary, TimelineEvent } from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';
import { DossierService } from '../dossier.service';

@Component({
  selector: 'app-dossier-timeline',
  imports: [FormsModule, Icon, PageHeader, SearchBar, StatusBadge],
  template: `
    <app-page-header
      [title]="isMedecin() ? 'Historique médical du patient' : 'Mon historique médical'"
      subtitle="Chronologie centralisée des documents médicaux, analyses, ordonnances et comptes rendus."
      [breadcrumbs]="[
        { label: isMedecin() ? 'Dossiers autorisés' : 'Dossier médical', route: isMedecin() ? '/praticien/dossiers' : '/dossier' },
        { label: 'Timeline' }
      ]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadTimeline()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
    </app-page-header>

    <div class="card mb-4">
      <div class="toolbar">
        <app-search-bar [(value)]="search" placeholder="Rechercher un événement, titre, laboratoire..." (keydown.enter)="applyFilters()" />
        <div class="toolbar-group">
          @if (isMedecin()) {
            <select class="filter-select" [ngModel]="patientId()" (ngModelChange)="onPatientChange($event)">
              @if (authorizedPatients().length === 0) {
                <option [ngValue]="0">Aucun patient autorisé</option>
              }
              @for (p of authorizedPatients(); track p.patientId) {
                <option [ngValue]="p.patientId">{{ p.patientNom }} (#{{ p.patientId }})</option>
              }
            </select>
          }
          <select class="filter-select" [ngModel]="typeFilter()" (ngModelChange)="typeFilter.set($event); applyFilters()">
            <option value="">Toutes catégories</option>
            <option value="ANALYSE">Analyses</option>
            <option value="ORDONNANCE">Ordonnances</option>
            <option value="COMPTE_RENDU">Comptes rendus</option>
            <option value="RADIOLOGIE">Radiologie</option>
            <option value="CERTIFICAT">Certificats</option>
          </select>
          <input type="date" class="filter-select" [ngModel]="fromDate()" (ngModelChange)="fromDate.set($event); applyFilters()" />
          <input type="date" class="filter-select" [ngModel]="toDate()" (ngModelChange)="toDate.set($event); applyFilters()" />
          <button type="button" class="btn btn-primary btn-sm" (click)="applyFilters()">Filtrer</button>
        </div>
      </div>

      @if (error()) {
        <div class="alert alert-danger m-3">
          <app-icon name="alert" [size]="18" />
          <span>{{ error() }}</span>
        </div>
      } @else if (loading()) {
        <div class="state-box"><span class="spinner"></span><span>Chargement de la timeline...</span></div>
      } @else if (events().length === 0) {
        <div class="empty-state">
          <div class="empty-icon"><app-icon name="clock" [size]="26" /></div>
          <h3>Aucun événement médical</h3>
          <p class="text-sm text-muted">Les documents et analyses ajoutés à ce dossier apparaîtront ici chronologiquement.</p>
        </div>
      } @else {
        <div class="timeline">
          @for (ev of events(); track ev.id) {
            <div class="tl-item">
              <div class="tl-dot" [class]="'dt-' + ev.type">
                <app-icon [name]="iconFor(ev.type)" [size]="16" />
              </div>
              <div class="tl-card">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-2">
                    <strong>{{ ev.titre }}</strong>
                    <app-status-badge [status]="ev.type" [dot]="false" />
                    @if (ev.statut) {
                      <app-status-badge [status]="ev.statut" />
                    }
                  </div>
                  <span class="text-xs text-muted">{{ ev.date }}</span>
                </div>
                @if (ev.description) {
                  <p class="text-sm text-secondary mt-1">{{ ev.description }}</p>
                }
                <div class="flex items-center justify-between gap-2 mt-2 flex-wrap">
                  <span class="text-xs text-muted">
                    Source : {{ ev.source }}
                    @if (ev.auteurId) { · Auteur #{{ ev.auteurId }} }
                  </span>
                  @if (ev.fichierId) {
                    <button type="button" class="btn btn-secondary btn-sm" (click)="download(ev.fichierId!, ev.titre)">
                      <app-icon name="download" [size]="14" /> Télécharger le document
                    </button>
                  }
                </div>
              </div>
            </div>
          }
        </div>

        @if (total() > pageSize) {
          <div class="pager">
            <button type="button" class="btn btn-secondary btn-sm" [disabled]="page() === 0" (click)="goPage(page() - 1)">Précédent</button>
            <span class="text-sm text-muted">Page {{ page() + 1 }} / {{ totalPages() }} ({{ total() }} événements)</span>
            <button type="button" class="btn btn-secondary btn-sm" [disabled]="page() + 1 >= totalPages()" (click)="goPage(page() + 1)">Suivant</button>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .timeline { position: relative; padding: 16px 24px 24px 48px; display: flex; flex-direction: column; gap: 16px; }
    .timeline::before { content: ''; position: absolute; left: 26px; top: 20px; bottom: 20px; width: 2px; background: var(--ml-border); }
    .tl-item { position: relative; }
    .tl-dot {
      position: absolute; left: -37px; top: 10px; width: 32px; height: 32px; border-radius: 50%;
      background: var(--ml-navy); color: #fff; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 0 0 4px #fff;
    }
    .dt-ANALYSE { background: #1d57a8; }
    .dt-ORDONNANCE { background: #6d5bd0; }
    .dt-COMPTE_RENDU { background: #0f766e; }
    .dt-RADIOLOGIE { background: #9c5712; }
    .tl-card { padding: 14px 16px; border-radius: 12px; border: 1px solid var(--ml-border); background: var(--ml-surface-alt); }
    .pager { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 14px; border-top: 1px solid var(--ml-border); }
  `,
})
export class DossierTimeline implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly dossierApi = inject(DossierService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  readonly isMedecin = computed(() => this.auth.activeRole() === 'MEDECIN');
  readonly patientId = signal<number>(0);
  readonly authorizedPatients = signal<PatientRdvSummary[]>([]);
  readonly events = signal<TimelineEvent[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly pageSize = 15;
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly search = signal('');
  readonly typeFilter = signal('');
  readonly fromDate = signal('');
  readonly toDate = signal('');
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  ngOnInit(): void {
    const qpPatient = Number(this.route.snapshot.queryParamMap.get('patientId'));
    if (this.isMedecin()) {
      this.rdvApi.mesPatients().subscribe({
        next: (list) => {
          const authList = list.filter((p) => p.dossierAutorise);
          this.authorizedPatients.set(authList);
          const pick = qpPatient && authList.some((p) => p.patientId === qpPatient) ? qpPatient : authList[0]?.patientId ?? 0;
          this.patientId.set(pick);
          if (pick > 0) this.loadTimeline();
        },
        error: () => this.error.set('Impossible de charger vos patients autorisés.'),
      });
    } else {
      const id = this.auth.currentUser()?.id ?? 0;
      this.patientId.set(id);
      if (id > 0) this.loadTimeline();
    }
  }

  onPatientChange(id: number): void {
    this.patientId.set(Number(id));
    this.page.set(0);
    this.loadTimeline();
  }

  applyFilters(): void {
    this.page.set(0);
    this.loadTimeline();
  }

  goPage(p: number): void {
    this.page.set(p);
    this.loadTimeline();
  }

  loadTimeline(): void {
    if (this.patientId() <= 0) return;
    this.loading.set(true);
    this.error.set(null);
    this.dossierApi
      .getTimeline(this.patientId(), {
        type: this.typeFilter() || undefined,
        from: this.fromDate() || undefined,
        to: this.toDate() || undefined,
        q: this.search().trim() || undefined,
        page: this.page(),
        size: this.pageSize,
      })
      .subscribe({
        next: (res) => {
          this.events.set(res.items);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err.error?.message || 'Impossible de charger la timeline médicale.');
        },
      });
  }

  iconFor(type: string): string {
    if (type === 'ANALYSE') return 'activity';
    if (type === 'ORDONNANCE') return 'clipboard';
    if (type === 'COMPTE_RENDU') return 'file-text';
    if (type === 'RADIOLOGIE') return 'eye';
    return 'folder';
  }

  download(fichierId: string, titre: string): void {
    this.dossierApi.downloadFichier(fichierId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = titre.replace(/\s+/g, '_');
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.notifications.error('Impossible de télécharger ce document.'),
    });
  }
}
