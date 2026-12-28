import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import { DataTable, TableColumn } from '../../shared/components/data-table/data-table';
import { ConfirmationDialog } from '../../shared/components/confirmation-dialog/confirmation-dialog';
import { AddressMapPicker, AddressSelection } from '../../shared/components/address-map-picker/address-map-picker';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { CnamConfig, DisponibilitePraticien, IndisponibilitePraticien, MedecinPublic, RendezVous, SlotsDayResponse, StatutRendezVous, TarifPraticien, TypeConsultation } from '../../shared/models';
import { FacturationService } from '../facturation/facturation.service';
import { IdentiteService } from '../identite/identite.service';
import { CreneauOccupe, RendezvousService } from './rendezvous.service';

@Component({
  selector: 'app-rendezvous',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Icon,
    PageHeader,
    StatCard,
    SearchBar,
    StatusBadge,
    DataTable,
    ConfirmationDialog,
    AddressMapPicker,
  ],
  template: `
    <app-page-header
      title="Rendez-vous"
      subtitle="Recherchez un médecin inscrit, consultez ses informations et réservez votre créneau."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Rendez-vous' }]"
    >
      <button type="button" class="btn btn-primary" (click)="openBooking()">
        <app-icon name="plus" [size]="17" />
        Nouveau rendez-vous
      </button>
    </app-page-header>

    @if (errorRdv()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span>{{ errorRdv() }}</span>
        <button type="button" class="btn btn-sm btn-secondary" (click)="loadRendezVous()">Réessayer</button>
      </div>
    }

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Total rendez-vous" [value]="allRdv().length" icon="calendar" tone="navy" />
      <app-stat-card label="Confirmés" [value]="countStatut('CONFIRME')" icon="check-circle" tone="success" />
      <app-stat-card label="En attente" [value]="countStatut('EN_ATTENTE')" icon="clock" tone="warning" />
      <app-stat-card label="Médecins inscrits" [value]="medecins().length" icon="stethoscope" tone="violet" />
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'liste'" (click)="activeTab.set('liste')">
            <app-icon name="list" [size]="15" /> Mes rendez-vous
          </button>
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'medecins'" (click)="activeTab.set('medecins')">
            <app-icon name="stethoscope" [size]="15" /> Médecins ({{ filteredMedecins().length }})
          </button>
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'calendrier'" (click)="activeTab.set('calendrier')">
            <app-icon name="calendar" [size]="15" /> Calendrier
          </button>
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'disponibilites'" (click)="activeTab.set('disponibilites')">
            <app-icon name="clock" [size]="15" /> Disponibilités
          </button>
        </div>

        @if (activeTab() === 'liste') {
          <div class="toolbar-group">
            <app-search-bar [(value)]="search" placeholder="Patient, médecin, motif..." />
            <select class="filter-select" [ngModel]="statutFilter()" (ngModelChange)="statutFilter.set($event); page.set(1)">
              <option value="">Tous statuts</option>
              <option value="CONFIRME">Confirmé</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="REFUSE">Refusé</option>
              <option value="TERMINE">Terminé</option>
              <option value="ANNULE">Annulé</option>
            </select>
            <input type="date" class="filter-select" [ngModel]="dateFilter()" (ngModelChange)="dateFilter.set($event); page.set(1)" aria-label="Filtrer par date" />
          </div>
        }

        @if (activeTab() === 'medecins') {
          <div class="toolbar-group">
            <app-search-bar [(value)]="medecinSearch" placeholder="Rechercher un médecin par nom..." />
            <select class="filter-select" [ngModel]="specialiteFilter()" (ngModelChange)="specialiteFilter.set($event)">
              <option value="">Toutes spécialités</option>
              @for (sp of availableSpecialites(); track sp) {
                <option [value]="sp">{{ sp }}</option>
              }
            </select>
          </div>
        }
      </div>

      @if (activeTab() === 'liste') {
        @if (loadingRdv()) {
          <div class="state-box">
            <span class="spinner"></span>
            <span>Chargement des rendez-vous...</span>
          </div>
        } @else {
          <app-data-table
            [columns]="columns"
            [totalItems]="filteredRdv().length"
            [pageSize]="6"
            [(page)]="page"
            emptyTitle="Aucun rendez-vous trouvé"
            emptyMessage="Essayez d’autres filtres ou réservez un nouveau rendez-vous avec un médecin inscrit."
          >
            @for (rdv of pagedRdv(); track rdv.id) {
              <tr>
                <td>
                  <div class="fw-600">{{ rdv.date }}</div>
                  <div class="text-xs text-muted">{{ rdv.heure }} · {{ rdv.dureeMinutes }} min</div>
                </td>
                <td>
                  <div class="fw-600">{{ rdv.patientNom }}</div>
                  <div class="text-xs text-muted">{{ rdv.id }}</div>
                </td>
                <td>
                  <div class="fw-600">{{ rdv.praticienNom }}</div>
                  <div class="text-xs text-muted">{{ rdv.specialite }}</div>
                </td>
                <td>
                  <app-status-badge [status]="rdv.type" [dot]="false" />
                  <div class="text-xs text-muted mt-1">{{ rdv.type === 'DOMICILE' ? (rdv.adresseDomicile || 'Adresse à préciser') : rdv.cabinetNom }}</div>
                </td>
                <td><app-status-badge [status]="rdv.statut" /></td>
                <td style="text-align:right">
                  <div class="flex gap-2 justify-end">
                    <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedRdv.set(rdv)" title="Voir les détails">
                      <app-icon name="eye" [size]="16" />
                    </button>
                    @if (canEdit(rdv)) {
                      <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="openEdit(rdv)" title="Modifier">
                        <app-icon name="edit" [size]="16" />
                      </button>
                    }
                    @if (canDecide(rdv)) {
                      <button
                        type="button"
                        class="btn btn-ghost btn-icon btn-sm"
                        style="color:var(--ml-success)"
                        [disabled]="decidingId() === rdv.id"
                        (click)="accepterRdv(rdv)"
                        title="Accepter"
                      >
                        <app-icon name="check" [size]="16" />
                      </button>
                      <button
                        type="button"
                        class="btn btn-ghost btn-icon btn-sm"
                        style="color:var(--ml-danger)"
                        [disabled]="decidingId() === rdv.id"
                        (click)="refuseTarget.set(rdv)"
                        title="Refuser"
                      >
                        <app-icon name="x" [size]="16" />
                      </button>
                    }
                    @if (canCancel(rdv)) {
                      <button type="button" class="btn btn-ghost btn-icon btn-sm" style="color:var(--ml-danger)" (click)="updateStatut(rdv, 'ANNULE')" title="Annuler">
                        <app-icon name="x" [size]="16" />
                      </button>
                    }
                  </div>
                </td>
              </tr>
            }
          </app-data-table>
        }
      }

      @if (activeTab() === 'medecins') {
        @if (loadingMedecins()) {
          <div class="state-box">
            <span class="spinner"></span>
            <span>Chargement des médecins inscrits...</span>
          </div>
        } @else if (errorMedecins()) {
          <div class="alert alert-danger">
            <app-icon name="alert" [size]="18" />
            <span>{{ errorMedecins() }}</span>
            <button type="button" class="btn btn-sm btn-secondary" (click)="loadMedecins()">Réessayer</button>
          </div>
        } @else if (filteredMedecins().length === 0) {
          <div class="state-box">
            <app-icon name="stethoscope" [size]="28" />
            <strong>Aucun médecin disponible</strong>
            <p class="text-sm text-muted">
              {{ medecins().length === 0
                ? 'Aucun médecin actif n’est encore inscrit sur MediLink.'
                : 'Aucun médecin ne correspond à vos critères de recherche.' }}
            </p>
          </div>
        } @else {
          <div class="grid grid-3">
            @for (m of filteredMedecins(); track m.id) {
              <div class="med-card">
                <div class="med-head">
                  <span class="avatar avatar-md">{{ medecinInitials(m) }}</span>
                  <div class="min-w-0 flex-1">
                    <div class="fw-700 truncate">{{ formatMedecinName(m) }}</div>
                    <div class="text-xs text-muted">{{ m.specialite || 'Médecine générale' }}</div>
                  </div>
                  <app-status-badge [status]="m.statut || 'ACTIF'" />
                </div>
                <div class="med-meta">
                  <div><app-icon name="building" [size]="14" /> <span>{{ m.cabinetNom || 'Cabinet non renseigné' }}</span></div>
                  <div><app-icon name="phone" [size]="14" /> <span>{{ m.telephone || 'Téléphone non renseigné' }}</span></div>
                  <div class="med-tarif-row">
                    <app-icon name="tag" [size]="14" />
                    @if (loadingTarifsFor(m.id)) {
                      <span class="text-xs text-muted">Chargement des tarifs...</span>
                    } @else if (tarifsFor(m.id).length === 0) {
                      <span class="text-xs text-muted">Tarif non renseigné</span>
                    } @else {
                      <div class="med-tarif-chips">
                        @for (t of tarifsFor(m.id); track t.id) {
                          <span class="tarif-chip" [title]="t.nom + ' (' + formatTtc(t) + ' TND TTC)'">
                            {{ typeLabel(t.typeConsultation) }} : <strong>{{ formatTtc(t) }} TND</strong>
                          </span>
                        }
                      </div>
                    }
                  </div>
                </div>
                <button type="button" class="btn btn-primary btn-sm w-full" (click)="openBooking(m)">
                  <app-icon name="calendar" [size]="15" />
                  Prendre rendez-vous
                </button>
              </div>
            }
          </div>
        }
      }

      @if (activeTab() === 'calendrier') {
        <div class="cal-head">
          <div class="flex items-center gap-2">
            <button type="button" class="btn btn-secondary btn-sm" (click)="shiftCalMonth(-1)">
              <app-icon name="chevron-left" [size]="15" />
            </button>
            <h3 style="text-transform:capitalize">{{ calTitle() }}</h3>
            <button type="button" class="btn btn-secondary btn-sm" (click)="shiftCalMonth(1)">
              <app-icon name="chevron-right" [size]="15" />
            </button>
          </div>
          <span class="text-sm text-muted">{{ allRdv().length }} rendez-vous planifiés</span>
        </div>
        <div class="cal-grid">
          @for (d of weekDays; track d) {
            <div class="cal-dow">{{ d }}</div>
          }
          @for (cell of calendarDays(); track cell.key) {
            <div class="cal-cell" [class.empty]="!cell.day" [class.today]="cell.date === todayIso">
              @if (cell.day) {
                <div class="cal-num">{{ cell.day }}</div>
                <div class="cal-events">
                  @for (ev of cell.events; track ev.id) {
                    <button type="button" class="cal-ev" [class]="'ev-' + ev.statut" (click)="selectedRdv.set(ev)">
                      <strong>{{ ev.heure }}</strong> {{ ev.patientNom }}
                    </button>
                  }
                </div>
              }
            </div>
          }
        </div>
      }

      @if (activeTab() === 'disponibilites') {
        <div class="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div>
            <h3>Créneaux hebdomadaires du praticien</h3>
            <p class="text-sm text-muted">
              {{ auth.isDemoMode() ? 'Mode aperçu : activez ou désactivez les plages horaires.' : 'Consultez les horaires réels de consultation du médecin sélectionné.' }}
            </p>
          </div>
          @if (!auth.isDemoMode() && medecins().length > 0) {
            <select
              class="filter-select"
              [ngModel]="dispoMedecinId()"
              (ngModelChange)="onDispoMedecinChange($event)"
              aria-label="Choisir un médecin"
            >
              @for (m of medecins(); track m.id) {
                <option [ngValue]="m.id">{{ formatMedecinName(m) }} — {{ m.specialite || 'Médecine générale' }}</option>
              }
            </select>
          }
        </div>
        @if (loadingDispos()) {
          <div class="state-box"><span class="spinner"></span><span>Chargement des disponibilités...</span></div>
        } @else {
          <div class="grid grid-3">
            @for (d of displayedDisponibilites(); track d.jourSemaine) {
              <div class="dispo-card" [class.inactive]="!d.actif">
                <div class="flex items-center justify-between">
                  <strong>{{ d.jourSemaine }}</strong>
                  @if (auth.isDemoMode()) {
                    <label class="switch">
                      <input type="checkbox" [checked]="d.actif" (change)="toggleDispo(d.id)" />
                      <span>{{ d.actif ? 'Actif' : 'Inactif' }}</span>
                    </label>
                  } @else {
                    <app-status-badge [status]="d.actif ? 'ACTIF' : 'INACTIF'" [dot]="false" />
                  }
                </div>
                <div class="dispo-hours">
                  <app-icon name="clock" [size]="15" />
                  {{ d.actif ? d.debut + ' — ' + d.fin : 'Fermé' }}
                  @if (d.actif && d.pauseDebut && d.pauseFin) {
                    <span class="text-xs text-muted">(pause {{ d.pauseDebut }}–{{ d.pauseFin }})</span>
                  }
                </div>
                <app-status-badge [status]="d.type" [dot]="false" />
              </div>
            }
          </div>
        }
      }
    </div>

    <!-- Détails RDV -->
    @if (selectedRdv(); as r) {
      <div class="modal-backdrop" (click)="selectedRdv.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>Rendez-vous {{ r.id }}</h3>
              <span class="text-xs text-muted">{{ r.date }} à {{ r.heure }} ({{ r.dureeMinutes }} min)</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedRdv.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <div class="flex gap-2 mb-4">
              <app-status-badge [status]="r.statut" />
              <app-status-badge [status]="r.type" [dot]="false" />
            </div>
            <div class="detail-grid">
              <div><small>Patient</small><strong>{{ r.patientNom }}</strong></div>
              <div><small>Médecin</small><strong>{{ r.praticienNom }}</strong></div>
              <div><small>Spécialité</small><strong>{{ r.specialite }}</strong></div>
              <div><small>Établissement</small><strong>{{ r.cabinetNom }}</strong></div>
              <div class="full"><small>Motif</small><strong>{{ r.motif }}</strong></div>
              @if (r.type === 'DOMICILE') {
                <div class="full">
                  <small>Adresse à domicile</small>
                  <strong>{{ r.adresseDomicile || 'Non précisée' }}</strong>
                  @if (r.latitude != null && r.longitude != null) {
                    <div class="text-xs text-muted">GPS : {{ r.latitude.toFixed(5) }}, {{ r.longitude.toFixed(5) }}</div>
                  }
                </div>
              }
            </div>
          </div>
          <div class="modal-footer">
            @if (canDecide(r)) {
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="decidingId() === r.id"
                (click)="accepterRdv(r); selectedRdv.set(null)"
              >
                <app-icon name="check" [size]="15" /> Accepter
              </button>
              <button
                type="button"
                class="btn btn-danger-soft"
                [disabled]="decidingId() === r.id"
                (click)="refuseTarget.set(r); selectedRdv.set(null)"
              >
                <app-icon name="x" [size]="15" /> Refuser
              </button>
            }
            @if (canCancel(r)) {
              <button type="button" class="btn btn-danger-soft" (click)="updateStatut(r, 'ANNULE'); selectedRdv.set(null)">Annuler le RDV</button>
            }
            <button type="button" class="btn btn-secondary" (click)="selectedRdv.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <!-- Réservation / Modification -->
    @if (bookingOpen()) {
      <div class="modal-backdrop" (click)="closeBooking()">
        <div class="modal-panel modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editingRdv() ? 'Modifier le rendez-vous ' + editingRdv()!.id : 'Réserver un rendez-vous' }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="closeBooking()">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="form" (ngSubmit)="submitBooking()">
            <div class="modal-body">
              @if (bookingError()) {
                <div class="alert alert-danger mb-3">
                  <app-icon name="alert" [size]="18" />
                  <span>{{ bookingError() }}</span>
                </div>
              }

              @if (loadingMedecins()) {
                <div class="state-box mb-3">
                  <span class="spinner spinner-sm"></span>
                  <span>Chargement des médecins disponibles...</span>
                </div>
              } @else if (errorMedecins()) {
                <div class="alert alert-danger mb-3">
                  <app-icon name="alert" [size]="18" />
                  <span>{{ errorMedecins() }}</span>
                  <button type="button" class="btn btn-sm btn-secondary" (click)="loadMedecins()">Réessayer</button>
                </div>
              } @else if (medecins().length === 0) {
                <div class="alert alert-warning mb-3">
                  <app-icon name="info" [size]="18" />
                  <span>Aucun médecin inscrit et actif n’est disponible pour le moment.</span>
                </div>
              } @else {
                <div class="booking-filter-bar mb-3">
                  <input
                    type="text"
                    class="form-control"
                    [ngModel]="medecinSearch()"
                    [ngModelOptions]="{ standalone: true }"
                    (ngModelChange)="medecinSearch.set($event)"
                    placeholder="Rechercher un médecin par nom..."
                  />
                  <select
                    class="form-control"
                    [ngModel]="specialiteFilter()"
                    [ngModelOptions]="{ standalone: true }"
                    (ngModelChange)="specialiteFilter.set($event)"
                  >
                    <option value="">Toutes spécialités</option>
                    @for (sp of availableSpecialites(); track sp) {
                      <option [value]="sp">{{ sp }}</option>
                    }
                  </select>
                </div>
              }

              <div class="form-grid">
                <div class="form-field">
                  <label class="form-label">Patient <span class="req">*</span></label>
                  <input class="form-control" formControlName="patientNom" placeholder="Nom du patient" />
                </div>

                <div class="form-field">
                  <label class="form-label">Médecin <span class="req">*</span></label>
                  <select
                    class="form-control"
                    formControlName="praticienId"
                    (change)="onPraticienOrDateChange()"
                  >
                    <option [ngValue]="0" disabled>Sélectionnez un médecin</option>
                    @for (m of filteredMedecins(); track m.id) {
                      <option [ngValue]="m.id">
                        {{ formatMedecinName(m) }} — {{ m.specialite || 'Médecine générale' }}
                      </option>
                    }
                  </select>
                  @if (filteredMedecins().length === 0 && medecins().length > 0) {
                    <span class="form-hint">Aucun médecin ne correspond aux filtres ci-dessus.</span>
                  }
                </div>

                @if (selectedBookingMedecin(); as doc) {
                  <div class="form-field full">
                    <div class="selected-doc-card">
                      <div>
                        <strong>{{ formatMedecinName(doc) }}</strong>
                        <span class="text-xs text-muted"> · {{ doc.specialite || 'Médecine générale' }}</span>
                      </div>
                      <div class="text-xs text-muted">
                        Cabinet : {{ doc.cabinetNom || 'Non renseigné' }} · Tél : {{ doc.telephone || 'Non renseigné' }}
                      </div>
                    </div>
                  </div>
                  <div class="form-field full">
                    <div class="tarif-summary-box">
                      <div class="flex items-center justify-between gap-2 mb-1">
                        <strong class="text-sm" style="color:var(--ml-navy)">
                          <app-icon name="tag" [size]="14" /> Tarif de la consultation ({{ typeLabel(form.controls.type.value) }})
                        </strong>
                        @if (matchingBookingTarif(); as mt) {
                          <span class="tarif-total-pill">{{ formatTtc(mt) }} TND TTC</span>
                        } @else if (loadingTarifsFor(doc.id)) {
                          <span class="text-xs text-muted">Chargement...</span>
                        } @else {
                          <span class="text-xs text-muted">Tarif non renseigné</span>
                        }
                      </div>
                      @if (matchingBookingTarif(); as mt) {
                        <div class="text-xs text-secondary">
                          {{ mt.nom }} — HT : {{ mt.montantHT.toFixed(2) }} TND · TVA : {{ mt.tva }}% · Total TTC : <strong>{{ formatTtc(mt) }} TND</strong>
                        </div>
                        @if (cnamConfig(); as cfg) {
                          @if (cfg.tauxRemboursement > 0) {
                            <div class="tarif-cnam-note">
                              Si affilié CNAM (taux configuré : <strong>{{ cfg.tauxRemboursement.toFixed(2) }}%</strong>) :
                              part CNAM estimée <strong>{{ estimateCnam(mt, cfg.tauxRemboursement) }} TND</strong> ·
                              reste patient estimé <strong>{{ estimatePatient(mt, cfg.tauxRemboursement) }} TND</strong>
                            </div>
                          }
                        }
                      } @else if (!loadingTarifsFor(doc.id)) {
                        <div class="text-xs text-muted">
                          Ce médecin n’a pas encore renseigné de tarif actif pour ce type de consultation.
                        </div>
                      }
                    </div>
                  </div>
                }

                <div class="form-field">
                  <label class="form-label">Date <span class="req">*</span></label>
                  <input type="date" class="form-control" formControlName="date" (change)="onPraticienOrDateChange()" />
                </div>

                <div class="form-field">
                  <label class="form-label">Heure <span class="req">*</span></label>
                  <input type="time" class="form-control" formControlName="heure" />
                </div>

                @if (daySlots(); as ds) {
                  <div class="form-field full">
                    @if (!ds.disponible && ds.slots.length === 0) {
                      <div class="alert alert-warning">
                        <app-icon name="info" [size]="16" />
                        <span>{{ ds.raison || 'Aucun créneau disponible à cette date.' }}</span>
                      </div>
                    } @else if (ds.slots.length > 0) {
                      <div class="slots-panel">
                        <span class="text-xs fw-600 text-secondary">Créneaux du {{ ds.date }} ({{ ds.dureeMinutes }} min) — cliquez pour sélectionner :</span>
                        <div class="slots-chips mt-1">
                          @for (s of ds.slots; track s.heure) {
                            <button
                              type="button"
                              class="slot-pick"
                              [class.free]="s.disponible"
                              [class.selected]="form.controls.heure.value === s.heure"
                              [class.busy]="!s.disponible"
                              [disabled]="!s.disponible"
                              (click)="selectSlot(s.heure, ds.dureeMinutes)"
                              [title]="s.disponible ? 'Créneau disponible' : 'Indisponible (' + s.statut + ')'"
                            >
                              {{ s.heure }}
                            </button>
                          }
                        </div>
                      </div>
                    }
                  </div>
                } @else if (creneauxOccupes().length > 0) {
                  <div class="form-field full">
                    <div class="occupied-box">
                      <span class="text-xs fw-600">Créneaux déjà réservés ce jour :</span>
                      <div class="flex gap-2 flex-wrap mt-1">
                        @for (c of creneauxOccupes(); track c.id) {
                          <span class="occupied-chip">{{ c.heure }} ({{ c.dureeMinutes }} min)</span>
                        }
                      </div>
                    </div>
                  </div>
                }

                <div class="form-field">
                  <label class="form-label">Type de consultation</label>
                  <select class="form-control" formControlName="type">
                    <option value="CABINET">Au cabinet</option>
                    <option value="TELECONSULTATION">Téléconsultation</option>
                    <option value="DOMICILE">À domicile</option>
                  </select>
                </div>

                <div class="form-field">
                  <label class="form-label">Durée</label>
                  <select class="form-control" formControlName="dureeMinutes">
                    <option [ngValue]="20">20 minutes</option>
                    <option [ngValue]="30">30 minutes</option>
                    <option [ngValue]="45">45 minutes</option>
                    <option [ngValue]="60">60 minutes</option>
                  </select>
                </div>

                @if (form.controls.type.value === 'CABINET' && selectedBookingMedecin(); as docCab) {
                  <div class="form-field full">
                    <div class="cabinet-info-box">
                      <app-icon name="building" [size]="16" />
                      <div>
                        <div class="fw-600">{{ docCab.cabinetNom || 'Cabinet médical du praticien' }}</div>
                        <div class="text-xs text-muted">Consultation sur place au cabinet · Tél : {{ docCab.telephone || 'Non renseigné' }}</div>
                      </div>
                    </div>
                  </div>
                }

                @if (form.controls.type.value === 'DOMICILE') {
                  <div class="form-field full">
                    <label class="form-label">Localisation et adresse de consultation à domicile <span class="req">*</span></label>
                    <app-address-map-picker
                      [initialAddress]="form.controls.adresseDomicile.value"
                      [initialLat]="bookingLat()"
                      [initialLng]="bookingLng()"
                      (selectionChange)="onAddressPicked($event)"
                    />
                  </div>
                }

                <div class="form-field full">
                  <label class="form-label">Motif <span class="req">*</span></label>
                  <textarea class="form-control" formControlName="motif" placeholder="Décrivez brièvement le motif de la consultation"></textarea>
                  @if (form.controls.motif.touched && form.controls.motif.invalid) {
                    <span class="text-xs text-danger">Le motif de consultation est obligatoire.</span>
                  }
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeBooking()" [disabled]="submitting()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="submitting() || medecins().length === 0 || form.invalid">
                @if (submitting()) { <span class="spinner spinner-sm"></span> }
                {{ editingRdv() ? 'Enregistrer les modifications' : 'Confirmer la réservation' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="refuseTarget() !== null"
      title="Refuser ce rendez-vous"
      [message]="'Voulez-vous vraiment refuser le rendez-vous ' + (refuseTarget()?.id ?? '') + ' de ' + (refuseTarget()?.patientNom ?? '') + ' ?'"
      confirmLabel="Refuser"
      (confirmed)="confirmRefuse()"
      (cancelled)="refuseTarget.set(null)"
    />
  `,
  styles: `
    .justify-end { justify-content: flex-end; }
    .mt-1 { margin-top: 4px; }
    .w-full { width: 100%; }
    .flex-1 { flex: 1; }
    .min-w-0 { min-width: 0; }
    .state-box {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 8px; padding: 32px 16px; text-align: center; color: var(--ml-text-secondary);
    }
    .med-card {
      padding: 16px; border-radius: 12px; border: 1px solid var(--ml-border);
      background: var(--ml-surface-alt); display: flex; flex-direction: column; gap: 12px;
    }
    .med-head { display: flex; align-items: center; gap: 10px; }
    .med-meta { display: flex; flex-direction: column; gap: 6px; font-size: 0.82rem; color: var(--ml-text-secondary); }
    .med-meta > div { display: flex; align-items: center; gap: 6px; }
    .med-tarif-row { align-items: flex-start !important; }
    .med-tarif-chips { display: flex; flex-wrap: wrap; gap: 5px; }
    .tarif-chip { font-size: 0.72rem; padding: 2px 7px; border-radius: 6px; background: #eefbf9; color: #0f766e; border: 1px solid #cceee9; }
    .tarif-summary-box { padding: 10px 12px; border-radius: 10px; border: 1px solid #cceee9; background: #f4fcfa; }
    .tarif-total-pill { font-size: 0.82rem; font-weight: 700; color: #0f766e; background: #dcf7f3; padding: 2px 9px; border-radius: 99px; }
    .tarif-cnam-note { margin-top: 4px; font-size: 0.74rem; color: #4c3fb5; }
    .booking-filter-bar { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .selected-doc-card {
      padding: 10px 12px; border-radius: 10px; border: 1px solid var(--ml-turquoise);
      background: var(--ml-turquoise-soft); color: var(--ml-navy);
    }
    .cabinet-info-box {
      display: flex; align-items: center; gap: 10px; padding: 10px 12px;
      border-radius: 10px; border: 1px solid var(--ml-border);
      background: var(--ml-surface-alt); color: var(--ml-navy); font-size: 0.85rem;
    }
    .occupied-box {
      padding: 8px 12px; border-radius: 8px; border: 1px solid var(--ml-warning);
      background: var(--ml-warning-soft); color: #9c5712;
    }
    .occupied-chip {
      font-size: 0.74rem; font-weight: 600; padding: 2px 8px; border-radius: 99px;
      background: rgba(255, 255, 255, 0.75);
    }
    .slots-panel {
      padding: 10px 12px; border-radius: 10px; border: 1px solid var(--ml-border);
      background: var(--ml-surface-alt);
    }
    .slots-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .slot-pick {
      padding: 5px 10px; border-radius: 8px; font-size: 0.78rem; font-weight: 600;
      border: 1px solid var(--ml-border-strong); background: #fff; color: var(--ml-navy);
      cursor: pointer; transition: all 0.15s ease;
    }
    .slot-pick.free:hover { border-color: var(--ml-turquoise); background: var(--ml-turquoise-soft); }
    .slot-pick.selected { background: var(--ml-turquoise); color: #fff; border-color: var(--ml-turquoise); }
    .slot-pick.busy { background: #eef2f7; color: var(--ml-text-muted); text-decoration: line-through; cursor: not-allowed; opacity: 0.7; }
    .modal-lg { max-width: 660px; }
    .cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
    .cal-dow { text-align: center; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; color: var(--ml-text-muted); padding: 6px 0; }
    .cal-cell {
      min-height: 92px; padding: 7px; border-radius: 10px;
      border: 1px solid var(--ml-border); background: var(--ml-surface);
      display: flex; flex-direction: column; gap: 4px;
    }
    .cal-cell.empty { background: transparent; border-color: transparent; }
    .cal-cell.today { border-color: var(--ml-turquoise); background: var(--ml-turquoise-soft); }
    .cal-num { font-size: 0.78rem; font-weight: 700; color: var(--ml-navy); }
    .cal-events { display: flex; flex-direction: column; gap: 3px; }
    .cal-ev {
      border: none; text-align: left; padding: 3px 5px; border-radius: 5px;
      font-size: 0.68rem; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      background: var(--ml-navy-soft); color: var(--ml-navy);
    }
    .ev-CONFIRME { background: var(--ml-success-soft); color: #097254; }
    .ev-EN_ATTENTE { background: var(--ml-warning-soft); color: #9c5712; }
    .ev-REFUSE, .ev-ANNULE { background: var(--ml-danger-soft); color: #a12c36; text-decoration: line-through; }
    .dispo-card {
      padding: 16px; border-radius: 12px; border: 1px solid var(--ml-border);
      background: var(--ml-surface-alt); display: flex; flex-direction: column; gap: 10px; align-items: flex-start;
    }
    .dispo-card.inactive { opacity: 0.6; }
    .dispo-card .flex { width: 100%; }
    .dispo-hours { display: flex; align-items: center; gap: 6px; font-size: 0.88rem; font-weight: 600; color: var(--ml-navy); }
    .switch { display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; cursor: pointer; color: var(--ml-text-secondary); }
    .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .detail-grid .full { grid-column: 1 / -1; }
    .detail-grid small { display: block; font-size: 0.74rem; color: var(--ml-text-muted); margin-bottom: 2px; }
    .detail-grid strong { color: var(--ml-navy); font-size: 0.9rem; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
    @media (max-width: 720px) {
      .cal-grid { grid-template-columns: repeat(2, 1fr); }
      .cal-dow { display: none; }
      .booking-filter-bar { grid-template-columns: 1fr; }
    }
  `,
})
export class Rendezvous implements OnInit {
  readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly identiteApi = inject(IdentiteService);
  private readonly rdvApi = inject(RendezvousService);
  private readonly facturationApi = inject(FacturationService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly todayIso = new Date().toISOString().slice(0, 10);
  readonly calAnchor = signal(new Date());
  readonly activeTab = signal<'liste' | 'medecins' | 'calendrier' | 'disponibilites'>('liste');
  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly dateFilter = signal('');
  readonly page = signal(1);
  readonly selectedRdv = signal<RendezVous | null>(null);
  readonly refuseTarget = signal<RendezVous | null>(null);
  readonly decidingId = signal<string | null>(null);
  readonly bookingOpen = signal(false);
  readonly editingRdv = signal<RendezVous | null>(null);

  // Médecins réels (identite-service)
  readonly medecins = signal<MedecinPublic[]>([]);
  readonly loadingMedecins = signal(true);
  readonly errorMedecins = signal('');
  readonly medecinSearch = signal('');
  readonly specialiteFilter = signal('');

  // Tarifs publics par médecin (facturation-service)
  readonly tarifsByMedecin = signal<Record<number, TarifPraticien[]>>({});
  readonly loadingTarifsMap = signal<Record<number, boolean>>({});
  readonly cnamConfig = signal<CnamConfig | null>(null);

  // Disponibilités réelles
  readonly dispoMedecinId = signal<number>(0);
  readonly realDisponibilites = signal<DisponibilitePraticien[]>([]);
  readonly loadingDispos = signal(false);

  // Rendez-vous réels (rendezvous-service)
  readonly realRdv = signal<RendezVous[]>([]);
  readonly loadingRdv = signal(false);
  readonly errorRdv = signal('');
  readonly submitting = signal(false);
  readonly bookingError = signal('');
  readonly bookingLat = signal<number | null>(null);
  readonly bookingLng = signal<number | null>(null);
  readonly creneauxOccupes = signal<CreneauOccupe[]>([]);
  readonly daySlots = signal<SlotsDayResponse | null>(null);

  readonly allRdv = computed(() =>
    this.auth.isDemoMode() ? this.demo.rendezvous() : this.realRdv()
  );
  readonly displayedDisponibilites = computed(() =>
    this.auth.isDemoMode() ? this.demo.disponibilites() : this.realDisponibilites()
  );
  readonly weekDays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  readonly calTitle = computed(() =>
    this.calAnchor().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  );

  readonly availableSpecialites = computed(() => {
    const set = new Set<string>();
    for (const m of this.medecins()) {
      set.add(m.specialite?.trim() || 'Médecine générale');
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  readonly filteredMedecins = computed(() => {
    const q = this.medecinSearch().toLowerCase().trim();
    const sp = this.specialiteFilter().toLowerCase().trim();
    return this.medecins().filter((m) => {
      const fullName = this.formatMedecinName(m).toLowerCase();
      const spec = (m.specialite || 'Médecine générale').toLowerCase();
      const cab = (m.cabinetNom || '').toLowerCase();
      const matchQ = !q || fullName.includes(q) || spec.includes(q) || cab.includes(q);
      const matchSp = !sp || spec === sp;
      return matchQ && matchSp;
    });
  });

  readonly columns: TableColumn[] = [
    { key: 'date', label: 'Date & Heure' },
    { key: 'patient', label: 'Patient' },
    { key: 'praticien', label: 'Médecin' },
    { key: 'type', label: 'Consultation' },
    { key: 'statut', label: 'Statut' },
    { key: 'actions', label: 'Actions', align: 'right' },
  ];

  readonly form = this.fb.nonNullable.group({
    patientNom: [this.auth.displayName(), Validators.required],
    praticienId: [0, [Validators.required, Validators.min(1)]],
    date: [new Date().toISOString().slice(0, 10), Validators.required],
    heure: ['10:00', Validators.required],
    type: ['CABINET' as TypeConsultation],
    dureeMinutes: [30],
    adresseDomicile: [''],
    motif: ['', Validators.required],
  });

  readonly selectedBookingMedecin = computed(() => {
    const id = Number(this.form.controls.praticienId.value);
    return this.medecins().find((m) => m.id === id) ?? null;
  });

  readonly matchingBookingTarif = computed<TarifPraticien | null>(() => {
    const doc = this.selectedBookingMedecin();
    if (!doc) return null;
    const list = this.tarifsFor(doc.id);
    if (list.length === 0) return null;
    const selectedType = this.form.controls.type.value;
    return list.find((t) => (t.typeConsultation || '').toUpperCase() === selectedType) ?? null;
  });

  readonly filteredRdv = computed(() => {
    const q = this.search().toLowerCase().trim();
    const st = this.statutFilter();
    const dt = this.dateFilter();
    return this.allRdv().filter((r) => {
      const mQ =
        !q ||
        r.patientNom.toLowerCase().includes(q) ||
        r.praticienNom.toLowerCase().includes(q) ||
        r.motif.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q);
      const mS = !st || r.statut === st;
      const mD = !dt || r.date === dt;
      return mQ && mS && mD;
    });
  });

  readonly pagedRdv = computed(() => {
    const start = (this.page() - 1) * 6;
    return this.filteredRdv().slice(start, start + 6);
  });

  readonly calendarDays = computed(() => {
    const anchor = this.calAnchor();
    const year = anchor.getFullYear();
    const month = anchor.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const offset = first.getDay() === 0 ? 6 : first.getDay() - 1;
    const cells: { key: string; day: number; date: string; events: RendezVous[] }[] = [];
    for (let i = 0; i < offset; i++) {
      cells.push({ key: `pad-${i}`, day: 0, date: '', events: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        key: date,
        day: d,
        date,
        events: this.allRdv().filter((r) => r.date === date),
      });
    }
    return cells;
  });

  shiftCalMonth(delta: number): void {
    const d = new Date(this.calAnchor());
    d.setMonth(d.getMonth() + delta);
    this.calAnchor.set(d);
  }

  constructor() {
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('q')) this.search.set(qp.get('q')!);
    if (qp.get('tab') === 'disponibilites') this.activeTab.set('disponibilites');
    if (qp.get('tab') === 'medecins') this.activeTab.set('medecins');
    if (qp.get('action') === 'new') this.openBooking();
  }

  ngOnInit(): void {
    this.loadMedecins();
    if (!this.auth.isDemoMode()) {
      this.loadRendezVous();
      this.facturationApi.getCnamConfig().subscribe({
        next: (cfg) => this.cnamConfig.set(cfg),
        error: () => {},
      });
    }
  }

  loadMedecins(): void {
    this.loadingMedecins.set(true);
    this.errorMedecins.set('');
    this.identiteApi.listMedecins().subscribe({
      next: (list) => {
        this.medecins.set(list);
        this.loadingMedecins.set(false);
        const currentId = this.form.controls.praticienId.value;
        if ((!currentId || !list.some((m) => m.id === currentId)) && list.length > 0) {
          this.form.patchValue({ praticienId: list[0].id });
          this.onPraticienOrDateChange();
        }
        if (!this.auth.isDemoMode() && list.length > 0 && !this.dispoMedecinId()) {
          const defaultDocId =
            this.auth.activeRole() === 'MEDECIN' && this.auth.currentUser()?.id
              ? this.auth.currentUser()!.id
              : list[0].id;
          this.onDispoMedecinChange(defaultDocId);
        }
        if (!this.auth.isDemoMode()) {
          for (const m of list) {
            this.loadTarifsForMedecin(m.id);
          }
        }
      },
      error: (err) => {
        this.loadingMedecins.set(false);
        this.medecins.set([]);
        this.errorMedecins.set(
          err.status === 0
            ? 'API Gateway inaccessible (http://localhost:8080). Impossible de charger les médecins.'
            : err.error?.detail || err.error?.message || 'Erreur lors du chargement des médecins.'
        );
      },
    });
  }

  loadRendezVous(): void {
    this.loadingRdv.set(true);
    this.errorRdv.set('');
    const user = this.auth.currentUser();
    const role = this.auth.activeRole();
    const params =
      role === 'PATIENT' && user?.id
        ? { patientId: user.id }
        : role === 'MEDECIN' && user?.id
          ? { praticienId: user.id }
          : undefined;

    this.rdvApi.list(params).subscribe({
      next: (list) => {
        this.realRdv.set(list);
        this.loadingRdv.set(false);
      },
      error: (err) => {
        this.loadingRdv.set(false);
        this.errorRdv.set(
          err.status === 0
            ? 'Service rendez-vous inaccessible via l’API Gateway.'
            : err.error?.message || 'Impossible de charger les rendez-vous.'
        );
      },
    });
  }

  loadTarifsForMedecin(medId: number): void {
    if (!medId || this.loadingTarifsMap()[medId] || this.tarifsByMedecin()[medId] !== undefined) return;
    this.loadingTarifsMap.update((m) => ({ ...m, [medId]: true }));
    this.facturationApi.listTarifsByPraticien(medId).subscribe({
      next: (list) => {
        this.tarifsByMedecin.update((m) => ({ ...m, [medId]: list.filter((t) => t.actif !== false) }));
        this.loadingTarifsMap.update((m) => ({ ...m, [medId]: false }));
      },
      error: () => {
        this.tarifsByMedecin.update((m) => ({ ...m, [medId]: [] }));
        this.loadingTarifsMap.update((m) => ({ ...m, [medId]: false }));
      },
    });
  }

  tarifsFor(medId: number): TarifPraticien[] {
    return this.tarifsByMedecin()[medId] ?? [];
  }

  loadingTarifsFor(medId: number): boolean {
    return !!this.loadingTarifsMap()[medId];
  }

  formatTtc(t: TarifPraticien): string {
    return (t.montantHT * (1 + (t.tva ?? 0) / 100)).toFixed(2);
  }

  estimateCnam(t: TarifPraticien, rate: number): string {
    const ttc = t.montantHT * (1 + (t.tva ?? 0) / 100);
    return ((ttc * rate) / 100).toFixed(2);
  }

  estimatePatient(t: TarifPraticien, rate: number): string {
    const ttc = t.montantHT * (1 + (t.tva ?? 0) / 100);
    const cnam = (ttc * rate) / 100;
    return Math.max(0, ttc - cnam).toFixed(2);
  }

  typeLabel(type?: string | null): string {
    const t = (type || '').toUpperCase();
    if (t === 'CABINET') return 'Cabinet';
    if (t === 'TELECONSULTATION') return 'Téléconsultation';
    if (t === 'DOMICILE') return 'Domicile';
    return type || 'Consultation';
  }

  formatMedecinName(m: MedecinPublic): string {
    const full = m.prenom ? `${m.prenom} ${m.nom}` : m.nom;
    return full.startsWith('Dr.') ? full : `Dr. ${full}`;
  }

  medecinInitials(m: MedecinPublic): string {
    const base = (m.prenom ? `${m.prenom} ${m.nom}` : m.nom).replace(/^Dr\.\s*/i, '').trim();
    const parts = base.split(/\s+/);
    return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : base.slice(0, 2).toUpperCase();
  }

  countStatut(s: StatutRendezVous): number {
    return this.allRdv().filter((r) => r.statut === s).length;
  }

  onDispoMedecinChange(medId: number): void {
    const id = Number(medId);
    if (!id) return;
    this.dispoMedecinId.set(id);
    if (this.auth.isDemoMode()) return;
    this.loadingDispos.set(true);
    this.rdvApi.getPraticienDisponibilites(id).subscribe({
      next: (res) => {
        this.realDisponibilites.set(res.regles);
        this.loadingDispos.set(false);
      },
      error: () => {
        this.realDisponibilites.set([]);
        this.loadingDispos.set(false);
      },
    });
  }

  openBooking(preselected?: MedecinPublic): void {
    this.editingRdv.set(null);
    this.bookingError.set('');
    this.form.controls.praticienId.enable();
    const firstId = preselected?.id ?? this.filteredMedecins()[0]?.id ?? this.medecins()[0]?.id ?? 0;
    this.form.patchValue({
      patientNom: this.auth.displayName(),
      praticienId: firstId,
      date: this.todayIso,
      heure: '10:00',
      dureeMinutes: 30,
      type: 'CABINET',
      motif: '',
      adresseDomicile: '',
    });
    this.bookingLat.set(null);
    this.bookingLng.set(null);
    this.bookingOpen.set(true);
    this.onPraticienOrDateChange();
  }

  openEdit(rdv: RendezVous): void {
    this.editingRdv.set(rdv);
    this.bookingError.set('');
    this.form.patchValue({
      patientNom: rdv.patientNom,
      praticienId: rdv.praticienId,
      date: rdv.date,
      heure: rdv.heure,
      dureeMinutes: rdv.dureeMinutes,
      type: rdv.type,
      adresseDomicile: rdv.adresseDomicile ?? '',
      motif: rdv.motif,
    });
    this.form.controls.praticienId.disable();
    this.bookingLat.set(rdv.latitude ?? null);
    this.bookingLng.set(rdv.longitude ?? null);
    this.bookingOpen.set(true);
    this.onPraticienOrDateChange();
  }

  closeBooking(): void {
    this.form.controls.praticienId.enable();
    this.editingRdv.set(null);
    this.bookingOpen.set(false);
  }

  onAddressPicked(sel: AddressSelection): void {
    this.form.patchValue({ adresseDomicile: sel.address });
    this.bookingLat.set(sel.latitude);
    this.bookingLng.set(sel.longitude);
  }

  selectSlot(heure: string, dureeMinutes: number): void {
    this.form.patchValue({ heure, dureeMinutes });
  }

  onPraticienOrDateChange(): void {
    const praticienId = Number(this.form.controls.praticienId.value);
    const date = this.form.controls.date.value;
    if (!praticienId || !date) {
      this.creneauxOccupes.set([]);
      this.daySlots.set(null);
      return;
    }
    this.rdvApi.getAvailableSlots(praticienId, date).subscribe({
      next: (slotsResp) => {
        this.daySlots.set(slotsResp);
        const firstFree = slotsResp.slots.find((s) => s.disponible);
        const curHeure = this.form.controls.heure.value;
        const stillFree = slotsResp.slots.some((s) => s.heure === curHeure && s.disponible);
        if (firstFree && !stillFree) {
          this.form.patchValue({ heure: firstFree.heure, dureeMinutes: slotsResp.dureeMinutes || 30 });
        }
      },
      error: () => {
        this.daySlots.set(null);
        this.rdvApi.creneauxOccupes(praticienId, date).subscribe({
          next: (slots) => this.creneauxOccupes.set(slots),
          error: () => this.creneauxOccupes.set([]),
        });
      },
    });
  }

  submitBooking(): void {
    this.bookingError.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const editing = this.editingRdv();
    if (v.type === 'DOMICILE' && !v.adresseDomicile.trim()) {
      this.bookingError.set('Veuillez renseigner une adresse pour la consultation à domicile.');
      return;
    }

    if (editing) {
      this.submitting.set(true);
      this.rdvApi
        .update(editing.id, {
          date: v.date,
          heure: v.heure,
          dureeMinutes: Number(v.dureeMinutes),
          type: v.type,
          motif: v.motif.trim(),
          adresseDomicile: v.type === 'DOMICILE' ? v.adresseDomicile.trim() : undefined,
          latitude: v.type === 'DOMICILE' ? (this.bookingLat() ?? undefined) : undefined,
          longitude: v.type === 'DOMICILE' ? (this.bookingLng() ?? undefined) : undefined,
        })
        .subscribe({
          next: (updated) => {
            this.submitting.set(false);
            this.realRdv.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
            this.closeBooking();
            this.notifications.success(`Rendez-vous ${updated.id} modifié.`);
          },
          error: (err) => {
            this.submitting.set(false);
            this.bookingError.set(
              err.error?.message || err.error?.detail || 'Impossible de modifier le rendez-vous.'
            );
          },
        });
      return;
    }

    const doc = this.medecins().find((m) => m.id === Number(v.praticienId));
    if (!doc) {
      this.bookingError.set('Veuillez sélectionner un médecin inscrit.');
      return;
    }

    const user = this.auth.currentUser();
    const payload: Partial<RendezVous> = {
      patientId: user?.id ?? 0,
      patientNom: v.patientNom.trim(),
      praticienId: doc.id,
      praticienNom: this.formatMedecinName(doc),
      specialite: doc.specialite?.trim() || 'Médecine générale',
      cabinetNom: doc.cabinetNom?.trim() || 'Cabinet médical',
      date: v.date,
      heure: v.heure,
      dureeMinutes: Number(v.dureeMinutes),
      type: v.type,
      motif: v.motif.trim(),
      adresseDomicile: v.type === 'DOMICILE' ? v.adresseDomicile.trim() : undefined,
      latitude: v.type === 'DOMICILE' ? (this.bookingLat() ?? undefined) : undefined,
      longitude: v.type === 'DOMICILE' ? (this.bookingLng() ?? undefined) : undefined,
    };

    this.submitting.set(true);
    this.rdvApi.create(payload).subscribe({
      next: (created) => {
        this.submitting.set(false);
        this.realRdv.update((list) => [created, ...list]);
        this.closeBooking();
        this.notifications.success(`Rendez-vous ${created.id} enregistré avec ${created.praticienNom}.`);
      },
      error: (err) => {
        this.submitting.set(false);
        this.bookingError.set(
          err.error?.message || err.error?.detail || 'Impossible d’enregistrer le rendez-vous.'
        );
      },
    });
  }

  canEdit(rdv: RendezVous): boolean {
    if (rdv.statut !== 'EN_ATTENTE') return false;
    const user = this.auth.currentUser();
    const role = this.auth.activeRole();
    return role === 'ADMIN' || (role === 'PATIENT' && user?.id === rdv.patientId);
  }

  canDecide(rdv: RendezVous): boolean {
    const user = this.auth.currentUser();
    const role = this.auth.activeRole();
    return (
      rdv.statut === 'EN_ATTENTE' &&
      role === 'MEDECIN' &&
      user?.id === rdv.praticienId
    );
  }

  canCancel(rdv: RendezVous): boolean {
    if (rdv.statut === 'ANNULE' || rdv.statut === 'REFUSE' || rdv.statut === 'TERMINE') {
      return false;
    }
    if (this.canDecide(rdv)) {
      return false;
    }
    const user = this.auth.currentUser();
    const role = this.auth.activeRole();
    return role !== 'PATIENT' || user?.id === rdv.patientId;
  }

  accepterRdv(rdv: RendezVous): void {
    if (!this.canDecide(rdv)) return;
    if (this.auth.isDemoMode()) {
      this.demo.rendezvous.update((list) =>
        list.map((r) => (r.id === rdv.id ? { ...r, statut: 'CONFIRME' } : r))
      );
      this.notifications.success(`Rendez-vous ${rdv.id} accepté et confirmé.`);
      return;
    }

    this.decidingId.set(rdv.id);
    this.rdvApi.accepter(rdv.id).subscribe({
      next: (updated) => {
        this.decidingId.set(null);
        this.realRdv.update((list) => list.map((r) => (r.id === rdv.id ? updated : r)));
        this.notifications.success(`Rendez-vous ${rdv.id} accepté et confirmé.`);
        this.loadRendezVous();
      },
      error: (err) => {
        this.decidingId.set(null);
        this.notifications.error(err.error?.message || "Impossible d'accepter ce rendez-vous.");
      },
    });
  }

  confirmRefuse(): void {
    const rdv = this.refuseTarget();
    if (!rdv || !this.canDecide(rdv)) {
      this.refuseTarget.set(null);
      return;
    }

    if (this.auth.isDemoMode()) {
      this.demo.rendezvous.update((list) =>
        list.map((r) => (r.id === rdv.id ? { ...r, statut: 'REFUSE' } : r))
      );
      this.refuseTarget.set(null);
      this.notifications.success(`Rendez-vous ${rdv.id} refusé.`);
      return;
    }

    this.decidingId.set(rdv.id);
    this.rdvApi.refuser(rdv.id).subscribe({
      next: (updated) => {
        this.decidingId.set(null);
        this.refuseTarget.set(null);
        this.realRdv.update((list) => list.map((r) => (r.id === rdv.id ? updated : r)));
        this.notifications.success(`Rendez-vous ${rdv.id} refusé.`);
        this.loadRendezVous();
      },
      error: (err) => {
        this.decidingId.set(null);
        this.refuseTarget.set(null);
        this.notifications.error(err.error?.message || 'Impossible de refuser ce rendez-vous.');
      },
    });
  }

  updateStatut(rdv: RendezVous, statut: StatutRendezVous): void {
    if (this.auth.isDemoMode()) {
      this.demo.rendezvous.update((list) => list.map((r) => (r.id === rdv.id ? { ...r, statut } : r)));
      this.notifications.success(
        statut === 'CONFIRME' ? `Rendez-vous ${rdv.id} confirmé.` : `Rendez-vous ${rdv.id} annulé.`
      );
      return;
    }

    const req$ = statut === 'ANNULE' ? this.rdvApi.annuler(rdv.id) : this.rdvApi.update(rdv.id, { statut });
    req$.subscribe({
      next: (updated) => {
        this.realRdv.update((list) => list.map((r) => (r.id === rdv.id ? updated : r)));
        this.notifications.success(
          statut === 'CONFIRME' ? `Rendez-vous ${rdv.id} confirmé.` : `Rendez-vous ${rdv.id} annulé.`
        );
      },
      error: (err) => {
        this.notifications.error(err.error?.message || 'Erreur lors de la mise à jour du rendez-vous.');
      },
    });
  }

  toggleDispo(id?: string): void {
    if (!id) return;
    this.demo.disponibilites.update((list) => list.map((d) => (d.id === id ? { ...d, actif: !d.actif } : d)));
    this.notifications.info('Disponibilité mise à jour (mode démonstration).');
  }
}
