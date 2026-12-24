import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  AddressMapPicker,
  AddressSelection,
} from '../../shared/components/address-map-picker/address-map-picker';
import { CabinetMapView } from '../../shared/components/cabinet-map-view/cabinet-map-view';
import { ConfirmationDialog } from '../../shared/components/confirmation-dialog/confirmation-dialog';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { Cabinet } from '../../shared/models';
import { CabinetService } from './cabinets.service';

@Component({
  selector: 'app-cabinets',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Icon,
    PageHeader,
    StatCard,
    SearchBar,
    StatusBadge,
    ConfirmationDialog,
    CabinetMapView,
    AddressMapPicker,
  ],
  template: `
    <app-page-header
      title="Cabinets & Établissements"
      subtitle="Gestion des cliniques, cabinets médicaux, localisation GPS et calcul d'itinéraire."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Cabinets' }]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadCabinets()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
      @if (canManage()) {
        <button type="button" class="btn btn-primary" (click)="openCreateModal()">
          <app-icon name="plus" [size]="16" /> Nouveau cabinet
        </button>
      }
    </app-page-header>

    @if (loadError()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ loadError() }}</span>
        <button type="button" class="btn btn-secondary btn-sm" (click)="loadCabinets()">Réessayer</button>
      </div>
    } @else {
      <div class="alert mb-4" [class.alert-success]="apiLive()" [class.alert-warning]="!apiLive()">
        <app-icon [name]="apiLive() ? 'check-circle' : 'alert'" [size]="18" />
        <span class="flex-1">
          @if (apiLive()) {
            <strong>API cabinet-service connectée</strong> via l'API Gateway (<code>/api/cabinets</code>).
          } @else {
            <strong>Mode démonstration actif</strong> (aucune donnée serveur affichée).
          }
        </span>
      </div>
    }

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Établissements" [value]="cabinets().length" icon="building" tone="navy" />
      <app-stat-card label="Géolocalisés" [value]="geolocatedCount()" icon="map-pin" tone="turquoise" />
      <app-stat-card label="Praticiens rattachés" [value]="totalPraticiens()" icon="stethoscope" tone="violet" />
      <app-stat-card label="Occupation moyenne" [value]="avgOccupation() + '%'" icon="activity" tone="success" />
    </div>

    <div class="mb-4">
      <app-cabinet-map-view
        [cabinets]="filteredCabinets()"
        [selectedCabinet]="selectedCabinet()"
        (cabinetClicked)="selectedCabinet.set($event)"
      />
    </div>

    <div class="toolbar">
      <app-search-bar [(value)]="search" placeholder="Rechercher un cabinet, ville ou spécialité..." />
      <select class="filter-select" [ngModel]="statutFilter()" (ngModelChange)="statutFilter.set($event)">
        <option value="">Tous statuts</option>
        <option value="ACTIF">Actif</option>
        <option value="EN_RENOVATION">En rénovation</option>
        <option value="INACTIF">Inactif</option>
      </select>
    </div>

    @if (loading()) {
      <div class="card state-box"><span class="spinner"></span><span>Chargement des cabinets...</span></div>
    } @else if (filteredCabinets().length === 0) {
      <div class="card empty-state">
        <div class="empty-icon"><app-icon name="building" [size]="26" /></div>
        <h3>Aucun cabinet enregistré</h3>
        <p class="text-sm text-muted">
          {{ canManage() ? 'Ajoutez un cabinet médical avec sa position GPS sur la carte.' : 'Aucun établissement disponible pour le moment.' }}
        </p>
        @if (canManage()) {
          <button type="button" class="btn btn-primary btn-sm mt-2" (click)="openCreateModal()">Créer un cabinet</button>
        }
      </div>
    } @else {
      <div class="grid grid-3 mb-4">
        @for (cab of filteredCabinets(); track cab.id) {
          <article class="card card-hover cab-card" [class.selected]="selectedCabinet()?.id === cab.id" (click)="selectedCabinet.set(cab)">
            <div class="flex items-center justify-between gap-2">
              <span class="cab-icon"><app-icon name="building" [size]="20" /></span>
              <div class="flex items-center gap-2">
                <app-status-badge [status]="cab.statut" />
                @if (canEditCabinet(cab)) {
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="$event.stopPropagation(); openEditModal(cab)" title="Modifier / Géolocaliser">
                    <app-icon name="edit" [size]="15" />
                  </button>
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" style="color:var(--ml-danger)" (click)="$event.stopPropagation(); deleteTarget.set(cab)" title="Supprimer">
                    <app-icon name="trash" [size]="15" />
                  </button>
                }
              </div>
            </div>
            <div>
              <h3>{{ cab.nom }}</h3>
              <p class="text-sm text-muted flex items-center gap-2 mt-1">
                <app-icon name="map-pin" [size]="14" />
                {{ cab.adresse }}, {{ cab.ville }}
              </p>
              @if (hasCoords(cab)) {
                <span class="gps-tag mt-1">
                  GPS : {{ cab.latitude!.toFixed(4) }}, {{ cab.longitude!.toFixed(4) }}
                </span>
              } @else {
                <span class="gps-missing mt-1">Position GPS non renseignée</span>
              }
            </div>
            <div class="cab-stats">
              <div><strong>{{ cab.nbPraticiens }}</strong><span>Praticiens</span></div>
              <div><strong>{{ cab.nbLocaux }}</strong><span>Locaux</span></div>
              <div><strong>{{ cab.tauxOccupation }}%</strong><span>Occupation</span></div>
            </div>
            <div class="occ-bar"><div class="occ-fill" [style.width.%]="cab.tauxOccupation"></div></div>
            <div class="flex gap-2 flex-wrap">
              @for (sp of cab.specialites; track sp) {
                <span class="chip">{{ sp }}</span>
              }
            </div>
          </article>
        }
      </div>
    }

    @if (selectedCabinet(); as c) {
      <div class="card fade-in">
        <div class="card-header">
          <div>
            <div class="card-title">Détails & locaux — {{ c.nom }}</div>
            <div class="card-subtitle">{{ c.horaires || 'Horaires non renseignés' }} · {{ c.telephone }} · {{ c.email }}</div>
          </div>
          <div class="flex gap-2 items-center flex-wrap">
            @if (hasCoords(c)) {
              <a
                class="btn btn-secondary btn-sm"
                [href]="'https://www.openstreetmap.org/?mlat=' + c.latitude + '&mlon=' + c.longitude + '#map=16/' + c.latitude + '/' + c.longitude"
                target="_blank"
                rel="noopener noreferrer"
              >
                <app-icon name="external-link" [size]="14" /> Voir sur OSM
              </a>
            } @else if (canEditCabinet(c)) {
              <button type="button" class="btn btn-primary btn-sm" (click)="openEditModal(c)">
                <app-icon name="map-pin" [size]="14" /> Géolocaliser ce cabinet
              </button>
            }
            <app-status-badge [status]="c.statut" />
          </div>
        </div>
        @if (!c.locaux || c.locaux.length === 0) {
          <p class="text-sm text-muted" style="padding: 16px;">Aucun local technique rattaché à cet établissement.</p>
        } @else {
          <div class="table-wrap">
            <table class="ml-table">
              <thead>
                <tr><th>Local</th><th>Type</th><th>Étage</th><th>Surface</th><th>Équipements</th><th>Statut</th></tr>
              </thead>
              <tbody>
                @for (loc of c.locaux; track loc.id) {
                  <tr>
                    <td class="fw-600">{{ loc.nom }}</td>
                    <td>{{ loc.type }}</td>
                    <td>{{ loc.etage }}</td>
                    <td>{{ loc.superficieM2 }} m²</td>
                    <td>
                      <div class="flex gap-2 flex-wrap">
                        @for (eq of loc.equipements; track eq) {
                          <span class="chip chip-turquoise">{{ eq }}</span>
                        }
                      </div>
                    </td>
                    <td><app-status-badge [status]="loc.statut" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    }

    @if (modalOpen()) {
      <div class="modal-backdrop" (click)="closeModal()">
        <div class="modal-panel modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editingCabinet() ? 'Modifier / Géolocaliser le cabinet' : 'Nouveau cabinet médical' }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="closeModal()">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="form" (ngSubmit)="saveCabinet()">
            <div class="modal-body form-grid">
              <div class="form-field">
                <label class="form-label">Nom <span class="req">*</span></label>
                <input class="form-control" formControlName="nom" placeholder="Ex. Cabinet Coeur Tunis" />
                @if (form.controls.nom.touched && form.controls.nom.invalid) {
                  <small class="text-danger">Nom requis (2 à 150 caractères).</small>
                }
              </div>
              <div class="form-field">
                <label class="form-label">Type <span class="req">*</span></label>
                <select class="form-control" formControlName="type">
                  <option value="CABINET">Cabinet</option>
                  <option value="CLINIQUE">Clinique</option>
                  <option value="CENTRE_MEDICAL">Centre médical</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Adresse <span class="req">*</span></label>
                <input class="form-control" formControlName="adresse" placeholder="Ex. 18 Avenue Habib Bourguiba" />
                @if (form.controls.adresse.touched && form.controls.adresse.invalid) {
                  <small class="text-danger">Adresse obligatoire.</small>
                }
              </div>
              <div class="form-field">
                <label class="form-label">Ville <span class="req">*</span></label>
                <input class="form-control" formControlName="ville" placeholder="Ex. Tunis" />
                @if (form.controls.ville.touched && form.controls.ville.invalid) {
                  <small class="text-danger">Ville obligatoire.</small>
                }
              </div>
              <div class="form-field full">
                <label class="form-label">Localisation exacte sur la carte (cliquez ou déplacez le marqueur)</label>
                <app-address-map-picker
                  [initialAddress]="form.controls.adresse.value"
                  [initialLat]="selectedLat()"
                  [initialLng]="selectedLng()"
                  (selectionChange)="onMapSelection($event)"
                />
              </div>
              <div class="form-field">
                <label class="form-label">Téléphone <span class="req">*</span></label>
                <input class="form-control" formControlName="telephone" placeholder="+216 71 000 000" />
                @if (form.controls.telephone.touched && form.controls.telephone.invalid) {
                  <small class="text-danger">Numéro de téléphone invalide.</small>
                }
              </div>
              <div class="form-field">
                <label class="form-label">Email <span class="req">*</span></label>
                <input type="email" class="form-control" formControlName="email" placeholder="contact@cabinet.tn" />
                @if (form.controls.email.touched && form.controls.email.invalid) {
                  <small class="text-danger">Format d'email invalide.</small>
                }
              </div>
              <div class="form-field">
                <label class="form-label">Horaires</label>
                <input class="form-control" formControlName="horaires" placeholder="Lun-Sam 08:00-18:00" />
              </div>
              <div class="form-field">
                <label class="form-label">Statut</label>
                <select class="form-control" formControlName="statut">
                  <option value="ACTIF">Actif</option>
                  <option value="EN_RENOVATION">En rénovation</option>
                  <option value="INACTIF">Inactif</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Praticiens</label>
                <input type="number" class="form-control" formControlName="nbPraticiens" min="0" />
              </div>
              <div class="form-field">
                <label class="form-label">Spécialités (séparées par virgule)</label>
                <input class="form-control" formControlName="specialitesText" placeholder="Cardiologie, Médecine générale" />
              </div>
              <div class="form-field full">
                <label class="form-label">Description</label>
                <textarea class="form-control" rows="2" formControlName="description" placeholder="Présentation du cabinet, accès, parking..."></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeModal()" [disabled]="saving()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving() || form.invalid">
                @if (saving()) { <span class="spinner spinner-sm"></span> }
                {{ editingCabinet() ? 'Enregistrer' : 'Créer le cabinet' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="deleteTarget() !== null"
      title="Supprimer ce cabinet"
      [message]="'Voulez-vous supprimer « ' + (deleteTarget()?.nom ?? '') + ' » ?'"
      confirmLabel="Supprimer"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    />
  `,
  styles: `
    .flex-1 { flex: 1; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .cab-card { display: flex; flex-direction: column; gap: 14px; cursor: pointer; }
    .cab-card.selected { border-color: var(--ml-turquoise); box-shadow: 0 0 0 2px rgba(18, 184, 176, 0.2); }
    .cab-icon {
      width: 42px; height: 42px; border-radius: 12px;
      background: var(--ml-navy-soft); color: var(--ml-navy);
      display: flex; align-items: center; justify-content: center;
    }
    .mt-1 { margin-top: 4px; }
    .gps-tag {
      display: inline-block; font-size: 0.72rem; font-weight: 600;
      color: #0f766e; background: var(--ml-turquoise-soft); padding: 2px 8px; border-radius: 6px;
    }
    .gps-missing {
      display: inline-block; font-size: 0.72rem; color: #9c5712;
      background: var(--ml-warning-soft); padding: 2px 8px; border-radius: 6px;
    }
    .cab-stats {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
      padding: 10px; border-radius: 10px; background: var(--ml-surface-alt); text-align: center;
    }
    .cab-stats strong { display: block; font-family: var(--ml-font-display); font-size: 1.05rem; color: var(--ml-navy); }
    .cab-stats span { font-size: 0.72rem; color: var(--ml-text-muted); }
    .occ-bar { height: 7px; border-radius: 99px; background: var(--ml-bg); overflow: hidden; }
    .occ-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--ml-turquoise), var(--ml-violet)); }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
  `,
})
export class Cabinets implements OnInit {
  private readonly cabinetApi = inject(CabinetService);
  private readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly apiLive = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly cabinets = signal<Cabinet[]>([]);
  readonly selectedCabinet = signal<Cabinet | null>(null);
  readonly modalOpen = signal(false);
  readonly editingCabinet = signal<Cabinet | null>(null);
  readonly deleteTarget = signal<Cabinet | null>(null);
  readonly selectedLat = signal<number | null>(null);
  readonly selectedLng = signal<number | null>(null);

  readonly canManage = computed(() => this.auth.hasRole(['MEDECIN', 'ADMIN']));

  readonly form = this.fb.nonNullable.group({
    nom: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    type: ['CABINET' as Cabinet['type'], Validators.required],
    adresse: ['', [Validators.required, Validators.maxLength(255)]],
    ville: ['', [Validators.required, Validators.maxLength(100)]],
    telephone: ['', [Validators.required, Validators.pattern(/^[+0-9\s.-]{8,20}$/)]],
    email: ['', [Validators.required, Validators.email]],
    horaires: ['Lun-Sam 08:00-18:00'],
    statut: ['ACTIF' as Cabinet['statut'], Validators.required],
    nbPraticiens: [1, [Validators.min(0)]],
    specialitesText: ['Médecine générale'],
    description: [''],
  });

  readonly filteredCabinets = computed(() => {
    const q = this.search().toLowerCase().trim();
    const s = this.statutFilter();
    return this.cabinets().filter((c) => {
      const mQ =
        !q ||
        c.nom.toLowerCase().includes(q) ||
        c.ville.toLowerCase().includes(q) ||
        (c.specialites ?? []).some((sp) => sp.toLowerCase().includes(q));
      const mS = !s || c.statut === s;
      return mQ && mS;
    });
  });

  readonly geolocatedCount = computed(() => this.cabinets().filter((c) => this.hasCoords(c)).length);
  readonly totalPraticiens = computed(() => this.cabinets().reduce((acc, c) => acc + (c.nbPraticiens ?? 0), 0));
  readonly avgOccupation = computed(() => {
    const list = this.cabinets();
    return list.length ? Math.round(list.reduce((acc, c) => acc + (c.tauxOccupation ?? 0), 0) / list.length) : 0;
  });

  ngOnInit(): void {
    this.loadCabinets();
  }

  hasCoords(c: Cabinet): boolean {
    return c.latitude !== null && c.latitude !== undefined && c.longitude !== null && c.longitude !== undefined;
  }

  canEditCabinet(cab: Cabinet): boolean {
    if (this.auth.hasRole(['ADMIN'])) return true;
    const uid = this.auth.currentUser()?.id;
    return this.auth.hasRole(['MEDECIN']) && (!cab.proprietaireId || cab.proprietaireId === uid);
  }

  loadCabinets(): void {
    if (this.auth.isDemoMode()) {
      this.apiLive.set(false);
      this.cabinets.set(this.demo.cabinets());
      this.selectedCabinet.set(this.demo.cabinets()[0] ?? null);
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.cabinetApi.list().subscribe({
      next: (list) => {
        this.apiLive.set(true);
        this.cabinets.set(list);
        this.selectedCabinet.set(list[0] ?? null);
        this.loading.set(false);
      },
      error: (err) => {
        this.apiLive.set(false);
        this.loading.set(false);
        this.loadError.set(
          err.error?.message || "Impossible de charger les cabinets depuis cabinet-service (:8084)."
        );
      },
    });
  }

  onMapSelection(sel: AddressSelection): void {
    if (sel.address) {
      this.form.controls.adresse.setValue(sel.address);
    }
    this.selectedLat.set(sel.latitude);
    this.selectedLng.set(sel.longitude);
  }

  openCreateModal(): void {
    this.editingCabinet.set(null);
    this.selectedLat.set(null);
    this.selectedLng.set(null);
    this.form.reset({
      nom: '',
      type: 'CABINET',
      adresse: '',
      ville: '',
      telephone: '',
      email: '',
      horaires: 'Lun-Sam 08:00-18:00',
      statut: 'ACTIF',
      nbPraticiens: 1,
      specialitesText: 'Médecine générale',
      description: '',
    });
    this.modalOpen.set(true);
  }

  openEditModal(cab: Cabinet): void {
    this.editingCabinet.set(cab);
    this.selectedLat.set(cab.latitude ?? null);
    this.selectedLng.set(cab.longitude ?? null);
    this.form.reset({
      nom: cab.nom,
      type: cab.type,
      adresse: cab.adresse,
      ville: cab.ville,
      telephone: cab.telephone,
      email: cab.email,
      horaires: cab.horaires,
      statut: cab.statut,
      nbPraticiens: cab.nbPraticiens,
      specialitesText: (cab.specialites ?? []).join(', '),
      description: cab.description ?? '',
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editingCabinet.set(null);
  }

  saveCabinet(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const editing = this.editingCabinet();
    const specialites = v.specialitesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Partial<Cabinet> = {
      nom: v.nom.trim(),
      type: v.type,
      adresse: v.adresse.trim(),
      ville: v.ville.trim(),
      telephone: v.telephone.trim(),
      email: v.email.trim(),
      horaires: v.horaires.trim(),
      statut: v.statut,
      nbPraticiens: Number(v.nbPraticiens),
      nbLocaux: editing?.nbLocaux ?? 0,
      tauxOccupation: editing?.tauxOccupation ?? 0,
      specialites,
      locaux: editing?.locaux ?? [],
      latitude: this.selectedLat(),
      longitude: this.selectedLng(),
      description: v.description.trim() || undefined,
    };

    if (this.auth.isDemoMode()) {
      if (editing) {
        const updated = { ...editing, ...payload } as Cabinet;
        this.cabinets.update((l) => l.map((c) => (c.id === editing.id ? updated : c)));
      } else {
        const created = { ...payload, id: `cab-demo-${Date.now()}` } as Cabinet;
        this.cabinets.update((l) => [created, ...l]);
      }
      this.closeModal();
      this.notifications.info('Action simulée (mode démonstration).');
      return;
    }

    this.saving.set(true);
    const req$ = editing
      ? this.cabinetApi.update(editing.id, payload)
      : this.cabinetApi.create(payload);

    req$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (editing) {
          this.cabinets.update((l) => l.map((c) => (c.id === saved.id ? saved : c)));
          this.selectedCabinet.set(saved);
          this.notifications.success(`Cabinet « ${saved.nom} » mis à jour.`);
        } else {
          this.cabinets.update((l) => [saved, ...l]);
          this.selectedCabinet.set(saved);
          this.notifications.success(`Cabinet « ${saved.nom} » créé.`);
        }
        this.closeModal();
      },
      error: (err) => {
        this.saving.set(false);
        this.notifications.error(err.error?.message || 'Erreur lors de la sauvegarde du cabinet.');
      },
    });
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    if (this.auth.isDemoMode()) {
      this.cabinets.update((l) => l.filter((c) => c.id !== target.id));
      if (this.selectedCabinet()?.id === target.id) this.selectedCabinet.set(null);
      this.deleteTarget.set(null);
      return;
    }

    this.cabinetApi.delete(target.id).subscribe({
      next: () => {
        this.cabinets.update((l) => l.filter((c) => c.id !== target.id));
        if (this.selectedCabinet()?.id === target.id) this.selectedCabinet.set(null);
        this.deleteTarget.set(null);
        this.notifications.success(`Cabinet « ${target.nom} » supprimé.`);
      },
      error: (err) => {
        this.deleteTarget.set(null);
        this.notifications.error(err.error?.message || 'Impossible de supprimer ce cabinet.');
      },
    });
  }
}
