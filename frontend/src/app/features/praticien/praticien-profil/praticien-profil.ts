import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { IdentiteService } from '../../identite/identite.service';

@Component({
  selector: 'app-praticien-profil',
  imports: [ReactiveFormsModule, Icon, PageHeader, StatusBadge],
  template: `
    <app-page-header
      title="Mon profil professionnel"
      subtitle="Gérez vos informations médicales, votre spécialité, votre cabinet et vos horaires affichés aux patients."
      [breadcrumbs]="[
        { label: 'Tableau de bord', route: '/praticien/dashboard' },
        { label: 'Mon profil professionnel' }
      ]"
    />

    <div class="grid grid-asymmetric-rev">
      <div class="card profile-side">
        @if (photoPreview()) {
          <img [src]="photoPreview()!" alt="Photo professionnelle" class="pro-avatar-img" />
        } @else {
          <span class="avatar avatar-lg" style="width:82px;height:82px;font-size:1.7rem">{{ auth.initials() }}</span>
        }
        <h2 class="mt-3">{{ auth.displayName() }}</h2>
        <p class="text-sm text-muted">{{ form.controls.specialite.value || 'Spécialité non renseignée' }}</p>
        <div class="flex gap-2 mt-3 flex-wrap justify-center">
          <app-status-badge status="MEDECIN" label="Praticien" [dot]="false" />
          <app-status-badge [status]="auth.currentUser()?.statut || 'ACTIF'" />
        </div>
        <div class="divider" style="width:100%"></div>
        <div class="info-list">
          <div><app-icon name="mail" [size]="15" /> {{ auth.currentUser()?.email }}</div>
          <div><app-icon name="phone" [size]="15" /> {{ form.controls.telephone.value || 'Non renseigné' }}</div>
          <div><app-icon name="building" [size]="15" /> {{ form.controls.cabinetNom.value || 'Cabinet non renseigné' }}</div>
          <div><app-icon name="map-pin" [size]="15" /> {{ form.controls.cabinetAdresse.value || 'Adresse non renseignée' }}</div>
          <div><app-icon name="clock" [size]="15" /> {{ form.controls.horairesConsultation.value || 'Horaires non renseignés' }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Fiche professionnelle</div>
            <div class="card-subtitle">Mise à jour persistante via <code>PUT /api/users/me</code></div>
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label">Prénom</label>
              <input class="form-control" formControlName="prenom" placeholder="Ex. Dr. Yassine" />
            </div>
            <div class="form-field">
              <label class="form-label">Nom <span class="req">*</span></label>
              <input class="form-control" formControlName="nom" placeholder="Ex. Mansour" />
              @if (invalid('nom')) { <span class="form-error">Le nom est requis (min 2 caractères).</span> }
            </div>
            <div class="form-field">
              <label class="form-label">Spécialité médicale <span class="req">*</span></label>
              <input class="form-control" formControlName="specialite" placeholder="Ex. Cardiologie" />
              @if (invalid('specialite')) { <span class="form-error">La spécialité est requise.</span> }
            </div>
            <div class="form-field">
              <label class="form-label">Téléphone professionnel</label>
              <input class="form-control" formControlName="telephone" placeholder="+216 71 000 000" />
              @if (invalid('telephone')) { <span class="form-error">Format de téléphone invalide.</span> }
            </div>
            <div class="form-field">
              <label class="form-label">Nom du cabinet</label>
              <input class="form-control" formControlName="cabinetNom" placeholder="Ex. Cabinet Coeur Tunis" />
            </div>
            <div class="form-field">
              <label class="form-label">Adresse du cabinet</label>
              <input class="form-control" formControlName="cabinetAdresse" placeholder="Ex. 14 Av. Habib Bourguiba, Tunis" />
            </div>
            <div class="form-field full">
              <label class="form-label">Horaires de consultation</label>
              <input class="form-control" formControlName="horairesConsultation" placeholder="Lun–Ven 08:30–17:00 · Sam 09:00–13:00" />
            </div>
            <div class="form-field full">
              <label class="form-label">Photo professionnelle (URL ou fichier image)</label>
              <div class="flex gap-2 items-center flex-wrap">
                <input class="form-control flex-1" formControlName="photoUrl" placeholder="https://... ou importez une image ci-contre" />
                <label class="btn btn-secondary btn-sm" style="cursor:pointer">
                  <app-icon name="upload" [size]="14" /> Choisir une photo
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden (change)="onPhotoPicked($event)" />
                </label>
              </div>
            </div>
            <div class="form-field full">
              <label class="form-label">Informations professionnelles &amp; parcours</label>
              <textarea class="form-control" formControlName="bioProfessionnelle" placeholder="Diplômes, expérience hospitalière, actes pratiqués..."></textarea>
            </div>
          </div>
          <div class="mt-4 flex gap-3">
            <button type="submit" class="btn btn-primary" [disabled]="saving() || form.invalid">
              @if (saving()) { <span class="spinner spinner-sm"></span> }
              Enregistrer mon profil professionnel
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: `
    .profile-side { display: flex; flex-direction: column; align-items: center; text-align: center; }
    .pro-avatar-img { width: 88px; height: 88px; border-radius: 50%; object-fit: cover; border: 3px solid var(--ml-turquoise-soft); }
    .justify-center { justify-content: center; }
    .flex-1 { flex: 1; }
    .info-list { width: 100%; display: flex; flex-direction: column; gap: 10px; text-align: left; font-size: 0.85rem; color: var(--ml-text-secondary); }
    .info-list div { display: flex; align-items: flex-start; gap: 9px; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
  `,
})
export class PraticienProfil implements OnInit {
  readonly auth = inject(AuthService);
  private readonly identiteApi = inject(IdentiteService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    prenom: [this.auth.currentUser()?.prenom ?? ''],
    nom: [this.auth.currentUser()?.nom ?? '', [Validators.required, Validators.minLength(2)]],
    specialite: [this.auth.currentUser()?.specialite ?? '', [Validators.required]],
    telephone: [this.auth.currentUser()?.telephone ?? '', [Validators.pattern(/^$|^[+0-9\s.\-()]{8,22}$/)]],
    cabinetNom: [this.auth.currentUser()?.cabinetNom ?? ''],
    cabinetAdresse: [this.auth.currentUser()?.cabinetAdresse ?? ''],
    horairesConsultation: [this.auth.currentUser()?.horairesConsultation ?? ''],
    photoUrl: [this.auth.currentUser()?.photoUrl ?? ''],
    bioProfessionnelle: [this.auth.currentUser()?.bioProfessionnelle ?? ''],
  });

  ngOnInit(): void {
    if (!this.auth.isDemoMode()) {
      this.identiteApi.getMe().subscribe({
        next: (u) => {
          this.auth.setCurrentUser(u);
          this.form.patchValue({
            prenom: u.prenom ?? '',
            nom: u.nom,
            specialite: u.specialite ?? '',
            telephone: u.telephone ?? '',
            cabinetNom: u.cabinetNom ?? '',
            cabinetAdresse: u.cabinetAdresse ?? '',
            horairesConsultation: u.horairesConsultation ?? '',
            photoUrl: u.photoUrl ?? '',
            bioProfessionnelle: u.bioProfessionnelle ?? '',
          });
        },
        error: () => {},
      });
    }
  }

  photoPreview(): string | null {
    const val = this.form.controls.photoUrl.value?.trim();
    return val ? val : null;
  }

  invalid(field: 'nom' | 'specialite' | 'telephone'): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.dirty || c.touched);
  }

  onPhotoPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      this.notifications.warning('Image trop lourde (max 500 Ko).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.form.patchValue({ photoUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.identiteApi
      .updateMe({
        nom: v.nom.trim(),
        prenom: v.prenom.trim() || null,
        telephone: v.telephone.trim() || null,
        specialite: v.specialite.trim() || null,
        cabinetNom: v.cabinetNom.trim() || null,
        cabinetAdresse: v.cabinetAdresse.trim() || null,
        horairesConsultation: v.horairesConsultation.trim() || null,
        photoUrl: v.photoUrl.trim() || null,
        bioProfessionnelle: v.bioProfessionnelle.trim() || null,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.auth.setCurrentUser(updated);
          this.notifications.success('Profil professionnel mis à jour.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.detail || err.error?.message || 'Erreur lors de la sauvegarde.');
        },
      });
  }
}
