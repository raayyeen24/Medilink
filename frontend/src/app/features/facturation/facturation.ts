import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmationDialog } from '../../shared/components/confirmation-dialog/confirmation-dialog';
import { DataTable, TableColumn } from '../../shared/components/data-table/data-table';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { CnamConfig, Facture, Paiement, PatientSummary, StatutCnam } from '../../shared/models';
import { IdentiteService } from '../identite/identite.service';
import { FacturationService } from './facturation.service';

@Component({
  selector: 'app-facturation',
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
  ],
  template: `
    <app-page-header
      [title]="isPatient() ? 'Mes factures & Paiements' : 'Facturation, CNAM & Paiements'"
      subtitle="Suivi des factures, prise en charge CNAM, paiements partiels/complets et historique des règlements."
      [breadcrumbs]="[{ label: 'Dashboard', route: isMedecin() ? '/praticien/dashboard' : '/dashboard' }, { label: 'Facturation' }]"
    >
      <button type="button" class="btn btn-secondary" (click)="loadData()" [disabled]="loading()">
        <app-icon name="refresh" [size]="16" /> Actualiser
      </button>
      @if (canManage()) {
        <button type="button" class="btn btn-primary" (click)="openCreateModal()">
          <app-icon name="plus" [size]="16" /> Nouvelle facture
        </button>
      }
    </app-page-header>

    @if (loadError()) {
      <div class="alert alert-danger mb-4">
        <app-icon name="alert" [size]="18" />
        <span class="flex-1">{{ loadError() }}</span>
        <button type="button" class="btn btn-secondary btn-sm" (click)="loadData()">Réessayer</button>
      </div>
    } @else {
      <div class="alert mb-4" [class.alert-success]="apiLive()" [class.alert-warning]="!apiLive()">
        <app-icon [name]="apiLive() ? 'check-circle' : 'alert'" [size]="18" />
        <span class="flex-1">
          @if (apiLive()) {
            <strong>API facturation-service connectée</strong> via l'API Gateway (<code>/api/factures</code>, <code>/api/paiements</code> &amp; <code>/api/cnam/config</code>).
          } @else {
            <strong>Mode démonstration actif</strong> (aucune donnée serveur affichée).
          }
        </span>
      </div>
    }

    <!-- Configuration CNAM (ADMIN uniquement) -->
    @if (isAdmin()) {
      <div class="card mb-4 cnam-config-card">
        <div class="cnam-config-row">
          <div>
            <div class="fw-700" style="color:var(--ml-navy)">Configuration du taux de remboursement CNAM</div>
            <div class="text-xs text-muted mt-1">
              Le taux configuré est appliqué uniquement aux nouvelles factures des patients affiliés CNAM.
              Les factures historiques conservent leur taux d'origine.
              @if (cnamConfig().updatedAt) {
                <span> · Dernière mise à jour par {{ cnamConfig().updatedBy || 'Admin' }}</span>
              }
            </div>
          </div>
          <div class="cnam-config-actions">
            <div class="cnam-rate-input">
              <input
                type="number"
                class="form-control"
                min="0"
                max="100"
                step="0.5"
                [ngModel]="cnamRateDraft()"
                (ngModelChange)="cnamRateDraft.set($event)"
                aria-label="Taux CNAM (%)"
              />
              <span class="pct">%</span>
            </div>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              (click)="saveCnamConfig()"
              [disabled]="cnamSaving()"
            >
              @if (cnamSaving()) { <span class="spinner spinner-sm"></span> }
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    }

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Total facturé TTC" [value]="totalFacture() + ' DT'" icon="receipt" tone="navy" />
      <app-stat-card label="Part CNAM (en attente)" [value]="totalCnamPending() + ' DT'" icon="shield" tone="violet" [hint]="'Confirmée : ' + totalCnamConfirmed() + ' DT'" />
      <app-stat-card label="Reste à payer patient" [value]="totalRemainingPatient() + ' DT'" icon="clock" tone="warning" />
      <app-stat-card label="Encaissé (patients)" [value]="totalPaidPatient() + ' DT'" icon="check-circle" tone="success" />
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="tabs">
          <button type="button" class="tab-btn" [class.active]="tab() === 'factures'" (click)="tab.set('factures'); page.set(1)">
            <app-icon name="receipt" [size]="15" /> Factures ({{ factures().length }})
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'paiements'" (click)="tab.set('paiements'); page.set(1)">
            <app-icon name="credit-card" [size]="15" /> Historique paiements ({{ paiements().length }})
          </button>
        </div>
        <div class="toolbar-group">
          <app-search-bar [(value)]="search" placeholder="Rechercher par numéro, patient, praticien..." />
          @if (tab() === 'factures') {
            <select class="filter-select" [ngModel]="statutFilter()" (ngModelChange)="statutFilter.set($event); page.set(1)">
              <option value="">Tous statuts</option>
              <option value="PAYEE">Payée</option>
              <option value="PARTIELLEMENT_PAYEE">Partiellement payée</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="NON_PAYEE">Non payée</option>
              <option value="EN_RETARD">En retard</option>
              <option value="ANNULEE">Annulée</option>
            </select>
          }
        </div>
      </div>

      @if (loading()) {
        <div class="state-box"><span class="spinner"></span><span>Chargement depuis la passerelle API...</span></div>
      } @else if (tab() === 'factures') {
        <app-data-table
          [columns]="factureColumns"
          [totalItems]="filteredFactures().length"
          [pageSize]="8"
          [(page)]="page"
          emptyTitle="Aucune facture enregistrée"
          emptyMessage="Créez une nouvelle facture pour un patient."
        >
          @for (f of pagedFactures(); track f.id) {
            <tr>
              <td class="fw-600">{{ f.numero }}</td>
              <td>{{ f.patientNom }}</td>
              <td class="text-secondary">{{ f.praticienNom }}</td>
              <td>{{ f.dateEmission }}</td>
              <td style="text-align:right" class="fw-600">{{ money(f.montantTTC) }} DT</td>
              <td style="text-align:right">
                @if (f.cnamAffilie && (f.montantCnam ?? 0) > 0) {
                  <div class="fw-600" style="color:var(--ml-violet-dark)">{{ money(f.montantCnam) }} DT</div>
                  <div class="text-xs text-muted">{{ money(f.tauxCnam) }}% · {{ cnamStatutShort(f.cnamStatut) }}</div>
                } @else {
                  <span class="text-xs text-muted">—</span>
                }
              </td>
              <td style="text-align:right">
                <div class="fw-700" [style.color]="remainingOf(f) > 0 ? 'var(--ml-warning-dark, #9c5712)' : 'var(--ml-success-dark, #097254)'">
                  {{ money(remainingOf(f)) }} DT
                </div>
                <div class="text-xs text-muted">Part : {{ money(patientShareOf(f)) }} DT</div>
              </td>
              <td><app-status-badge [status]="f.statut" /></td>
              <td style="text-align:right">
                <div class="flex gap-2 justify-end">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="selectedFacture.set(f)">
                    <app-icon name="eye" [size]="14" /> Détails
                  </button>
                  @if (canPay(f)) {
                    <button type="button" class="btn btn-primary btn-sm" (click)="openPayModal(f)">
                      {{ isPatient() ? 'Payer' : 'Encaisser' }}
                    </button>
                  }
                </div>
              </td>
            </tr>
          }
        </app-data-table>
      } @else {
        <app-data-table
          [columns]="paiementColumns"
          [totalItems]="filteredPaiements().length"
          [pageSize]="8"
          [(page)]="page"
          emptyTitle="Aucun paiement enregistré"
          emptyMessage="Les règlements de factures apparaîtront ici."
        >
          @for (p of pagedPaiements(); track p.id) {
            <tr>
              <td class="fw-600"><code>{{ p.reference }}</code></td>
              <td>{{ p.factureNumero }}</td>
              <td>{{ p.patientNom }}</td>
              <td>{{ p.date }}</td>
              <td><span class="chip">{{ methodeLabel(p.methode) }}</span></td>
              <td class="fw-700" style="text-align:right">{{ money(p.montant) }} DT</td>
              <td><app-status-badge [status]="p.statut" /></td>
            </tr>
          }
        </app-data-table>
      }
    </div>

    <!-- Détails facture -->
    @if (selectedFacture(); as fac) {
      <div class="modal-backdrop" (click)="selectedFacture.set(null)">
        <div class="modal-panel modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>Facture {{ fac.numero }}</h3>
              <span class="text-xs text-muted">Émise le {{ fac.dateEmission }} · Échéance {{ fac.dateEcheance }}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedFacture.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <div class="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <div class="text-xs text-muted">Patient</div>
                <strong>{{ fac.patientNom }}</strong>
                <span class="text-xs text-muted"> (#{{ fac.patientId }})</span>
              </div>
              <div>
                <div class="text-xs text-muted">Praticien</div>
                <strong>{{ fac.praticienNom }}</strong>
              </div>
              <div class="flex items-center gap-2">
                @if (fac.cnamAffilie) {
                  <span class="chip">CNAM {{ money(fac.tauxCnam) }}%</span>
                }
                <app-status-badge [status]="fac.statut" />
              </div>
            </div>

            @if (fac.lignes && fac.lignes.length > 0) {
              <div class="table-wrap mb-4" style="border:1px solid var(--ml-border);border-radius:10px">
                <table class="ml-table">
                  <thead>
                    <tr>
                      <th>Prestation</th>
                      <th style="text-align:center">Qté</th>
                      <th style="text-align:right">Prix unit.</th>
                      <th style="text-align:right">Total HT</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (l of fac.lignes; track l.libelle) {
                      <tr>
                        <td>{{ l.libelle }}</td>
                        <td style="text-align:center">{{ l.quantite }}</td>
                        <td style="text-align:right">{{ money(l.prixUnitaire) }} DT</td>
                        <td style="text-align:right" class="fw-600">{{ money(l.quantite * l.prixUnitaire) }} DT</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            <div class="breakdown-grid">
              <!-- Suivi CNAM (séparé des paiements patient) -->
              <div class="cnam-box">
                <div class="flex items-center justify-between mb-2">
                  <strong style="font-size:0.9rem;color:var(--ml-navy)">Prise en charge CNAM</strong>
                  <app-status-badge [status]="fac.cnamStatut || 'NON_APPLICABLE'" />
                </div>
                @if (fac.cnamAffilie) {
                  <div class="text-sm text-secondary">
                    Taux appliqué (historique) : <strong>{{ money(fac.tauxCnam) }}%</strong>
                  </div>
                  <div class="text-sm text-secondary">
                    Montant CNAM : <strong>{{ money(fac.montantCnam) }} DT</strong>
                  </div>
                  @if (fac.cnamReferenceRemboursement) {
                    <div class="text-xs text-muted mt-1">
                      Réf. CNAM : <code>{{ fac.cnamReferenceRemboursement }}</code>
                      @if (fac.cnamDateConfirmation) { · {{ fac.cnamDateConfirmation }} }
                    </div>
                  }
                  @if (canManage() && (fac.montantCnam ?? 0) > 0 && fac.statut !== 'ANNULEE') {
                    <div class="cnam-confirm-controls mt-3">
                      <input
                        class="form-control"
                        placeholder="Référence CNAM (optionnelle)"
                        [ngModel]="cnamRefDraft()"
                        (ngModelChange)="cnamRefDraft.set($event)"
                      />
                      <div class="flex gap-2 mt-2">
                        <button type="button" class="btn btn-primary btn-sm" (click)="setCnamStatut(fac, 'CONFIRME')" [disabled]="saving()">
                          Confirmer remboursement
                        </button>
                        <button type="button" class="btn btn-danger-soft btn-sm" (click)="setCnamStatut(fac, 'REJETE')" [disabled]="saving()">
                          Rejeter
                        </button>
                      </div>
                    </div>
                  }
                } @else {
                  <div class="text-sm text-muted">Patient non affilié CNAM sur cette facture.</div>
                }
              </div>

              <!-- Totaux -->
              <div class="totals-box">
                <div><span>Total HT</span><span>{{ money(fac.montantHT) }} DT</span></div>
                <div><span>TVA ({{ money(fac.tva) }}%)</span><span>{{ money(fac.montantTTC - fac.montantHT) }} DT</span></div>
                <div class="sub-strong"><span>Total TTC</span><span>{{ money(fac.montantTTC) }} DT</span></div>
                <div><span>Remboursement CNAM</span><span>- {{ money(fac.montantCnam) }} DT</span></div>
                <div class="sub-strong"><span>Part patient</span><span>{{ money(patientShareOf(fac)) }} DT</span></div>
                <div><span>Déjà payé (patient)</span><span style="color:#097254">- {{ money(fac.montantPayePatient) }} DT</span></div>
                <div class="grand"><span>Reste à payer</span><strong>{{ money(remainingOf(fac)) }} DT</strong></div>
              </div>
            </div>

            <!-- Historique paiements de cette facture -->
            <div class="mt-4">
              <div class="fw-600 mb-2" style="font-size:0.88rem;color:var(--ml-navy)">
                Paiements patient enregistrés ({{ paymentsForFacture(fac.id).length }})
              </div>
              @if (paymentsForFacture(fac.id).length === 0) {
                <div class="text-xs text-muted">Aucun paiement patient enregistré pour cette facture.</div>
              } @else {
                <div class="table-wrap" style="border:1px solid var(--ml-border);border-radius:10px">
                  <table class="ml-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Référence</th>
                        <th>Méthode</th>
                        <th style="text-align:right">Montant</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (p of paymentsForFacture(fac.id); track p.id) {
                        <tr>
                          <td>{{ p.date }}</td>
                          <td><code>{{ p.reference }}</code></td>
                          <td><span class="chip">{{ methodeLabel(p.methode) }}</span></td>
                          <td style="text-align:right" class="fw-600">{{ money(p.montant) }} DT</td>
                          <td><app-status-badge [status]="p.statut" /></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="printFacture(fac)">
              <app-icon name="download" [size]="15" /> Imprimer / PDF
            </button>
            @if (canPay(fac)) {
              <button type="button" class="btn btn-primary" (click)="openPayModal(fac); selectedFacture.set(null)">
                {{ isPatient() ? 'Payer' : 'Enregistrer un paiement' }}
              </button>
            }
            @if (canManage() && isUnpaid(fac) && (fac.montantPayePatient ?? 0) === 0) {
              <button type="button" class="btn btn-danger-soft" (click)="cancelTarget.set(fac); selectedFacture.set(null)">
                Annuler la facture
              </button>
            }
            <button type="button" class="btn btn-secondary" (click)="selectedFacture.set(null)">Fermer</button>
          </div>
        </div>
      </div>
    }

    <!-- Création facture -->
    @if (createModalOpen()) {
      <div class="modal-backdrop" (click)="createModalOpen.set(false)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Nouvelle facture médicale</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="createModalOpen.set(false)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="factureForm" (ngSubmit)="createFacture()">
            <div class="modal-body form-grid">
              <div class="form-field full">
                <label class="form-label">Patient <span class="req">*</span></label>
                @if (patientsLoading()) {
                  <div class="form-control flex items-center gap-2 text-muted" style="height:auto;padding:10px 12px">
                    <span class="spinner spinner-sm"></span> Chargement des patients...
                  </div>
                } @else {
                  <select
                    class="form-control"
                    [ngModel]="factureForm.controls.patientId.value || ''"
                    [ngModelOptions]="{ standalone: true }"
                    (ngModelChange)="onPatientSelect($event)"
                    [disabled]="patients().length === 0"
                  >
                    <option value="">
                      {{ patients().length === 0 ? 'Aucun patient disponible' : '— Sélectionner un patient —' }}
                    </option>
                    @for (p of patients(); track p.id) {
                      <option [value]="p.id">{{ patientLabel(p) }}</option>
                    }
                  </select>
                }
                @if (patientsError()) {
                  <div class="flex items-center justify-between gap-2 mt-1">
                    <small class="text-danger">{{ patientsError() }}</small>
                    <button type="button" class="btn btn-ghost btn-sm" (click)="loadPatients()">Réessayer</button>
                  </div>
                } @else if (factureForm.controls.patientId.touched && factureForm.controls.patientId.invalid) {
                  <small class="text-danger">Veuillez sélectionner un patient.</small>
                } @else if (selectedPatientSummary(); as sp) {
                  <small class="text-muted">ID Patient : #{{ sp.id }} · {{ sp.email }}</small>
                }
              </div>

              <div class="form-field full">
                <label class="form-label">Praticien <span class="req">*</span></label>
                <input class="form-control" formControlName="praticienNom" placeholder="Ex. Dr. Yassine Mansour" />
              </div>

              <div class="form-field full">
                <label class="form-label">Prestation <span class="req">*</span></label>
                <input class="form-control" formControlName="libelle" placeholder="Ex. Consultation spécialisée" />
              </div>

              <div class="form-field">
                <label class="form-label">Montant HT (DT) <span class="req">*</span></label>
                <input type="number" step="0.01" class="form-control" formControlName="montantHT" min="1" />
              </div>
              <div class="form-field">
                <label class="form-label">TVA (%)</label>
                <input type="number" step="0.5" class="form-control" formControlName="tva" min="0" />
              </div>

              <div class="form-field full">
                <label class="cnam-checkbox">
                  <input type="checkbox" formControlName="cnamAffilie" />
                  <span>
                    <strong>Patient affilié CNAM</strong>
                    <small class="text-muted"> (taux configuré actuel : {{ money(cnamConfig().tauxRemboursement) }}%)</small>
                  </span>
                </label>
              </div>

              <div class="form-field full">
                <div class="preview-box">
                  <div><span>Total TTC estimé</span><strong>{{ money(previewTotals().ttc) }} DT</strong></div>
                  <div><span>Remboursement CNAM estimé ({{ factureForm.controls.cnamAffilie.value ? money(cnamConfig().tauxRemboursement) : '0.00' }}%)</span><strong>{{ money(previewTotals().cnam) }} DT</strong></div>
                  <div class="preview-patient"><span>Reste à payer patient estimé</span><strong>{{ money(previewTotals().patient) }} DT</strong></div>
                  <div class="text-xs text-muted">Les montants définitifs sont calculés et vérifiés par le serveur.</div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="createModalOpen.set(false)" [disabled]="saving()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving() || factureForm.invalid">
                @if (saving()) { <span class="spinner spinner-sm"></span> }
                Créer la facture
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Paiement facture (partiel ou total) -->
    @if (payTarget(); as pt) {
      <div class="modal-backdrop" (click)="payTarget.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Régler la facture {{ pt.numero }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="payTarget.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body form-grid">
            <div class="form-field full">
              <div class="preview-box">
                <div><span>Total TTC</span><span>{{ money(pt.montantTTC) }} DT</span></div>
                @if (pt.cnamAffilie) {
                  <div><span>Prise en charge CNAM ({{ money(pt.tauxCnam) }}%)</span><span>- {{ money(pt.montantCnam) }} DT</span></div>
                }
                <div><span>Déjà payé (patient)</span><span>- {{ money(pt.montantPayePatient) }} DT</span></div>
                <div class="preview-patient"><span>Reste à payer patient</span><strong>{{ money(remainingOf(pt)) }} DT</strong></div>
              </div>
            </div>

            <div class="form-field full">
              <label class="form-label">Montant à régler (DT) <span class="req">*</span></label>
              <div class="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  [max]="remainingOf(pt)"
                  class="form-control"
                  [ngModel]="payMontant()"
                  (ngModelChange)="payMontant.set($event)"
                />
                <button type="button" class="btn btn-secondary btn-sm" (click)="setHalfAmount(pt)">50%</button>
                <button type="button" class="btn btn-secondary btn-sm" (click)="payMontant.set(remainingOf(pt))">Total</button>
              </div>
              @if (payAmountError(pt); as err) {
                <small class="text-danger">{{ err }}</small>
              } @else if (payMontant() < remainingOf(pt)) {
                <small class="text-info">Paiement partiel — la facture restera « Partiellement payée ».</small>
              }
            </div>

            <div class="form-field full">
              <label class="form-label">Méthode de paiement</label>
              <select class="form-control" [ngModel]="payMethode()" (ngModelChange)="payMethode.set($event)">
                <option value="ESPECES">Espèces</option>
                <option value="CARTE">Carte bancaire (sans stockage carte/CVV)</option>
                <option value="VIREMENT">Virement</option>
                <option value="CHEQUE">Chèque</option>
              </select>
              @if (payMethode() === 'CARTE') {
                <small class="text-muted">Aucun numéro de carte bancaire ni CVV n'est collecté ou stocké par MediLink.</small>
              }
            </div>

            <div class="form-field full">
              <label class="form-label">Référence (optionnelle)</label>
              <input
                class="form-control"
                placeholder="Ex. REC-2026-01 ou TPE-123"
                [ngModel]="payReference()"
                (ngModelChange)="payReference.set($event)"
              />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="payTarget.set(null)" [disabled]="saving()">Annuler</button>
            <button
              type="button"
              class="btn btn-primary"
              (click)="confirmPay()"
              [disabled]="saving() || payAmountError(pt) !== null"
            >
              @if (saving()) { <span class="spinner spinner-sm"></span> }
              Confirmer le paiement ({{ money(payMontant()) }} DT)
            </button>
          </div>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="cancelTarget() !== null"
      title="Annuler cette facture"
      [message]="'Voulez-vous annuler la facture ' + (cancelTarget()?.numero ?? '') + ' ?'"
      confirmLabel="Annuler la facture"
      (confirmed)="confirmCancel()"
      (cancelled)="cancelTarget.set(null)"
    />
  `,
  styles: `
    .flex-1 { flex: 1; }
    .justify-end { justify-content: flex-end; }
    .state-box { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 36px; }
    .cnam-config-card { padding: 16px 20px; border-left: 4px solid var(--ml-violet, #6d5bd0); }
    .cnam-config-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .cnam-config-actions { display: flex; align-items: center; gap: 10px; }
    .cnam-rate-input { position: relative; width: 110px; }
    .cnam-rate-input input { padding-right: 28px; text-align: right; font-weight: 700; }
    .cnam-rate-input .pct { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: var(--ml-text-muted); font-weight: 600; }
    .breakdown-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
    @media (max-width: 720px) { .breakdown-grid { grid-template-columns: 1fr; } }
    .cnam-box { padding: 14px; border-radius: 10px; background: #f8f7ff; border: 1px solid #e4e0fb; }
    .totals-box {
      display: flex; flex-direction: column; gap: 6px; padding: 14px;
      border-radius: 10px; background: var(--ml-surface-alt, #f6f8fb); border: 1px solid var(--ml-border);
      font-size: 0.88rem; color: var(--ml-text-secondary);
    }
    .totals-box div { display: flex; justify-content: space-between; }
    .totals-box .sub-strong { font-weight: 600; color: var(--ml-navy); border-top: 1px dashed var(--ml-border); padding-top: 6px; }
    .totals-box .grand {
      border-top: 1px solid var(--ml-border); padding-top: 8px; margin-top: 4px;
      font-size: 1.05rem; color: var(--ml-navy); font-weight: 700;
    }
    .cnam-checkbox { display: flex; align-items: center; gap: 10px; cursor: pointer; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--ml-border); background: #f8f7ff; }
    .cnam-checkbox input { width: 17px; height: 17px; accent-color: var(--ml-turquoise); }
    .preview-box {
      display: flex; flex-direction: column; gap: 5px; padding: 12px 14px;
      border-radius: 10px; background: #f6f9fc; border: 1px solid var(--ml-border); font-size: 0.85rem;
    }
    .preview-box div { display: flex; justify-content: space-between; }
    .preview-patient { border-top: 1px solid var(--ml-border); padding-top: 6px; color: var(--ml-navy); font-size: 0.96rem; }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 6px; border-radius: 5px; font-size: 0.78rem; }
  `,
})
export class Facturation implements OnInit {
  private readonly api = inject(FacturationService);
  private readonly identiteApi = inject(IdentiteService);
  private readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly tab = signal<'factures' | 'paiements'>('factures');
  readonly search = signal('');
  readonly statutFilter = signal('');
  readonly page = signal(1);
  readonly apiLive = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly cnamConfig = signal<CnamConfig>({ tauxRemboursement: 0 });
  readonly cnamRateDraft = signal<number>(0);
  readonly cnamSaving = signal(false);
  readonly cnamRefDraft = signal('');

  readonly patients = signal<PatientSummary[]>([]);
  readonly patientsLoading = signal(false);
  readonly patientsError = signal<string | null>(null);

  readonly factures = signal<Facture[]>([]);
  readonly paiements = signal<Paiement[]>([]);
  readonly selectedFacture = signal<Facture | null>(null);
  readonly createModalOpen = signal(false);
  readonly payTarget = signal<Facture | null>(null);
  readonly payMontant = signal<number>(0);
  readonly payMethode = signal<Paiement['methode']>('ESPECES');
  readonly payReference = signal('');
  readonly cancelTarget = signal<Facture | null>(null);

  readonly isAdmin = computed(() => this.auth.activeRole() === 'ADMIN');
  readonly isMedecin = computed(() => this.auth.activeRole() === 'MEDECIN');
  readonly isPatient = computed(() => this.auth.activeRole() === 'PATIENT');
  readonly canManage = computed(() => this.auth.hasRole(['MEDECIN', 'ADMIN']));

  readonly factureForm = this.fb.nonNullable.group({
    patientId: [0, [Validators.required, Validators.min(1)]],
    patientNom: ['', [Validators.required, Validators.minLength(2)]],
    praticienNom: ['', [Validators.required, Validators.minLength(2)]],
    libelle: ['Consultation médicale', [Validators.required]],
    montantHT: [60, [Validators.required, Validators.min(1)]],
    tva: [7, [Validators.required, Validators.min(0)]],
    cnamAffilie: [false],
  });

  readonly selectedPatientSummary = computed(() => {
    const id = this.factureForm.controls.patientId.value;
    return this.patients().find((p) => p.id === id) ?? null;
  });

  readonly factureColumns: TableColumn[] = [
    { key: 'numero', label: 'N° Facture' },
    { key: 'patient', label: 'Patient' },
    { key: 'praticien', label: 'Praticien' },
    { key: 'emission', label: 'Émission' },
    { key: 'ttc', label: 'Total TTC', align: 'right' },
    { key: 'cnam', label: 'CNAM', align: 'right' },
    { key: 'reste', label: 'Reste patient', align: 'right' },
    { key: 'statut', label: 'Statut' },
    { key: 'actions', label: 'Actions', align: 'right' },
  ];

  readonly paiementColumns: TableColumn[] = [
    { key: 'ref', label: 'Référence' },
    { key: 'facture', label: 'Facture' },
    { key: 'patient', label: 'Patient' },
    { key: 'date', label: 'Date' },
    { key: 'methode', label: 'Méthode' },
    { key: 'montant', label: 'Montant', align: 'right' },
    { key: 'statut', label: 'Statut' },
  ];

  readonly filteredFactures = computed(() => {
    const q = this.search().toLowerCase().trim();
    const s = this.statutFilter();
    return this.factures().filter(
      (f) =>
        (!q ||
          f.numero.toLowerCase().includes(q) ||
          f.patientNom.toLowerCase().includes(q) ||
          f.praticienNom.toLowerCase().includes(q)) &&
        (!s || f.statut === s)
    );
  });

  readonly pagedFactures = computed(() => {
    const start = (this.page() - 1) * 8;
    return this.filteredFactures().slice(start, start + 8);
  });

  readonly filteredPaiements = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.paiements().filter(
      (p) =>
        !q ||
        p.reference.toLowerCase().includes(q) ||
        p.patientNom.toLowerCase().includes(q) ||
        p.factureNumero.toLowerCase().includes(q)
    );
  });

  readonly pagedPaiements = computed(() => {
    const start = (this.page() - 1) * 8;
    return this.filteredPaiements().slice(start, start + 8);
  });

  ngOnInit(): void {
    this.loadData();
  }

  money(val: number | undefined | null): string {
    return Number(val ?? 0).toFixed(2);
  }

  patientShareOf(f: Facture): number {
    if (f.montantPatient !== undefined && f.montantPatient !== null) return Number(f.montantPatient);
    return Math.max(0, Number(f.montantTTC) - Number(f.montantCnam ?? 0));
  }

  remainingOf(f: Facture): number {
    if (f.statut === 'ANNULEE' || f.statut === 'PAYEE') return 0;
    if (f.resteAPayerPatient !== undefined && f.resteAPayerPatient !== null) {
      return Math.max(0, Number(f.resteAPayerPatient));
    }
    return Math.max(0, this.patientShareOf(f) - Number(f.montantPayePatient ?? 0));
  }

  isUnpaid(f: Facture): boolean {
    return (
      f.statut === 'EN_ATTENTE' ||
      f.statut === 'PARTIELLEMENT_PAYEE' ||
      f.statut === 'NON_PAYEE' ||
      f.statut === 'EN_RETARD'
    );
  }

  canPay(f: Facture): boolean {
    if (!this.isUnpaid(f) || this.remainingOf(f) <= 0) return false;
    return this.isPatient() || this.isMedecin() || this.isAdmin();
  }

  paymentsForFacture(factureId: string): Paiement[] {
    return this.paiements().filter((p) => p.factureId === factureId);
  }

  cnamStatutShort(s?: StatutCnam): string {
    if (s === 'CONFIRME') return 'Confirmé';
    if (s === 'REJETE') return 'Rejeté';
    if (s === 'EN_ATTENTE') return 'En attente';
    return '—';
  }

  methodeLabel(m: string): string {
    if (m === 'CARTE') return 'Carte';
    if (m === 'ESPECES') return 'Espèces';
    if (m === 'VIREMENT') return 'Virement';
    if (m === 'CHEQUE') return 'Chèque';
    return m;
  }

  previewTotals(): { ttc: number; cnam: number; patient: number } {
    const ht = Math.max(0, Number(this.factureForm.controls.montantHT.value) || 0);
    const tva = Math.max(0, Number(this.factureForm.controls.tva.value) || 0);
    const ttc = Math.round(ht * (1 + tva / 100) * 100) / 100;
    const rate = this.factureForm.controls.cnamAffilie.value ? Number(this.cnamConfig().tauxRemboursement || 0) : 0;
    const cnam = Math.round(((ttc * rate) / 100) * 100) / 100;
    const patient = Math.max(0, Math.round((ttc - cnam) * 100) / 100);
    return { ttc, cnam, patient };
  }

  loadData(): void {
    if (this.auth.isDemoMode()) {
      this.apiLive.set(false);
      this.factures.set(this.demo.factures());
      this.paiements.set(this.demo.paiements());
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    const user = this.auth.currentUser();
    const patientId = this.auth.activeRole() === 'PATIENT' && user?.id ? user.id : undefined;

    this.api.getCnamConfig().subscribe({
      next: (cfg) => {
        this.cnamConfig.set(cfg);
        this.cnamRateDraft.set(Number(cfg.tauxRemboursement ?? 0));
      },
      error: () => {},
    });

    this.api.listFactures(patientId).subscribe({
      next: (list) => {
        this.apiLive.set(true);
        this.factures.set(list);
        this.api.listPaiements().subscribe({
          next: (pays) => {
            this.paiements.set(pays);
            this.loading.set(false);
          },
          error: () => this.loading.set(false),
        });
      },
      error: (err) => {
        this.apiLive.set(false);
        this.loading.set(false);
        this.loadError.set(
          err.error?.message || "Impossible de charger les factures depuis facturation-service (:8083)."
        );
      },
    });
  }

  saveCnamConfig(): void {
    const rate = Number(this.cnamRateDraft());
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      this.notifications.error('Le taux CNAM doit être compris entre 0% et 100%.');
      return;
    }
    if (this.auth.isDemoMode()) {
      this.cnamConfig.set({ tauxRemboursement: rate, updatedBy: 'Admin (Démo)', updatedAt: new Date().toISOString() });
      this.notifications.info(`Taux CNAM mis à jour localement (${rate.toFixed(2)}%).`);
      return;
    }
    this.cnamSaving.set(true);
    this.api.updateCnamConfig(rate).subscribe({
      next: (cfg) => {
        this.cnamSaving.set(false);
        this.cnamConfig.set(cfg);
        this.cnamRateDraft.set(Number(cfg.tauxRemboursement));
        this.notifications.success(`Taux CNAM enregistré à ${Number(cfg.tauxRemboursement).toFixed(2)}%.`);
      },
      error: (err) => {
        this.cnamSaving.set(false);
        this.notifications.error(err.error?.message || 'Impossible de mettre à jour le taux CNAM.');
      },
    });
  }

  openCreateModal(): void {
    this.factureForm.reset({
      patientId: 0,
      patientNom: '',
      praticienNom: this.auth.hasRole(['MEDECIN']) ? this.auth.displayName() : '',
      libelle: 'Consultation médicale',
      montantHT: 60,
      tva: 7,
      cnamAffilie: false,
    });
    this.createModalOpen.set(true);
    this.loadPatients();
  }

  loadPatients(): void {
    if (this.auth.isDemoMode()) {
      this.patientsError.set(null);
      const demoPatients: PatientSummary[] = this.demo
        .users()
        .filter((u) => u.roles.includes('PATIENT'))
        .map((u) => ({
          id: u.id,
          prenom: u.prenom,
          nom: u.nom,
          email: u.email,
          telephone: u.telephone,
          photoUrl: u.photoUrl,
          statut: u.statut ?? 'ACTIF',
        }));
      this.patients.set(demoPatients);
      return;
    }

    this.patientsLoading.set(true);
    this.patientsError.set(null);
    this.identiteApi.listAuthorizedPatients().subscribe({
      next: (list) => {
        this.patients.set(list);
        this.patientsLoading.set(false);
      },
      error: (err) => {
        this.patientsLoading.set(false);
        this.patientsError.set(
          err.error?.detail || err.error?.message || 'Impossible de charger les patients depuis identite-service.'
        );
      },
    });
  }

  onPatientSelect(rawId: string | number): void {
    const id = Number(rawId);
    const patient = this.patients().find((p) => p.id === id);
    if (!patient) {
      this.factureForm.patchValue({ patientId: 0, patientNom: '' });
      this.factureForm.controls.patientId.markAsTouched();
      return;
    }
    const fullName = `${patient.prenom ? patient.prenom + ' ' : ''}${patient.nom}`.trim();
    this.factureForm.patchValue({
      patientId: patient.id,
      patientNom: fullName,
    });
  }

  patientLabel(p: PatientSummary): string {
    const fullName = `${p.prenom ? p.prenom + ' ' : ''}${p.nom}`.trim();
    return `${fullName} (ID #${p.id})`;
  }

  createFacture(): void {
    if (this.factureForm.invalid) {
      this.factureForm.markAllAsTouched();
      return;
    }
    const v = this.factureForm.getRawValue();
    const payload: Partial<Facture> = {
      patientId: Number(v.patientId),
      patientNom: v.patientNom.trim(),
      praticienNom: v.praticienNom.trim(),
      montantHT: Number(v.montantHT),
      tva: Number(v.tva),
      cnamAffilie: Boolean(v.cnamAffilie),
      lignes: [{ libelle: v.libelle.trim(), quantite: 1, prixUnitaire: Number(v.montantHT) }],
    };

    if (this.auth.isDemoMode()) {
      const prev = this.previewTotals();
      const rate = v.cnamAffilie ? Number(this.cnamConfig().tauxRemboursement || 0) : 0;
      const local: Facture = {
        ...(payload as Facture),
        id: `fac-demo-${Date.now()}`,
        numero: `ML-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        dateEmission: new Date().toISOString().slice(0, 10),
        dateEcheance: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
        montantTTC: prev.ttc,
        tauxCnam: rate,
        montantCnam: prev.cnam,
        montantPatient: prev.patient,
        montantPayePatient: 0,
        resteAPayerPatient: prev.patient,
        cnamStatut: v.cnamAffilie && prev.cnam > 0 ? 'EN_ATTENTE' : 'NON_APPLICABLE',
        statut: 'EN_ATTENTE',
      };
      this.factures.update((l) => [local, ...l]);
      this.createModalOpen.set(false);
      this.notifications.info('Facture ajoutée localement (mode démonstration).');
      return;
    }

    this.saving.set(true);
    this.api.createFacture(payload).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.factures.update((l) => [created, ...l]);
        this.createModalOpen.set(false);
        this.notifications.success(`Facture ${created.numero} créée.`);
      },
      error: (err) => {
        this.saving.set(false);
        this.notifications.error(err.error?.message || 'Erreur lors de la création de la facture.');
      },
    });
  }

  openPayModal(f: Facture): void {
    this.payTarget.set(f);
    this.payMontant.set(this.remainingOf(f));
    this.payMethode.set('ESPECES');
    this.payReference.set('');
  }

  setHalfAmount(f: Facture): void {
    const half = Math.round((this.remainingOf(f) / 2) * 100) / 100;
    this.payMontant.set(Math.max(0.01, half));
  }

  payAmountError(f: Facture): string | null {
    const amt = Number(this.payMontant());
    const rem = this.remainingOf(f);
    if (!Number.isFinite(amt) || amt <= 0) return 'Le montant doit être strictement positif.';
    if (amt > rem + 0.001) return `Le montant ne peut pas dépasser le reste à payer (${this.money(rem)} DT).`;
    return null;
  }

  confirmPay(): void {
    const f = this.payTarget();
    if (!f || !this.canPay(f) || this.payAmountError(f)) return;
    const montant = Math.round(Number(this.payMontant()) * 100) / 100;

    if (this.auth.isDemoMode()) {
      const paid = Math.round(((f.montantPayePatient ?? 0) + montant) * 100) / 100;
      const rem = Math.max(0, Math.round((this.patientShareOf(f) - paid) * 100) / 100);
      const nextStatut = rem <= 0 ? 'PAYEE' : 'PARTIELLEMENT_PAYEE';
      this.factures.update((l) =>
        l.map((x) => (x.id === f.id ? { ...x, montantPayePatient: paid, resteAPayerPatient: rem, statut: nextStatut } : x))
      );
      this.paiements.update((l) => [
        {
          id: `pay-demo-${Date.now()}`,
          factureId: f.id,
          factureNumero: f.numero,
          patientNom: f.patientNom,
          date: new Date().toISOString().slice(0, 10),
          montant,
          methode: this.payMethode(),
          reference: this.payReference().trim() || `REF-${Date.now().toString().slice(-5)}`,
          statut: 'VALIDE',
        },
        ...l,
      ]);
      this.payTarget.set(null);
      this.notifications.info('Paiement enregistré localement (mode démonstration).');
      return;
    }

    this.saving.set(true);
    this.api
      .createPaiement({
        factureId: f.id,
        montant,
        methode: this.payMethode(),
        reference: this.payReference().trim() || undefined,
      })
      .subscribe({
        next: (p) => {
          this.saving.set(false);
          this.payTarget.set(null);
          this.paiements.update((l) => [p, ...l]);
          this.api.getFacture(f.id).subscribe({
            next: (updated) => {
              this.factures.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
            },
            error: () => this.loadData(),
          });
          this.notifications.success(`Paiement ${p.reference} (${this.money(p.montant)} DT) enregistré.`);
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.message || 'Erreur lors du paiement.');
        },
      });
  }

  setCnamStatut(fac: Facture, statut: 'CONFIRME' | 'REJETE'): void {
    if (this.auth.isDemoMode()) {
      this.notifications.info('Confirmation CNAM disponible en mode connecté.');
      return;
    }
    this.saving.set(true);
    this.api
      .updateCnamStatut(fac.id, { statut, reference: this.cnamRefDraft().trim() || undefined })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.cnamRefDraft.set('');
          this.factures.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
          this.selectedFacture.set(updated);
          this.notifications.success(`Statut CNAM mis à jour : ${statut}.`);
        },
        error: (err) => {
          this.saving.set(false);
          this.notifications.error(err.error?.message || 'Impossible de mettre à jour le statut CNAM.');
        },
      });
  }

  confirmCancel(): void {
    const f = this.cancelTarget();
    if (!f) return;
    if (this.auth.isDemoMode()) {
      this.factures.update((l) => l.map((x) => (x.id === f.id ? { ...x, statut: 'ANNULEE', resteAPayerPatient: 0 } : x)));
      this.cancelTarget.set(null);
      this.notifications.info('Facture annulée localement.');
      return;
    }

    this.api.annulerFacture(f.id).subscribe({
      next: (updated) => {
        this.factures.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
        this.cancelTarget.set(null);
        this.notifications.success(`Facture ${updated.numero} annulée.`);
      },
      error: (err) => {
        this.cancelTarget.set(null);
        this.notifications.error(err.error?.message || "Impossible d'annuler cette facture.");
      },
    });
  }

  printFacture(f: Facture): void {
    const lines = (f.lignes ?? [])
      .map(
        (l) =>
          `<tr><td>${l.libelle}</td><td style="text-align:center">${l.quantite}</td><td style="text-align:right">${this.money(l.prixUnitaire)} DT</td><td style="text-align:right">${this.money(l.quantite * l.prixUnitaire)} DT</td></tr>`
      )
      .join('');
    const win = window.open('', '_blank', 'width=820,height=900');
    if (!win) {
      this.notifications.warning('Autorisez les fenêtres contextuelles pour imprimer la facture en PDF.');
      return;
    }
    win.document.write(`
      <html><head><title>Facture ${f.numero}</title>
      <style>
        body{font-family:Segoe UI,Arial,sans-serif;color:#10264b;padding:36px;max-width:740px;margin:auto}
        .head{display:flex;justify-content:space-between;border-bottom:2px solid #12b8b0;padding-bottom:16px;margin-bottom:24px}
        h1{margin:0;font-size:24px} h2{margin:0;font-size:18px;color:#12b8b0}
        table{width:100%;border-collapse:collapse;margin:18px 0}
        th,td{border:1px solid #d9e2ec;padding:9px 10px;font-size:13px}
        th{background:#f0f4f8;text-align:left}
        .totals{width:320px;margin-left:auto;font-size:13px}
        .totals div{display:flex;justify-content:space-between;padding:5px 0}
        .grand{border-top:2px solid #10264b;font-weight:700;font-size:16px;margin-top:6px;padding-top:8px}
        @media print { button { display:none } }
      </style></head><body>
      <div class="head">
        <div><h1>MediLink — Facture Médicale</h1><div>N° <strong>${f.numero}</strong> · Émise le ${f.dateEmission}</div></div>
        <div style="text-align:right"><h2>${f.statut}</h2><div>Échéance : ${f.dateEcheance}</div></div>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:20px">
        <div><strong>Patient :</strong> ${f.patientNom} (#${f.patientId})<br/><strong>CNAM :</strong> ${f.cnamAffilie ? `Affilié (${this.money(f.tauxCnam)}% — ${this.cnamStatutShort(f.cnamStatut)})` : 'Non affilié'}</div>
        <div style="text-align:right"><strong>Praticien :</strong> ${f.praticienNom}</div>
      </div>
      <table><thead><tr><th>Prestation</th><th style="text-align:center">Qté</th><th style="text-align:right">Prix unit.</th><th style="text-align:right">Total HT</th></tr></thead><tbody>${lines}</tbody></table>
      <div class="totals">
        <div><span>Total HT</span><span>${this.money(f.montantHT)} DT</span></div>
        <div><span>TVA (${this.money(f.tva)}%)</span><span>${this.money(f.montantTTC - f.montantHT)} DT</span></div>
        <div><strong>Total TTC</strong><strong>${this.money(f.montantTTC)} DT</strong></div>
        <div><span>Part CNAM</span><span>- ${this.money(f.montantCnam)} DT</span></div>
        <div><strong>Part patient</strong><strong>${this.money(this.patientShareOf(f))} DT</strong></div>
        <div><span>Déjà payé</span><span>- ${this.money(f.montantPayePatient)} DT</span></div>
        <div class="grand"><span>Reste à payer</span><span>${this.money(this.remainingOf(f))} DT</span></div>
      </div>
      <div style="margin-top:36px;text-align:center"><button onclick="window.print()">Imprimer / Enregistrer en PDF</button></div>
      </body></html>
    `);
    win.document.close();
  }

  totalFacture(): string {
    return this.factures()
      .filter((f) => f.statut !== 'ANNULEE')
      .reduce((acc, f) => acc + Number(f.montantTTC || 0), 0)
      .toFixed(2);
  }

  totalCnamPending(): string {
    return this.factures()
      .filter((f) => f.statut !== 'ANNULEE' && f.cnamAffilie && f.cnamStatut === 'EN_ATTENTE')
      .reduce((acc, f) => acc + Number(f.montantCnam || 0), 0)
      .toFixed(2);
  }

  totalCnamConfirmed(): string {
    return this.factures()
      .filter((f) => f.statut !== 'ANNULEE' && f.cnamAffilie && f.cnamStatut === 'CONFIRME')
      .reduce((acc, f) => acc + Number(f.montantCnam || 0), 0)
      .toFixed(2);
  }

  totalRemainingPatient(): string {
    return this.factures()
      .filter((f) => f.statut !== 'ANNULEE')
      .reduce((acc, f) => acc + this.remainingOf(f), 0)
      .toFixed(2);
  }

  totalPaidPatient(): string {
    return this.factures()
      .filter((f) => f.statut !== 'ANNULEE')
      .reduce((acc, f) => acc + Number(f.montantPayePatient ?? (f.statut === 'PAYEE' ? this.patientShareOf(f) : 0)), 0)
      .toFixed(2);
  }
}
