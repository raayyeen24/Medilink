import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import {
  DisponibilitePraticien,
  IndisponibilitePraticien,
  SlotsDayResponse,
} from '../../../shared/models';
import { RendezvousService } from '../../rendezvous/rendezvous.service';

@Component({
  selector: 'app-praticien-disponibilites',
  imports: [FormsModule, ReactiveFormsModule, Icon, PageHeader, StatusBadge],
  template: `
    <app-page-header
      title="Mes disponibilités &amp; congés"
      subtitle="Définissez vos jours de consultation, pauses, durées et journées bloquées dans PostgreSQL."
      [breadcrumbs]="[
        { label: 'Tableau de bord', route: '/praticien/dashboard' },
        { label: 'Mes disponibilités' }
      ]"
    >
      <button type="button" class="btn btn-primary" (click)="saveSchedule()" [disabled]="saving()">
        @if (saving()) { <span class="spinner spinner-sm"></span> } @else { <app-icon name="check" [size]="16" /> }
        Enregistrer le planning hebdomadaire
      </button>
    </app-page-header>

    @if (errorMsg()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span>{{ errorMsg() }}</span>
      </div>
    }

    <div class="card mb-4">
      <div class="card-header">
        <div>
          <div class="card-title">Horaires hebdomadaires de consultation</div>
          <div class="card-subtitle">Les patients ne pourront réserver que dans ces plages actives (hors pauses).</div>
        </div>
      </div>

      @if (loading()) {
        <div class="state-box"><span class="spinner"></span><span>Chargement de vos disponibilités...</span></div>
      } @else {
        <div class="table-wrap">
          <table class="ml-table">
            <thead>
              <tr>
                <th>Jour</th>
                <th>Ouvert</th>
                <th>Début</th>
                <th>Fin</th>
                <th>Pause début</th>
                <th>Pause fin</th>
                <th>Durée créneau</th>
                <th>Mode</th>
              </tr>
            </thead>
            <tbody>
              @for (r of regles(); track r.jourSemaine) {
                <tr [class.row-off]="!r.actif">
                  <td class="fw-600">{{ r.jourSemaine }}</td>
                  <td>
                    <input type="checkbox" [(ngModel)]="r.actif" [attr.aria-label]="'Activer ' + r.jourSemaine" />
                  </td>
                  <td><input type="time" class="form-control form-sm" [(ngModel)]="r.debut" [disabled]="!r.actif" /></td>
                  <td><input type="time" class="form-control form-sm" [(ngModel)]="r.fin" [disabled]="!r.actif" /></td>
                  <td><input type="time" class="form-control form-sm" [(ngModel)]="r.pauseDebut" [disabled]="!r.actif" /></td>
                  <td><input type="time" class="form-control form-sm" [(ngModel)]="r.pauseFin" [disabled]="!r.actif" /></td>
                  <td>
                    <select class="filter-select" [(ngModel)]="r.dureeMinutes" [disabled]="!r.actif">
                      <option [ngValue]="20">20 min</option>
                      <option [ngValue]="30">30 min</option>
                      <option [ngValue]="45">45 min</option>
                      <option [ngValue]="60">60 min</option>
                    </select>
                  </td>
                  <td>
                    <select class="filter-select" [(ngModel)]="r.type" [disabled]="!r.actif">
                      <option value="CABINET">Cabinet</option>
                      <option value="TELECONSULTATION">Téléconsultation</option>
                      <option value="DOMICILE">À domicile</option>
                    </select>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <div class="grid grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Bloquer des journées / Déclarer un congé</div>
            <div class="card-subtitle">Aucune réservation patient ne sera autorisée sur ces périodes.</div>
          </div>
        </div>

        <form [formGroup]="indispoForm" (ngSubmit)="addIndispo()" class="form-grid mb-4">
          <div class="form-field">
            <label class="form-label">Type <span class="req">*</span></label>
            <select class="form-control" formControlName="type">
              <option value="CONGE">Congé</option>
              <option value="BLOCAGE">Journée / Créneau bloqué</option>
              <option value="PAUSE_EXCEPTIONNELLE">Pause exceptionnelle</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Portée</label>
            <label class="checkbox-inline">
              <input type="checkbox" formControlName="journeeEntiere" />
              <span>Journée(s) entière(s)</span>
            </label>
          </div>
          <div class="form-field">
            <label class="form-label">Date début <span class="req">*</span></label>
            <input type="date" class="form-control" formControlName="dateDebut" />
          </div>
          <div class="form-field">
            <label class="form-label">Date fin <span class="req">*</span></label>
            <input type="date" class="form-control" formControlName="dateFin" />
          </div>
          @if (!indispoForm.controls.journeeEntiere.value) {
            <div class="form-field">
              <label class="form-label">Heure début <span class="req">*</span></label>
              <input type="time" class="form-control" formControlName="heureDebut" />
            </div>
            <div class="form-field">
              <label class="form-label">Heure fin <span class="req">*</span></label>
              <input type="time" class="form-control" formControlName="heureFin" />
            </div>
          }
          <div class="form-field full">
            <label class="form-label">Motif</label>
            <input class="form-control" formControlName="motif" placeholder="Ex. Congé annuel, congrès médical..." />
          </div>
          <div class="form-field full">
            <button type="submit" class="btn btn-violet" [disabled]="addingIndispo() || indispoForm.invalid">
              @if (addingIndispo()) { <span class="spinner spinner-sm"></span> }
              Ajouter l'indisponibilité
            </button>
          </div>
        </form>

        @if (indispos().length === 0) {
          <p class="text-sm text-muted">Aucune journée bloquée ou congé planifié.</p>
        } @else {
          <div class="indispo-list">
            @for (ind of indispos(); track ind.id) {
              <div class="indispo-item">
                <div>
                  <div class="flex items-center gap-2">
                    <app-status-badge [status]="ind.type === 'CONGE' ? 'MAINTENANCE' : 'OCCUPE'" [label]="ind.type" [dot]="false" />
                    <strong>{{ ind.dateDebut }} @if (ind.dateFin !== ind.dateDebut) { → {{ ind.dateFin }} }</strong>
                  </div>
                  <div class="text-xs text-muted mt-1">
                    {{ ind.journeeEntiere ? 'Toute la journée' : ind.heureDebut + ' – ' + ind.heureFin }}
                    @if (ind.motif) { · {{ ind.motif }} }
                  </div>
                </div>
                <button type="button" class="btn btn-ghost btn-icon btn-sm" style="color:var(--ml-danger)" (click)="removeIndispo(ind.id)" title="Supprimer">
                  <app-icon name="trash" [size]="15" />
                </button>
              </div>
            }
          </div>
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Aperçu des créneaux d'une date</div>
            <div class="card-subtitle">Vérifiez les créneaux libres et déjà réservés vus par vos patients.</div>
          </div>
        </div>
        <div class="flex items-center gap-2 mb-3">
          <input type="date" class="form-control" style="max-width:200px" [ngModel]="previewDate()" (ngModelChange)="loadSlotsPreview($event)" />
          <button type="button" class="btn btn-secondary btn-sm" (click)="loadSlotsPreview(previewDate())">Vérifier</button>
        </div>

        @if (slotsPreview(); as sp) {
          @if (!sp.disponible && sp.slots.length === 0) {
            <div class="alert alert-warning">
              <app-icon name="info" [size]="16" />
              <span>{{ sp.raison || 'Indisponible à cette date.' }}</span>
            </div>
          } @else {
            <div class="slots-grid">
              @for (s of sp.slots; track s.heure) {
                <div class="slot-chip" [class]="'slot-' + s.statut">
                  <strong>{{ s.heure }}</strong>
                  <span>{{ s.statut }}</span>
                </div>
              }
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: `
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 32px; color: var(--ml-text-muted); }
    .form-sm { padding: 6px 8px; font-size: 0.82rem; min-width: 105px; }
    .row-off { opacity: 0.58; }
    .checkbox-inline { display: inline-flex; align-items: center; gap: 8px; padding-top: 8px; font-size: 0.88rem; cursor: pointer; }
    .indispo-list { display: flex; flex-direction: column; gap: 8px; }
    .indispo-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--ml-border); background: var(--ml-surface-alt); }
    .mt-1 { margin-top: 3px; }
    .slots-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; }
    .slot-chip { padding: 8px; border-radius: 9px; border: 1px solid var(--ml-border); text-align: center; display: flex; flex-direction: column; gap: 2px; font-size: 0.78rem; }
    .slot-LIBRE { background: var(--ml-success-soft); border-color: #b7ebd9; color: #097254; }
    .slot-RESERVE { background: var(--ml-info-soft); border-color: #c2dcf9; color: #1d57a8; }
    .slot-PAUSE { background: #f1f5f9; color: #64748b; }
    .slot-BLOQUE { background: var(--ml-danger-soft); color: #a12c36; }
  `,
})
export class PraticienDisponibilites implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly addingIndispo = signal(false);
  readonly errorMsg = signal('');
  readonly regles = signal<DisponibilitePraticien[]>([]);
  readonly indispos = signal<IndisponibilitePraticien[]>([]);
  readonly previewDate = signal(new Date().toISOString().slice(0, 10));
  readonly slotsPreview = signal<SlotsDayResponse | null>(null);

  readonly indispoForm = this.fb.nonNullable.group({
    type: ['CONGE' as IndisponibilitePraticien['type'], Validators.required],
    journeeEntiere: [true],
    dateDebut: [new Date().toISOString().slice(0, 10), Validators.required],
    dateFin: [new Date().toISOString().slice(0, 10), Validators.required],
    heureDebut: ['09:00'],
    heureFin: ['12:00'],
    motif: [''],
  });

  ngOnInit(): void {
    this.loadDisponibilites();
    this.loadSlotsPreview(this.previewDate());
  }

  loadDisponibilites(): void {
    this.loading.set(true);
    this.errorMsg.set('');
    this.rdvApi.getMyDisponibilites().subscribe({
      next: (res) => {
        this.regles.set(res.regles);
        this.indispos.set(res.indisponibilites);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Impossible de charger vos disponibilités.');
      },
    });
  }

  saveSchedule(): void {
    this.saving.set(true);
    this.errorMsg.set('');
    this.rdvApi.saveMyDisponibilites(this.regles()).subscribe({
      next: (saved) => {
        this.regles.set(saved);
        this.saving.set(false);
        this.notifications.success('Planning hebdomadaire enregistré dans PostgreSQL.');
        this.loadSlotsPreview(this.previewDate());
      },
      error: (err) => {
        this.saving.set(false);
        const msg = err.error?.message || 'Erreur lors de la sauvegarde du planning.';
        this.errorMsg.set(msg);
        this.notifications.error(msg);
      },
    });
  }

  addIndispo(): void {
    if (this.indispoForm.invalid) return;
    const v = this.indispoForm.getRawValue();
    this.addingIndispo.set(true);
    this.rdvApi
      .addIndisponibilite({
        dateDebut: v.dateDebut,
        dateFin: v.dateFin,
        journeeEntiere: v.journeeEntiere,
        heureDebut: v.journeeEntiere ? null : v.heureDebut,
        heureFin: v.journeeEntiere ? null : v.heureFin,
        type: v.type,
        motif: v.motif.trim() || null,
      })
      .subscribe({
        next: (created) => {
          this.addingIndispo.set(false);
          this.indispos.update((l) => [...l, created]);
          this.indispoForm.patchValue({ motif: '' });
          this.notifications.success('Indisponibilité ajoutée.');
          this.loadSlotsPreview(this.previewDate());
        },
        error: (err) => {
          this.addingIndispo.set(false);
          this.notifications.error(err.error?.message || "Impossible d'ajouter cette indisponibilité.");
        },
      });
  }

  removeIndispo(id: string): void {
    this.rdvApi.deleteIndisponibilite(id).subscribe({
      next: () => {
        this.indispos.update((l) => l.filter((i) => i.id !== id));
        this.notifications.success('Indisponibilité supprimée.');
        this.loadSlotsPreview(this.previewDate());
      },
      error: (err) => this.notifications.error(err.error?.message || 'Erreur lors de la suppression.'),
    });
  }

  loadSlotsPreview(date: string): void {
    this.previewDate.set(date);
    const myId = this.auth.currentUser()?.id;
    if (!myId || !date) return;
    this.rdvApi.getAvailableSlots(myId, date).subscribe({
      next: (res) => this.slotsPreview.set(res),
      error: () => this.slotsPreview.set(null),
    });
  }
}
