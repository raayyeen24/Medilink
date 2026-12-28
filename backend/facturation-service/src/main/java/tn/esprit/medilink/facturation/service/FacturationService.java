package tn.esprit.medilink.facturation.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.facturation.client.RendezVousFeignClient;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.dto.*;
import tn.esprit.medilink.facturation.entity.Facture;
import tn.esprit.medilink.facturation.entity.LigneFacture;
import tn.esprit.medilink.facturation.entity.Paiement;
import tn.esprit.medilink.facturation.entity.TarifPraticien;
import tn.esprit.medilink.facturation.messaging.FactureEventPublisher;
import tn.esprit.medilink.facturation.repository.FactureRepository;
import tn.esprit.medilink.facturation.repository.PaiementRepository;
import tn.esprit.medilink.facturation.repository.TarifPraticienRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FacturationService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private final FactureRepository factureRepository;
    private final PaiementRepository paiementRepository;
    private final TarifPraticienRepository tarifRepository;
    private final FactureEventPublisher factureEventPublisher;
    private final RendezVousFeignClient rendezVousFeignClient;
    private final CnamConfigService cnamConfigService;

    public List<FactureResponseDto> listFactures(JwtUserPrincipal principal, Long patientId, String statut) {
        List<Facture> base;
        if (principal.isAdmin()) {
            base = patientId != null
                    ? factureRepository.findByPatientIdOrderByDateEmissionDesc(patientId)
                    : factureRepository.findAllByOrderByDateEmissionDesc();
        } else if (principal.isMedecin()) {
            if (principal.userId() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité praticien non résolue.");
            }
            base = factureRepository.findByPraticienIdOrderByDateEmissionDesc(principal.userId()).stream()
                    .filter(f -> patientId == null || patientId.equals(f.getPatientId()))
                    .toList();
        } else if (principal.isPatient()) {
            if (principal.userId() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité patient non résolue.");
            }
            base = factureRepository.findByPatientIdOrderByDateEmissionDesc(principal.userId());
        } else {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rôle utilisateur non autorisé pour consulter les factures.");
        }

        if (statut != null && !statut.isBlank()) {
            base = base.stream()
                    .filter(f -> statut.equalsIgnoreCase(f.getStatut()))
                    .toList();
        }
        return base.stream().map(FactureResponseDto::fromEntity).toList();
    }

    public FactureResponseDto getFacture(String id, JwtUserPrincipal principal) {
        return FactureResponseDto.fromEntity(getFactureEntity(id, principal));
    }

    private Facture getFactureEntity(String id, JwtUserPrincipal principal) {
        Facture facture = factureRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Facture introuvable : " + id));
        assertCanView(facture, principal);
        return facture;
    }

    @Transactional
    public FactureResponseDto createFacture(FactureRequestDto request, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul un praticien ou administrateur peut émettre une facture.");
        }
        if (request.numero() != null && !request.numero().isBlank()
                && factureRepository.existsByNumeroIgnoreCase(request.numero().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce numéro de facture existe déjà.");
        }

        Facture facture = Facture.builder()
                .numero(request.numero() != null && !request.numero().isBlank() ? request.numero().trim() : null)
                .patientId(request.patientId())
                .patientNom(request.patientNom().trim())
                .praticienNom(request.praticienNom().trim())
                .praticienId(principal.isMedecin() && !principal.isAdmin() ? principal.userId() : request.praticienId())
                .tarifId(request.tarifId() != null && !request.tarifId().isBlank() ? request.tarifId().trim() : null)
                .cabinetNom(request.cabinetNom() != null ? request.cabinetNom().trim() : null)
                .description(request.description() != null ? request.description().trim() : null)
                .dateEmission(request.dateEmission())
                .dateEcheance(request.dateEcheance())
                .montantHT(request.montantHT() != null ? request.montantHT().doubleValue() : 0.0)
                .tva(request.tva() != null ? request.tva().doubleValue() : 19.0)
                .cnamAffilie(Boolean.TRUE.equals(request.cnamAffilie()))
                .lignes(request.lignes() != null ? new ArrayList<>(request.lignes()) : new ArrayList<>())
                .statut("EN_ATTENTE")
                .build();

        if (request.consultationId() != null && !request.consultationId().isBlank()) {
            String cid = request.consultationId().trim();
            if (factureRepository.existsByConsultationId(cid)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Une facture existe déjà pour cette consultation.");
            }
            facture.setConsultationId(cid);
        }
        if (request.rendezVousId() != null && !request.rendezVousId().isBlank()) {
            String rdvId = request.rendezVousId().trim();
            validateRendezVousAccess(rdvId, facture);
            facture.setRendezVousId(rdvId);
        }

        applyTarifIfPresent(facture, principal);

        // Snapshot du taux CNAM configuré par l'administrateur pour préserver l'historique
        BigDecimal appliedRate = Boolean.TRUE.equals(facture.getCnamAffilie())
                ? normalizeRate(cnamConfigService.getCurrentRate())
                : ZERO;
        facture.setTauxCnam(appliedRate);

        recalculateFinancials(facture, ZERO);
        Facture saved = factureRepository.save(facture);
        factureEventPublisher.publishFactureCreated(saved);
        return FactureResponseDto.fromEntity(saved);
    }

    @Transactional
    public FactureResponseDto updateFacture(String id, FactureRequestDto payload, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Modification non autorisée.");
        }
        Facture existing = getFactureEntity(id, principal);
        if ("PAYEE".equals(existing.getStatut()) || "ANNULEE".equals(existing.getStatut())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Une facture " + existing.getStatut() + " ne peut plus être modifiée."
            );
        }

        existing.setPatientId(payload.patientId());
        existing.setPatientNom(payload.patientNom().trim());
        existing.setPraticienNom(payload.praticienNom().trim());
        if (payload.cabinetNom() != null) existing.setCabinetNom(payload.cabinetNom().trim());
        if (payload.description() != null) existing.setDescription(payload.description().trim());
        if (payload.consultationId() != null) existing.setConsultationId(payload.consultationId().trim());
        if (payload.rendezVousId() != null) existing.setRendezVousId(payload.rendezVousId().trim());
        if (payload.tarifId() != null) existing.setTarifId(payload.tarifId().trim());
        if (payload.dateEmission() != null) existing.setDateEmission(payload.dateEmission());
        if (payload.dateEcheance() != null) existing.setDateEcheance(payload.dateEcheance());
        if (payload.tva() != null) existing.setTva(payload.tva().doubleValue());

        if (payload.lignes() != null && !payload.lignes().isEmpty()) {
            existing.setLignes(new ArrayList<>(payload.lignes()));
        } else if (payload.tarifId() != null && !payload.tarifId().isBlank()) {
            applyTarifIfPresent(existing, principal);
        } else if (payload.montantHT() != null) {
            existing.setMontantHT(payload.montantHT().doubleValue());
        }

        // Conserver le taux historique déjà appliqué sur la facture si le patient reste affilié CNAM
        boolean wasAffiliated = Boolean.TRUE.equals(existing.getCnamAffilie());
        boolean isAffiliated = payload.cnamAffilie() != null ? payload.cnamAffilie() : wasAffiliated;
        existing.setCnamAffilie(isAffiliated);
        if (!isAffiliated) {
            existing.setTauxCnam(ZERO);
            existing.setCnamStatut("NON_APPLICABLE");
            existing.setCnamReferenceRemboursement(null);
            existing.setCnamDateConfirmation(null);
        } else if (!wasAffiliated) {
            existing.setTauxCnam(normalizeRate(cnamConfigService.getCurrentRate()));
        }

        BigDecimal totalPaid = sumValidatedPatientPayments(existing.getId());
        recalculateFinancials(existing, totalPaid);
        updateInvoiceSettlementStatus(existing);
        return FactureResponseDto.fromEntity(factureRepository.save(existing));
    }

    @Transactional
    public FactureResponseDto updateCnamStatus(String id, CnamConfirmationRequest request, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Seul un administrateur ou praticien autorisé peut confirmer le remboursement CNAM."
            );
        }
        Facture existing = getFactureEntity(id, principal);
        if ("ANNULEE".equals(existing.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible de modifier la CNAM d'une facture annulée.");
        }
        BigDecimal montantCnam = existing.getMontantCnam() != null ? existing.getMontantCnam() : ZERO;
        if (!Boolean.TRUE.equals(existing.getCnamAffilie()) || montantCnam.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Aucun remboursement CNAM applicable sur cette facture.");
        }

        existing.setCnamStatut(request.statut());
        if (request.reference() != null && !request.reference().isBlank()) {
            existing.setCnamReferenceRemboursement(request.reference().trim());
        }
        if ("CONFIRME".equals(request.statut())) {
            existing.setCnamDateConfirmation(request.dateConfirmation() != null ? request.dateConfirmation() : LocalDate.now());
        } else if ("EN_ATTENTE".equals(request.statut())) {
            existing.setCnamDateConfirmation(null);
        }

        updateInvoiceSettlementStatus(existing);
        return FactureResponseDto.fromEntity(factureRepository.save(existing));
    }

    @Transactional
    public FactureResponseDto annulerFacture(String id, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul un praticien ou administrateur peut annuler une facture.");
        }
        Facture existing = getFactureEntity(id, principal);
        if ("PAYEE".equals(existing.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible d'annuler une facture déjà payée.");
        }
        BigDecimal paid = sumValidatedPatientPayments(existing.getId());
        if (paid.compareTo(BigDecimal.ZERO) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible d'annuler une facture ayant déjà reçu un paiement partiel.");
        }
        existing.setStatut("ANNULEE");
        return FactureResponseDto.fromEntity(factureRepository.save(existing));
    }

    @Transactional
    public void deleteFacture(String id, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Suppression non autorisée.");
        }
        Facture existing = getFactureEntity(id, principal);
        if ("PAYEE".equals(existing.getStatut()) || "PARTIELLEMENT_PAYEE".equals(existing.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Une facture payée ou partiellement payée ne peut pas être supprimée (contrainte comptable).");
        }
        factureRepository.delete(existing);
    }

    public List<PaiementResponseDto> listPaiements(JwtUserPrincipal principal, String factureId) {
        List<Paiement> all = (factureId != null && !factureId.isBlank())
                ? paiementRepository.findByFactureId(factureId)
                : paiementRepository.findAllByOrderByDateDesc();
        if (principal.isAdmin()) {
            return all.stream().map(PaiementResponseDto::fromEntity).toList();
        }

        Set<String> allowedFactureIds = listFactures(principal, null, null).stream()
                .map(FactureResponseDto::id)
                .collect(Collectors.toSet());
        return all.stream()
                .filter(p -> allowedFactureIds.contains(p.getFactureId()))
                .map(PaiementResponseDto::fromEntity)
                .toList();
    }

    @Transactional
    public PaiementResponseDto enregistrerPaiement(PaiementRequestDto request, JwtUserPrincipal principal) {
        Facture facture = getFactureEntity(request.factureId(), principal);
        if ("PAYEE".equals(facture.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette facture est déjà réglée.");
        }
        if ("ANNULEE".equals(facture.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible de payer une facture annulée.");
        }

        BigDecimal alreadyPaid = sumValidatedPatientPayments(facture.getId());
        recalculateFinancials(facture, alreadyPaid);

        BigDecimal remaining = facture.getResteAPayerPatient() != null ? facture.getResteAPayerPatient() : ZERO;
        if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Aucun reste à payer côté patient pour cette facture."
            );
        }

        BigDecimal amount = request.montant() != null ? request.montant().setScale(2, RoundingMode.HALF_UP) : ZERO;
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le montant du paiement doit être strictement positif.");
        }
        if (amount.compareTo(remaining) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le montant saisi (" + amount + " DT) dépasse le reste à payer patient (" + remaining + " DT)."
            );
        }

        Paiement paiement = Paiement.builder()
                .factureId(facture.getId())
                .factureNumero(facture.getNumero())
                .patientNom(facture.getPatientNom())
                .date(request.date() != null ? request.date() : LocalDate.now())
                .montant(amount.doubleValue())
                .methode(request.methode())
                .reference(request.reference() != null && !request.reference().isBlank() ? request.reference().trim() : null)
                .statut("VALIDE")
                .build();

        Paiement saved = paiementRepository.save(paiement);

        BigDecimal newTotalPaid = alreadyPaid.add(amount).setScale(2, RoundingMode.HALF_UP);
        BigDecimal newRemaining = facture.getMontantPatient().subtract(newTotalPaid).max(ZERO).setScale(2, RoundingMode.HALF_UP);
        facture.setMontantPayePatient(newTotalPaid);
        facture.setResteAPayerPatient(newRemaining);
        facture.setModePaiement(request.methode());
        updateInvoiceSettlementStatus(facture);
        factureRepository.save(facture);

        return PaiementResponseDto.fromEntity(saved);
    }

    /**
     * Calcul exact en BigDecimal (échelle 2, HALF_UP) :
     * - montantHT = somme(lignes) ou montantHT saisi
     * - montantTTC = montantHT * (1 + tva / 100)
     * - montantCnam = montantTTC * tauxCnam / 100
     * - montantPatient = montantTTC - montantCnam
     * - resteAPayerPatient = max(0, montantPatient - montantPayePatient)
     */
    void recalculateFinancials(Facture facture, BigDecimal totalPaidByPatient) {
        BigDecimal ht = BigDecimal.ZERO;
        if (facture.getLignes() != null && !facture.getLignes().isEmpty()) {
            for (LigneFacture l : facture.getLignes()) {
                BigDecimal qty = BigDecimal.valueOf(l.getQuantite() != null ? l.getQuantite() : 0);
                BigDecimal unit = l.getPrixUnitaire() != null ? BigDecimal.valueOf(l.getPrixUnitaire()) : BigDecimal.ZERO;
                ht = ht.add(unit.multiply(qty));
            }
        } else if (facture.getMontantHT() != null) {
            ht = BigDecimal.valueOf(facture.getMontantHT());
        }
        ht = ht.setScale(2, RoundingMode.HALF_UP);

        BigDecimal tvaRate = facture.getTva() != null
                ? BigDecimal.valueOf(facture.getTva()).setScale(2, RoundingMode.HALF_UP)
                : new BigDecimal("19.00");
        if (tvaRate.compareTo(BigDecimal.ZERO) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La TVA ne peut pas être négative.");
        }

        BigDecimal ttc = ht.multiply(BigDecimal.ONE.add(tvaRate.divide(HUNDRED, 6, RoundingMode.HALF_UP)))
                .setScale(2, RoundingMode.HALF_UP);

        boolean affiliated = Boolean.TRUE.equals(facture.getCnamAffilie());
        BigDecimal tauxCnam = affiliated ? normalizeRate(facture.getTauxCnam()) : ZERO;
        BigDecimal montantCnam = affiliated
                ? ttc.multiply(tauxCnam).divide(HUNDRED, 2, RoundingMode.HALF_UP)
                : ZERO;
        BigDecimal montantPatient = ttc.subtract(montantCnam).max(ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal paye = totalPaidByPatient != null ? totalPaidByPatient.setScale(2, RoundingMode.HALF_UP) : ZERO;
        BigDecimal reste = montantPatient.subtract(paye).max(ZERO).setScale(2, RoundingMode.HALF_UP);

        facture.setMontantHT(ht.doubleValue());
        facture.setTva(tvaRate.doubleValue());
        facture.setMontantTTC(ttc.doubleValue());
        facture.setCnamAffilie(affiliated);
        facture.setTauxCnam(tauxCnam);
        facture.setMontantCnam(montantCnam);
        facture.setMontantPatient(montantPatient);
        facture.setMontantPayePatient(paye);
        facture.setResteAPayerPatient(reste);

        if (!affiliated || montantCnam.compareTo(BigDecimal.ZERO) <= 0) {
            facture.setCnamStatut("NON_APPLICABLE");
        } else if (facture.getCnamStatut() == null || "NON_APPLICABLE".equals(facture.getCnamStatut())) {
            facture.setCnamStatut("EN_ATTENTE");
        }
    }

    private void updateInvoiceSettlementStatus(Facture facture) {
        if ("ANNULEE".equals(facture.getStatut())) {
            return;
        }
        BigDecimal montantPatient = facture.getMontantPatient() != null ? facture.getMontantPatient() : ZERO;
        BigDecimal paye = facture.getMontantPayePatient() != null ? facture.getMontantPayePatient() : ZERO;
        BigDecimal reste = facture.getResteAPayerPatient() != null ? facture.getResteAPayerPatient() : montantPatient;
        BigDecimal montantCnam = facture.getMontantCnam() != null ? facture.getMontantCnam() : ZERO;
        boolean hasCnam = Boolean.TRUE.equals(facture.getCnamAffilie()) && montantCnam.compareTo(BigDecimal.ZERO) > 0;

        if (montantPatient.compareTo(BigDecimal.ZERO) > 0) {
            if (reste.compareTo(BigDecimal.ZERO) <= 0) {
                // La part patient est intégralement réglée (la CNAM reste suivie séparément)
                facture.setStatut("PAYEE");
            } else if (paye.compareTo(BigDecimal.ZERO) > 0) {
                facture.setStatut("PARTIELLEMENT_PAYEE");
            } else {
                facture.setStatut("EN_ATTENTE");
            }
        } else if (hasCnam) {
            // Couverture CNAM à 100% : ne jamais considérer la CNAM encaissée avant confirmation
            facture.setStatut("CONFIRME".equals(facture.getCnamStatut()) ? "PAYEE" : "EN_ATTENTE");
        }
    }

    private BigDecimal sumValidatedPatientPayments(String factureId) {
        if (factureId == null || factureId.isBlank()) return ZERO;
        List<Paiement> payments = paiementRepository.findByFactureId(factureId);
        if (payments == null || payments.isEmpty()) return ZERO;
        BigDecimal total = BigDecimal.ZERO;
        for (Paiement p : payments) {
            if ("VALIDE".equalsIgnoreCase(p.getStatut()) && p.getMontant() != null) {
                total = total.add(BigDecimal.valueOf(p.getMontant()));
            }
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal normalizeRate(BigDecimal rate) {
        if (rate == null) return ZERO;
        if (rate.compareTo(BigDecimal.ZERO) < 0 || rate.compareTo(HUNDRED) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le taux CNAM doit être compris entre 0% et 100%.");
        }
        return rate.setScale(2, RoundingMode.HALF_UP);
    }

    private void assertCanView(Facture facture, JwtUserPrincipal principal) {
        if (principal.isAdmin()) return;
        if (principal.userId() != null) {
            if (principal.isMedecin() && principal.userId().equals(facture.getPraticienId())) return;
            if (principal.isPatient() && principal.userId().equals(facture.getPatientId())) return;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé à cette facture.");
    }

    private void validateRendezVousAccess(String rendezVousId, Facture facture) {
        try {
            Map<String, Object> rdv = rendezVousFeignClient.getRendezVousById(rendezVousId);
            if (rdv != null && rdv.get("patientId") instanceof Number rdvPatientId
                    && facture.getPatientId() != null
                    && !facture.getPatientId().equals(rdvPatientId.longValue())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Le patient de la facture ne correspond pas au rendez-vous #" + rendezVousId + "."
                );
            }
        } catch (FeignException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Rendez-vous introuvable : " + rendezVousId);
        } catch (FeignException.Forbidden e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous n'êtes pas autorisé à facturer ce rendez-vous.");
        } catch (FeignException.Unauthorized e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Jeton refusé par rendezvous-service.");
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Impossible de vérifier le rendez-vous auprès de rendezvous-service."
            );
        }
    }

    private void applyTarifIfPresent(Facture facture, JwtUserPrincipal principal) {
        if (facture.getTarifId() == null || facture.getTarifId().isBlank()) {
            return;
        }
        TarifPraticien tarif = tarifRepository.findById(facture.getTarifId().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tarif introuvable : " + facture.getTarifId()));
        if (!principal.isAdmin() && !principal.userId().equals(tarif.getPraticienId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous ne pouvez pas facturer avec le tarif d'un autre praticien.");
        }
        if (Boolean.FALSE.equals(tarif.getActif())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce tarif est désactivé.");
        }
        facture.setTarifId(tarif.getId());
        facture.setTva(tarif.getTva());
        if (facture.getDescription() == null || facture.getDescription().isBlank()) {
            facture.setDescription(tarif.getNom());
        }
        if (facture.getLignes() == null || facture.getLignes().isEmpty()) {
            List<LigneFacture> lignes = new ArrayList<>();
            lignes.add(new LigneFacture(tarif.getNom(), 1, tarif.getMontantHT()));
            facture.setLignes(lignes);
        }
    }
}
