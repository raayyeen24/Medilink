import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AddressMapPicker, AddressSelection } from '../../../shared/components/address-map-picker/address-map-picker';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { Cabinet } from '../../../shared/models';
import { CabinetService } from '../../cabinets/cabinets.service';

@Component({
  selector: 'app-praticien-cabinet',
  imports: [ReactiveFormsModule, Icon, PageHeader, StatusBadge, AddressMapPicker],
  template: `
    <app-page-header
      title="Mon cabinet médical"
      subtitle="Gérez les informations publiques, la localisation GPS et les horaires de votre établissement."
      [breadcrumbs]="[
        { label: 'Tableau de bord', route: '/praticien/dashboard' },
        { label: 'Mon cabinet' }
      ]"
    />

    @if (loading()) {
      <div class="card state-box"><span class="spinner"></span><span>Chargement de votre cabinet...</span></div>
    } @else {
      <div class="grid grid-asymmetric-rev">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">{{ cabinet()?.nom || auth.currentUser()?.cabinetNom || 'Cabinet à configurer' }}</div>
              <div class="card-subtitle">Informations visibles lors de la prise de rendez-vous</div>
            </div>
            <app-status-badge [status]="cabinet()?.statut || 'ACTIF'" />
          </div>
          <div class="cab-info-list">
            <div><app-icon name="building" [size]="15" /> <span>{{ form.controls.type.value }}</span></div>
            <div><app-icon name="map-pin" [size]="15" /> <span>{{ form.controls.adresse.value || 'Adresse non renseignée' }}, {{ form.controls.ville.value }}</span></div>
            <div><app-icon name="phone" [size]="15" /> <span>{{ form.controls.telephone.value || 'Non renseigné' }}</span></div>
            <div><app-icon name="mail" [size]="15" /> <span>{{ form.controls.email.value }}</span></div>
            <div><app-icon name="clock" [size]="15" /> <span>{{ form.controls.horaires.value || 'Horaires non renseignés' }}</span></div>
          </div>
          @if (lat() !== null && lng() !== null) {
            <div class="gps-pill mt-4">
              <app-icon name="map-pin" [size]="14" />
              Coordonnées GPS : {{ lat()!.toFixed(5) }}, {{ lng()!.toFixed(5) }}
            </div>
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Configurer mon cabinet</div>
              <div class="card-subtitle">Enregistrement réel dans PostgreSQL (<code>cabinet_db</code>)</div>
            </div>
          </div>

          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label">Nom du cabinet <span class="req">*</span></label>
                <input class="form-control" formControlName="nom" placeholder="Ex. Cabinet Médical du Lac" />
                @if (invalid('nom')) { <span class="form-error">Nom requis (min 2 caractères).</span> }
              </div>
              <div class="form-field">
                <label class="form-label">Type <span class="req">*</span></label>
                <select class="form-control" formControlName="type">
                  <option value="CABINET">Cabinet médical</option>
                  <option value="CLINIQUE">Clinique</option>
                  <option value="CENTRE_MEDICAL">Centre médical</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Ville <span class="req">*</span></label>
                <input class="form-control" formControlName="ville" placeholder="Ex. Tunis" />
                @if (invalid('ville')) { <span class="form-error">Ville requise.</span> }
              </div>
              <div class="form-field">
                <label class="form-label">Téléphone <span class="req">*</span></label>
                <input class="form-control" formControlName="telephone" placeholder="+216 71 000 000" />
                @if (invalid('telephone')) { <span class="form-error">Téléphone invalide.</span> }
              </div>
              <div class="form-field">
                <label class="form-label">Email de contact <span class="req">*</span></label>
                <input type="email" class="form-control" formControlName="email" />
                @if (invalid('email')) { <span class="form-error">Email invalide.</span> }
              </div>
              <div class="form-field">
                <label class="form-label">Horaires d'ouverture</label>
                <input class="form-control" formControlName="horaires" placeholder="Lun–Sam 08:30 – 18:00" />
              </div>
              <div class="form-field full">
                <label class="form-label">Localisation sur la carte &amp; Adresse exacte <span class="req">*</span></label>
                <app-address-map-picker
                  [initialAddress]="form.controls.adresse.value"
                  [initialLat]="lat()"
                  [initialLng]="lng()"
                  (selectionChange)="onMapPicked($event)"
                />
                @if (invalid('adresse')) { <span class="form-error">L'adresse du cabinet est requise.</span> }
              </div>
              <div class="form-field full">
                <label class="form-label">Spécialités (séparées par virgule)</label>
                <input class="form-control" formControlName="specialitesText" placeholder="Cardiologie, Échographie" />
              </div>
              <div class="form-field full">
                <label class="form-label">Informations utiles aux patients</label>
                <textarea class="form-control" formControlName="description" placeholder="Accès parking, ascenseur, équipements disponibles..."></textarea>
              </div>
            </div>
            <div class="mt-4">
              <button type="submit" class="btn btn-primary" [disabled]="saving() || form.invalid">
                @if (saving()) { <span class="spinner spinner-sm"></span> }
                Enregistrer mon cabinet
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .cab-info-list { display: flex; flex-direction: column; gap: 12px; font-size: 0.88rem; color: var(--ml-text-secondary); }
    .cab-info-list div { display: flex; align-items: flex-start; gap: 10px; }
    .gps-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 8px; background: var(--ml-turquoise-soft); color: var(--ml-turquoise-dark); font-size: 0.78rem; font-weight: 600; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
  `,
})
export class PraticienCabinet implements OnInit {
  readonly auth = inject(AuthService);
  private readonly cabinetApi = inject(CabinetService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly cabinet = signal<Cabinet | null>(null);
  readonly lat = signal<number | null>(null);
  readonly lng = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    nom: [this.auth.currentUser()?.cabinetNom ?? '', [Validators.required, Validators.minLength(2)]],
    type: ['CABINET' as Cabinet['type'], Validators.required],
    adresse: [this.auth.currentUser()?.cabinetAdresse ?? '', Validators.required],
    ville: ['Tunis', Validators.required],
    telephone: [this.auth.currentUser()?.telephone ?? '+216 71 000 000', [Validators.required, Validators.pattern(/^[+0-9\s.-]{8,20}$/)]],
    email: [this.auth.currentUser()?.email ?? '', [Validators.required, Validators.email]],
    horaires: [this.auth.currentUser()?.horairesConsultation ?? 'Lun–Sam 08:30 – 18:00'],
    specialitesText: [this.auth.currentUser()?.specialite ?? 'Médecine générale'],
    description: [''],
  });

  ngOnInit(): void {
    this.loading.set(true);
    this.cabinetApi.getMyCabinet().subscribe({
      next: (cab) => {
        this.loading.set(false);
        if (cab) {
          this.cabinet.set(cab);
          this.lat.set(cab.latitude ?? null);
          this.lng.set(cab.longitude ?? null);
          this.form.patchValue({
            nom: cab.nom,
            type: cab.type,
            adresse: cab.adresse,
            ville: cab.ville,
            telephone: cab.telephone,
            email: cab.email,
            horaires: cab.horaires,
            specialitesText: (cab.specialites ?? []).join(', '),
            description: cab.description ?? '',
          });
        }
      },
      error: () => this.loading.set(false),
    });
  }

  invalid(field: 'nom' | 'ville' | 'adresse' | 'telephone' | 'email'): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.dirty || c.touched);
  }

  onMapPicked(sel: AddressSelection): void {
    this.form.patchValue({ adresse: sel.address });
    this.lat.set(sel.latitude);
    this.lng.set(sel.longitude);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const specialites = v.specialitesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    this.saving.set(true);
    this.cabinetApi
      .saveMyCabinet({
        nom: v.nom.trim(),
        type: v.type,
        adresse: v.adresse.trim(),
        ville: v.ville.trim(),
        telephone: v.telephone.trim(),
        email: v.email.trim(),
        horaires: v.horaires.trim(),
        latitude: this.lat(),
        longitude: this.lng(),
        description: v.description.trim(),
        statut: this.cabinet()?.statut ?? 'ACTIF',
        nbPraticiens: this.cabinet()?.nbPraticiens ?? 1,
        nbLocaux: this.cabinet()?.nbLocaux ?? 1,
        tauxOccupation: this.cabinet()?.tauxOccupation ?? 50,
        specialites,
      })
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.cabinet.set(saved);
          this.notifications.success('Informations de votre cabinet enregistrées.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.message || 'Erreur lors de la sauvegarde du cabinet.');
        },
      });
  }
}
