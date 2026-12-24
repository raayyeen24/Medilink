import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmationDialog } from '../../../shared/components/confirmation-dialog/confirmation-dialog';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { TarifPraticien } from '../../../shared/models';
import { FacturationService } from '../../facturation/facturation.service';

@Component({
  selector: 'app-praticien-tarifs',
  imports: [FormsModule, ReactiveFormsModule, Icon, PageHeader, StatusBadge, ConfirmationDialog],
  template: `
    <app-page-header
      title="Mes tarifs & prestations"
      subtitle="Définissez vos tarifs réels de consultation. Les factures seront calculées automatiquement côté serveur."
      [breadcrumbs]="[
        { label: 'Espace Praticien', route: '/praticien/dashboard' },
        { label: 'Mes tarifs' }
      ]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadTarifs()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
      <button type="button" class="btn btn-primary" (click)="openCreate()">
        <app-icon name="plus" [size]="16" /> Nouveau tarif
      </button>
    </app-page-header>

    @if (error()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ error() }}</span>
        <button type="button" class="btn btn-secondary btn-sm" (click)="loadTarifs()">Réessayer</button>
      </div>
    }

    @if (loading()) {
      <div class="card state-box"><span class="spinner"></span><span>Chargement de vos tarifs...</span></div>
    } @else if (tarifs().length === 0) {
      <div class="card empty-state">
        <div class="empty-icon"><app-icon name="tag" [size]="26" /></div>
        <h3>Aucun tarif configuré</h3>
        <p class="text-sm text-muted">Ajoutez vos tarifs de consultation (ex. Consultation cabinet, Téléconsultation, Visite à domicile).</p>
        <button type="button" class="btn btn-primary btn-sm mt-2" (click)="openCreate()">Créer un premier tarif</button>
      </div>
    } @else {
      <div class="grid grid-3">
        @for (t of tarifs(); track t.id) {
          <article class="card card-hover tarif-card">
            <div class="flex items-center justify-between gap-2">
              <span class="chip">{{ t.typeConsultation || 'GÉNÉRAL' }}</span>
              <app-status-badge [status]="t.actif ? 'ACTIF' : 'INACTIF'" />
            </div>
            <h3>{{ t.nom }}</h3>
            @if (t.description) {
              <p class="text-sm text-muted">{{ t.description }}</p>
            }
            <div class="price-box">
              <div>
                <small class="text-muted">Montant HT</small>
                <strong>{{ t.montantHT.toFixed(2) }} DT</strong>
              </div>
              <div>
                <small class="text-muted">TVA</small>
                <strong>{{ t.tva }}%</strong>
              </div>
              <div>
                <small class="text-muted">TTC</small>
                <strong class="ttc">{{ (t.montantHT * (1 + t.tva / 100)).toFixed(2) }} DT</strong>
              </div>
            </div>
            <div class="flex gap-2 justify-end mt-2">
              <button type="button" class="btn btn-secondary btn-sm" (click)="openEdit(t)">
                <app-icon name="edit" [size]="14" /> Modifier
              </button>
              <button type="button" class="btn btn-danger-soft btn-sm" (click)="deleteTarget.set(t)">
                <app-icon name="trash" [size]="14" /> Supprimer
              </button>
            </div>
          </article>
        }
      </div>
    }

    @if (modalOpen()) {
      <div class="modal-backdrop" (click)="modalOpen.set(false)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editing() ? 'Modifier le tarif' : 'Nouveau tarif' }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="modalOpen.set(false)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="modal-body form-grid">
              <div class="form-field full">
                <label class="form-label">Nom de la prestation <span class="req">*</span></label>
                <input class="form-control" formControlName="nom" placeholder="Ex. Consultation spécialisée" />
                @if (form.controls.nom.touched && form.controls.nom.invalid) {
                  <small class="text-danger">Nom obligatoire (max 120 caractères).</small>
                }
              </div>
              <div class="form-field">
                <label class="form-label">Type de consultation</label>
                <select class="form-control" formControlName="typeConsultation">
                  <option value="CABINET">Au cabinet</option>
                  <option value="TELECONSULTATION">Téléconsultation</option>
                  <option value="DOMICILE">À domicile</option>
                  <option value="AUTRE">Autre acte</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Statut</label>
                <select class="form-control" formControlName="actif">
                  <option [ngValue]="true">Actif</option>
                  <option [ngValue]="false">Désactivé</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Montant HT (DT) <span class="req">*</span></label>
                <input type="number" step="0.01" min="0.01" class="form-control" formControlName="montantHT" />
                @if (form.controls.montantHT.touched && form.controls.montantHT.invalid) {
                  <small class="text-danger">Le montant HT doit être strictement positif.</small>
                }
              </div>
              <div class="form-field">
                <label class="form-label">TVA (%)</label>
                <input type="number" step="0.5" min="0" max="100" class="form-control" formControlName="tva" />
              </div>
              <div class="form-field full">
                <label class="form-label">Description</label>
                <textarea class="form-control" rows="2" formControlName="description" placeholder="Détails inclus dans cette prestation..."></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="modalOpen.set(false)" [disabled]="saving()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving() || form.invalid">
                @if (saving()) { <span class="spinner spinner-sm"></span> }
                {{ editing() ? 'Enregistrer' : 'Créer le tarif' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="deleteTarget() !== null"
      title="Supprimer ce tarif"
      [message]="'Voulez-vous supprimer le tarif « ' + (deleteTarget()?.nom ?? '') + ' » ?'"
      confirmLabel="Supprimer"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    />
  `,
  styles: `
    .flex-1 { flex: 1; }
    .justify-end { justify-content: flex-end; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .tarif-card { display: flex; flex-direction: column; gap: 10px; }
    .price-box {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
      background: var(--ml-surface-alt); border-radius: 10px; padding: 10px; text-align: center;
    }
    .price-box small { display: block; font-size: 0.72rem; }
    .price-box strong { font-size: 0.96rem; color: var(--ml-navy); }
    .price-box strong.ttc { color: var(--ml-turquoise-dark, #0f766e); }
  `,
})
export class PraticienTarifs implements OnInit {
  private readonly api = inject(FacturationService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly tarifs = signal<TarifPraticien[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly modalOpen = signal(false);
  readonly editing = signal<TarifPraticien | null>(null);
  readonly deleteTarget = signal<TarifPraticien | null>(null);

  readonly form = this.fb.nonNullable.group({
    nom: ['', [Validators.required, Validators.maxLength(120)]],
    typeConsultation: ['CABINET'],
    description: [''],
    montantHT: [60, [Validators.required, Validators.min(0.01)]],
    tva: [7, [Validators.required, Validators.min(0), Validators.max(100)]],
    actif: [true],
  });

  ngOnInit(): void {
    this.loadTarifs();
  }

  loadTarifs(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.listTarifs().subscribe({
      next: (list) => {
        this.tarifs.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message || 'Impossible de charger vos tarifs.');
      },
    });
  }

  openCreate(): void {
    this.editing.set(null);
    this.form.reset({
      nom: '',
      typeConsultation: 'CABINET',
      description: '',
      montantHT: 60,
      tva: 7,
      actif: true,
    });
    this.modalOpen.set(true);
  }

  openEdit(t: TarifPraticien): void {
    this.editing.set(t);
    this.form.reset({
      nom: t.nom,
      typeConsultation: t.typeConsultation ?? 'CABINET',
      description: t.description ?? '',
      montantHT: t.montantHT,
      tva: t.tva,
      actif: t.actif,
    });
    this.modalOpen.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const editing = this.editing();
    const payload: Partial<TarifPraticien> = {
      nom: v.nom.trim(),
      typeConsultation: v.typeConsultation,
      description: v.description.trim() || undefined,
      montantHT: Number(v.montantHT),
      tva: Number(v.tva),
      actif: v.actif,
    };

    this.saving.set(true);
    const req$ = editing ? this.api.updateTarif(editing.id, payload) : this.api.createTarif(payload);
    req$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (editing) {
          this.tarifs.update((l) => l.map((x) => (x.id === saved.id ? saved : x)));
          this.notifications.success('Tarif mis à jour.');
        } else {
          this.tarifs.update((l) => [...l, saved]);
          this.notifications.success('Tarif créé.');
        }
        this.modalOpen.set(false);
      },
      error: (err) => {
        this.saving.set(false);
        this.notifications.error(err.error?.message || 'Erreur lors de la sauvegarde du tarif.');
      },
    });
  }

  confirmDelete(): void {
    const t = this.deleteTarget();
    if (!t) return;
    this.api.deleteTarif(t.id).subscribe({
      next: () => {
        this.tarifs.update((l) => l.filter((x) => x.id !== t.id));
        this.deleteTarget.set(null);
        this.notifications.success('Tarif supprimé.');
      },
      error: (err) => {
        this.deleteTarget.set(null);
        this.notifications.error(err.error?.message || 'Impossible de supprimer ce tarif.');
      },
    });
  }
}
