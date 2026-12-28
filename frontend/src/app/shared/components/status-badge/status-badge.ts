import { Component, computed, input } from '@angular/core';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'violet' | 'navy' | 'neutral';

@Component({
  selector: 'app-status-badge',
  template: `
    <span class="badge" [class]="'badge-' + resolvedVariant()">
      @if (dot()) {
        <span class="dot"></span>
      }
      {{ resolvedLabel() }}
    </span>
  `,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
    }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .badge-success { background: var(--ml-success-soft); color: #097254; }
    .badge-warning { background: var(--ml-warning-soft); color: #9c5712; }
    .badge-danger { background: var(--ml-danger-soft); color: #a12c36; }
    .badge-info { background: var(--ml-info-soft); color: #1d57a8; }
    .badge-violet { background: var(--ml-violet-soft); color: var(--ml-violet-dark); }
    .badge-navy { background: var(--ml-navy-soft); color: var(--ml-navy); }
    .badge-neutral { background: #eef2f7; color: var(--ml-text-secondary); }
  `,
})
export class StatusBadge {
  readonly status = input<string>('');
  readonly label = input<string>('');
  readonly variant = input<BadgeVariant | undefined>(undefined);
  readonly dot = input<boolean>(true);

  private readonly map: Record<string, { label: string; variant: BadgeVariant }> = {
    CONFIRME: { label: 'Confirmé', variant: 'success' },
    PAYEE: { label: 'Payée', variant: 'success' },
    PARTIELLEMENT_PAYEE: { label: 'Partiellement payée', variant: 'info' },
    NON_APPLICABLE: { label: 'Non applicable', variant: 'neutral' },
    REJETE: { label: 'Rejeté', variant: 'danger' },
    VALIDE: { label: 'Validé', variant: 'success' },
    ACTIF: { label: 'Actif', variant: 'success' },
    DISPONIBLE: { label: 'Disponible', variant: 'success' },
    OPERATIONNEL: { label: 'Opérationnel', variant: 'success' },
    TERMINE: { label: 'Terminé', variant: 'info' },
    PING_OK: { label: 'Ping OK', variant: 'info' },
    EN_ATTENTE: { label: 'En attente', variant: 'warning' },
    EN_ATTENTE_VALIDATION: { label: 'En attente validation', variant: 'warning' },
    REVOQUE: { label: 'Révoqué', variant: 'danger' },
    RADIOLOGIE: { label: 'Radiologie', variant: 'warning' },
    CERTIFICAT: { label: 'Certificat', variant: 'info' },
    NON_PAYEE: { label: 'Non payée', variant: 'warning' },
    EN_COURS: { label: 'En cours', variant: 'warning' },
    OCCUPE: { label: 'Occupé', variant: 'warning' },
    EN_RENOVATION: { label: 'En rénovation', variant: 'warning' },
    MAINTENANCE: { label: 'Maintenance', variant: 'warning' },
    EN_RETARD: { label: 'En retard', variant: 'danger' },
    REFUSE: { label: 'Refusé', variant: 'danger' },
    ANNULE: { label: 'Annulé', variant: 'danger' },
    ANNULEE: { label: 'Annulée', variant: 'danger' },
    ECHOUE: { label: 'Échoué', variant: 'danger' },
    SUSPENDU: { label: 'Suspendu', variant: 'danger' },
    INDISPONIBLE: { label: 'Indisponible', variant: 'danger' },
    INACTIF: { label: 'Inactif', variant: 'neutral' },
    NON_TESTE: { label: 'En attente API', variant: 'neutral' },
    PATIENT: { label: 'Patient', variant: 'info' },
    MEDECIN: { label: 'Praticien', variant: 'violet' },
    ADMIN: { label: 'Admin', variant: 'navy' },
    ORDONNANCE: { label: 'Ordonnance', variant: 'violet' },
    ANALYSE: { label: 'Analyse', variant: 'info' },
    COMPTE_RENDU: { label: 'Compte rendu', variant: 'success' },
    CABINET: { label: 'Cabinet', variant: 'navy' },
    TELECONSULTATION: { label: 'Téléconsultation', variant: 'violet' },
    DOMICILE: { label: 'À domicile', variant: 'warning' },
  };

  readonly resolvedLabel = computed(() => {
    if (this.label()) return this.label();
    return this.map[this.status()]?.label ?? this.status();
  });

  readonly resolvedVariant = computed<BadgeVariant>(() => {
    if (this.variant()) return this.variant()!;
    return this.map[this.status()]?.variant ?? 'neutral';
  });
}
