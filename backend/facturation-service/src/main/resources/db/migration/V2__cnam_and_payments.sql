-- Safe idempotent migration for CNAM reimbursement and partial payment tracking
-- Preserves 100% of existing invoices and payments

CREATE TABLE IF NOT EXISTS cnam_configuration (
    id BIGINT PRIMARY KEY,
    taux_remboursement NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    updated_at TIMESTAMP NULL,
    updated_by VARCHAR(150) NULL
);

INSERT INTO cnam_configuration (id, taux_remboursement)
VALUES (1, 0.00)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE factures ADD COLUMN IF NOT EXISTS cnam_affilie BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE factures ADD COLUMN IF NOT EXISTS taux_cnam NUMERIC(5,2) NOT NULL DEFAULT 0.00;
ALTER TABLE factures ADD COLUMN IF NOT EXISTS montant_cnam NUMERIC(12,2) NOT NULL DEFAULT 0.00;
ALTER TABLE factures ADD COLUMN IF NOT EXISTS montant_patient NUMERIC(12,2) NOT NULL DEFAULT 0.00;
ALTER TABLE factures ADD COLUMN IF NOT EXISTS montant_paye_patient NUMERIC(12,2) NOT NULL DEFAULT 0.00;
ALTER TABLE factures ADD COLUMN IF NOT EXISTS reste_a_payer_patient NUMERIC(12,2) NOT NULL DEFAULT 0.00;
ALTER TABLE factures ADD COLUMN IF NOT EXISTS cnam_statut VARCHAR(32) NOT NULL DEFAULT 'NON_APPLICABLE';
ALTER TABLE factures ADD COLUMN IF NOT EXISTS cnam_reference_remboursement VARCHAR(80) NULL;
ALTER TABLE factures ADD COLUMN IF NOT EXISTS cnam_date_confirmation DATE NULL;

-- Backfill existing rows safely (never invent CNAM rates; keep existing TTC as patient amount)
UPDATE factures f
SET montant_patient = ROUND(f.montantttc::numeric, 2),
    montant_paye_patient = COALESCE((
        SELECT ROUND(SUM(p.montant)::numeric, 2)
        FROM paiements p
        WHERE p.facture_id = f.id AND p.statut = 'VALIDE'
    ), CASE WHEN f.statut = 'PAYEE' THEN ROUND(f.montantttc::numeric, 2) ELSE 0.00 END),
    reste_a_payer_patient = CASE
        WHEN f.statut = 'PAYEE' OR f.statut = 'ANNULEE' THEN 0.00
        ELSE GREATEST(
            0.00,
            ROUND(f.montantttc::numeric, 2) - COALESCE((
                SELECT ROUND(SUM(p.montant)::numeric, 2)
                FROM paiements p
                WHERE p.facture_id = f.id AND p.statut = 'VALIDE'
            ), 0.00)
        )
    END
WHERE f.montant_patient = 0.00 AND f.montantttc > 0;
