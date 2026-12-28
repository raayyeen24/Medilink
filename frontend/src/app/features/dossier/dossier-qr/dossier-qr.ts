import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../../shared/components/icon/icon';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { QrMedicalStatus, QrVerificationResponse } from '../../../shared/models';
import { DossierService } from '../dossier.service';

@Component({
  selector: 'app-dossier-qr',
  imports: [FormsModule, Icon, PageHeader, StatusBadge],
  template: `
    <app-page-header
      [title]="isMedecin() ? 'Vérification QR Code Médical' : 'Mon QR Code Médical'"
      [subtitle]="isMedecin() ? 'Vérifiez un code patient et consultez uniquement les informations d’urgence autorisées.' : 'Identifiant médical unique et token sécurisé. Aucune donnée médicale n’est inscrite directement dans le QR Code.'"
      [breadcrumbs]="[
        { label: isMedecin() ? 'Espace Praticien' : 'Dossier médical', route: isMedecin() ? '/praticien/dashboard' : '/dossier' },
        { label: 'QR Médical' }
      ]"
    />

    @if (isPatient()) {
      @if (status(); as s) {
        <div class="grid grid-2 mb-4">
          <div class="card p-4">
            <div class="flex items-center justify-between mb-3">
              <div>
                <div class="text-xs text-muted">Identifiant médical</div>
                <strong style="font-size:1.15rem;color:var(--ml-navy)">{{ s.identifiantMedical }}</strong>
              </div>
              <app-status-badge [status]="s.statut" />
            </div>

            @if (qrContent()) {
              <div class="qr-box">
                <div class="text-xs fw-600 mb-1" style="color:var(--ml-navy)">Contenu opaque du QR Code (usage immédiat) :</div>
                <code class="qr-code-text">{{ qrContent() }}</code>
                <div class="text-xs text-muted mt-2">
                  Pour votre sécurité, ce token n'est stocké que sous forme hachée (SHA-256) sur le serveur.
                </div>
              </div>
            } @else {
              <div class="alert alert-warning mb-3">
                <app-icon name="info" [size]="16" />
                <span>Cliquez sur « Générer / Renouveler » pour émettre un nouveau token sécurisé.</span>
              </div>
            }

            @if (s.dateExpiration) {
              <div class="text-xs text-muted mt-2">Expiration : {{ s.dateExpiration.slice(0, 10) }}</div>
            }

            <div class="flex gap-2 mt-4 flex-wrap">
              <button type="button" class="btn btn-primary btn-sm" (click)="generer()">
                <app-icon name="refresh" [size]="14" /> Générer / Renouveler
              </button>
              @if (s.statut === 'ACTIF') {
                <button type="button" class="btn btn-danger-soft btn-sm" (click)="revoquer()">Révoquer</button>
              }
              @if (qrContent()) {
                <button type="button" class="btn btn-secondary btn-sm" (click)="imprimer()">
                  <app-icon name="download" [size]="14" /> Imprimer
                </button>
              }
            </div>
          </div>

          <div class="card p-4">
            <h3 class="mb-3">Informations partageables (consentement)</h3>
            <div class="form-grid">
              <div class="form-field full">
                <label class="form-label">Groupe sanguin</label>
                <input class="form-control" [ngModel]="groupeSanguin()" (ngModelChange)="groupeSanguin.set($event)" placeholder="Ex. O+" />
              </div>
              <div class="form-field full">
                <label class="form-label">Allergies (séparées par des virgules)</label>
                <input class="form-control" [ngModel]="allergiesText()" (ngModelChange)="allergiesText.set($event)" />
              </div>
              <div class="form-field full">
                <label class="form-label">Traitements importants</label>
                <input class="form-control" [ngModel]="traitementsText()" (ngModelChange)="traitementsText.set($event)" />
              </div>
              <div class="form-field full">
                <label class="form-label">Antécédents</label>
                <input class="form-control" [ngModel]="antecedentsText()" (ngModelChange)="antecedentsText.set($event)" />
              </div>
              <div class="form-field full">
                <label class="form-label">Contact d'urgence</label>
                <input class="form-control" [ngModel]="contactUrgence()" (ngModelChange)="contactUrgence.set($event)" />
              </div>
              <div class="form-field full consents">
                <label><input type="checkbox" [ngModel]="pGroupe()" (ngModelChange)="pGroupe.set($event)" /> Partager groupe sanguin (si vérifié)</label>
                <label><input type="checkbox" [ngModel]="pAllergies()" (ngModelChange)="pAllergies.set($event)" /> Partager allergies</label>
                <label><input type="checkbox" [ngModel]="pTraitements()" (ngModelChange)="pTraitements.set($event)" /> Partager traitements</label>
                <label><input type="checkbox" [ngModel]="pAntecedents()" (ngModelChange)="pAntecedents.set($event)" /> Partager antécédents</label>
                <label><input type="checkbox" [ngModel]="pContact()" (ngModelChange)="pContact.set($event)" /> Partager contact d'urgence</label>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm mt-3" (click)="saveProfil()">Enregistrer mes préférences</button>
          </div>
        </div>

        <div class="card p-4">
          <h3 class="mb-2">Journal des consultations de mon QR Code</h3>
          @if ((s.historiqueScans ?? []).length === 0) {
            <div class="text-sm text-muted">Aucune consultation enregistrée.</div>
          } @else {
            <div class="table-wrap">
              <table class="ml-table">
                <thead><tr><th>Date</th><th>Utilisateur</th><th>Rôle</th><th>Motif</th><th>Résultat</th></tr></thead>
                <tbody>
                  @for (a of s.historiqueScans ?? []; track a.id) {
                    <tr>
                      <td>{{ a.timestamp.slice(0, 19).replace('T', ' ') }}</td>
                      <td>{{ a.scannerEmail || ('#' + a.scannerUserId) }}</td>
                      <td>{{ a.scannerRole }}</td>
                      <td>{{ a.motif || '—' }} @if (a.accesUrgence) { <span class="chip">URGENCE</span> }</td>
                      <td><app-status-badge [status]="a.autorise ? 'VALIDE' : 'REFUSE'" [label]="a.statutResultat" /></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      }
    } @else if (isMedecin()) {
      <div class="card p-4 mb-4">
        <h3 class="mb-3">Vérifier un QR Code médical</h3>
        <div class="form-grid">
          <div class="form-field full">
            <label class="form-label">Code QR scanné ou saisi manuellement</label>
            <input class="form-control" [ngModel]="scanInput()" (ngModelChange)="scanInput.set($event)" placeholder="medilink-qr://..." />
          </div>
          <div class="form-field full">
            <label class="form-label">Motif de consultation</label>
            <input class="form-control" [ngModel]="scanMotif()" (ngModelChange)="scanMotif.set($event)" placeholder="Consultation, urgence..." />
          </div>
          <div class="form-field full">
            <label class="flex items-center gap-2 text-sm">
              <input type="checkbox" [ngModel]="scanUrgence()" (ngModelChange)="scanUrgence.set($event)" />
              <span>Procédure d'urgence (accès audité et journalisé)</span>
            </label>
          </div>
        </div>
        <button type="button" class="btn btn-primary mt-3" (click)="verifier()" [disabled]="!scanInput().trim()">
          Vérifier le QR Code
        </button>
      </div>

      @if (verifyResult(); as vr) {
        <div class="card p-4">
          <div class="alert mb-3" [class.alert-success]="vr.valide" [class.alert-danger]="!vr.valide">
            <app-icon [name]="vr.valide ? 'check-circle' : 'alert'" [size]="18" />
            <span>{{ vr.message }}</span>
          </div>
          @if (vr.valide) {
            <div class="grid grid-2 text-sm">
              <div><strong>Identifiant médical :</strong> {{ vr.identifiantMedical }}</div>
              <div><strong>Groupe sanguin :</strong> {{ vr.groupeSanguin || 'Non partagé / non vérifié' }}</div>
              <div><strong>Allergies :</strong> {{ vr.allergies.length ? vr.allergies.join(', ') : 'Aucune / non partagée' }}</div>
              <div><strong>Traitements :</strong> {{ vr.traitements.length ? vr.traitements.join(', ') : 'Aucun / non partagé' }}</div>
              <div><strong>Antécédents :</strong> {{ vr.antecedents.length ? vr.antecedents.join(', ') : 'Aucun / non partagé' }}</div>
              <div><strong>Contact d'urgence :</strong> {{ vr.contactUrgence || 'Non partagé' }}</div>
            </div>
          }
        </div>
      }
    }
  `,
  styles: `
    .qr-box { padding: 14px; border-radius: 10px; background: #f4fcfa; border: 1px solid #cceee9; word-break: break-all; }
    .qr-code-text { font-size: 0.78rem; color: var(--ml-navy); }
    .consents { display: flex; flex-direction: column; gap: 6px; font-size: 0.86rem; }
  `,
})
export class DossierQr implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly dossierApi = inject(DossierService);
  private readonly notifications = inject(NotificationService);

  readonly isPatient = computed(() => this.auth.activeRole() === 'PATIENT');
  readonly isMedecin = computed(() => this.auth.activeRole() === 'MEDECIN');
  readonly status = signal<QrMedicalStatus | null>(null);
  readonly qrContent = signal<string>('');

  readonly groupeSanguin = signal('');
  readonly allergiesText = signal('');
  readonly traitementsText = signal('');
  readonly antecedentsText = signal('');
  readonly contactUrgence = signal('');
  readonly pGroupe = signal(false);
  readonly pAllergies = signal(true);
  readonly pTraitements = signal(false);
  readonly pAntecedents = signal(false);
  readonly pContact = signal(false);

  readonly scanInput = signal('');
  readonly scanMotif = signal('');
  readonly scanUrgence = signal(false);
  readonly verifyResult = signal<QrVerificationResponse | null>(null);

  ngOnInit(): void {
    if (this.isPatient()) {
      this.loadMe();
    }
  }

  loadMe(): void {
    this.dossierApi.getQrMe().subscribe({
      next: (s) => {
        this.status.set(s);
        this.groupeSanguin.set(s.groupeSanguin || '');
        this.allergiesText.set((s.allergies ?? []).join(', '));
        this.traitementsText.set((s.traitements ?? []).join(', '));
        this.antecedentsText.set((s.antecedents ?? []).join(', '));
        this.contactUrgence.set(s.contactUrgence || '');
        this.pGroupe.set(s.partagerGroupeSanguin);
        this.pAllergies.set(s.partagerAllergies);
        this.pTraitements.set(s.partagerTraitements);
        this.pAntecedents.set(s.partagerAntecedents);
        this.pContact.set(s.partagerContactUrgence);
      },
      error: (err) => this.notifications.error(err.error?.message || 'Impossible de charger votre QR Code.'),
    });
  }

  generer(): void {
    this.dossierApi.genererQr().subscribe({
      next: (res) => {
        this.status.set(res);
        this.qrContent.set(res.qrContent || '');
        this.notifications.success('Nouveau QR Code médical généré.');
      },
      error: (err) => this.notifications.error(err.error?.message || 'Erreur lors de la génération.'),
    });
  }

  revoquer(): void {
    this.dossierApi.revoquerQr().subscribe({
      next: (res) => {
        this.status.set(res);
        this.qrContent.set('');
        this.notifications.info('QR Code médical révoqué immédiatement.');
      },
      error: (err) => this.notifications.error(err.error?.message || 'Erreur lors de la révocation.'),
    });
  }

  saveProfil(): void {
    const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
    this.dossierApi
      .updateQrProfil({
        groupeSanguin: this.groupeSanguin().trim() || null,
        allergies: split(this.allergiesText()),
        traitements: split(this.traitementsText()),
        antecedents: split(this.antecedentsText()),
        contactUrgence: this.contactUrgence().trim() || null,
        partagerGroupeSanguin: this.pGroupe(),
        partagerAllergies: this.pAllergies(),
        partagerTraitements: this.pTraitements(),
        partagerAntecedents: this.pAntecedents(),
        partagerContactUrgence: this.pContact(),
      })
      .subscribe({
        next: (s) => {
          this.status.set(s);
          this.notifications.success('Préférences de partage enregistrées.');
        },
        error: (err) => this.notifications.error(err.error?.message || 'Erreur de sauvegarde.'),
      });
  }

  verifier(): void {
    this.dossierApi.verifierQr(this.scanInput().trim(), this.scanUrgence(), this.scanMotif().trim() || undefined).subscribe({
      next: (r) => this.verifyResult.set(r),
      error: (err) => this.notifications.error(err.error?.message || 'Erreur lors de la vérification.'),
    });
  }

  imprimer(): void {
    window.print();
  }
}
