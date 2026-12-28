package tn.esprit.medilink.facturation.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.facturation.client.RendezVousFeignClient;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.entity.Facture;
import tn.esprit.medilink.facturation.entity.LigneFacture;
import tn.esprit.medilink.facturation.entity.Paiement;
import tn.esprit.medilink.facturation.entity.TarifPraticien;
import tn.esprit.medilink.facturation.messaging.FactureEventPublisher;
import tn.esprit.medilink.facturation.repository.FactureRepository;
import tn.esprit.medilink.facturation.repository.PaiementRepository;
import tn.esprit.medilink.facturation.repository.TarifPraticienRepository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FacturationService {

    private final FactureRepository factureRepository;
    private final PaiementRepository paiementRepository;
    private final TarifPraticienRepository tarifRepository;
    private final FactureEventPublisher factureEventPublisher;
    private final RendezVousFeignClient rendezVousFeignClient;

    public List<Facture> listFactures(JwtUserPrincipal principal, Long patientId, String statut) {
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

        if (statut == null || statut.isBlank()) {
            return base;
        }
        return base.stream()
                .filter(f -> statut.equalsIgnoreCase(f.getStatut()))
                .toList();
    }

    public Facture getFacture(String id, JwtUserPrincipal principal) {
        Facture facture = factureRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Facture introuvable : " + id));
        assertCanView(facture, principal);
        return facture;
    }

    @Transactional
    public Facture createFacture(Facture facture, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul un praticien ou administrateur peut émettre une facture.");
        }
        if (facture.getNumero() != null && !facture.getNumero().isBlank()
                && factureRepository.existsByNumeroIgnoreCase(facture.getNumero().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce numéro de facture existe déjà.");
        }
        if (facture.getConsultationId() != null && !facture.getConsultationId().isBlank()) {
            String cid = facture.getConsultationId().trim();
            if (factureRepository.existsByConsultationId(cid)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Une facture existe déjà pour cette consultation.");
            }
            facture.setConsultationId(cid);
        } else {
            facture.setConsultationId(null);
        }
        if (facture.getRendezVousId() != null && !facture.getRendezVousId().isBlank()) {
            String rdvId = facture.getRendezVousId().trim();
            validateRendezVousAccess(rdvId, facture);
            facture.setRendezVousId(rdvId);
        } else {
            facture.setRendezVousId(null);
        }
        facture.setId(null);
        if (principal.isMedecin() && !principal.isAdmin()) {
            facture.setPraticienId(principal.userId());
        }
        applyTarifIfPresent(facture, principal);
        recalculateTotals(facture);
        Facture saved = factureRepository.save(facture);
        factureEventPublisher.publishFactureCreated(saved);
        return saved;
    }

    @Transactional
    public Facture updateFacture(String id, Facture payload, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Modification non autorisée.");
        }
        Facture existing = getFacture(id, principal);
        if ("PAYEE".equals(existing.getStatut()) || "ANNULEE".equals(existing.getStatut())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Une facture " + existing.getStatut() + " ne peut plus être modifiée."
            );
        }
        existing.setPatientId(payload.getPatientId());
        existing.setPatientNom(payload.getPatientNom().trim());
        existing.setPraticienNom(payload.getPraticienNom().trim());
        if (payload.getCabinetNom() != null) existing.setCabinetNom(payload.getCabinetNom().trim());
        if (payload.getDescription() != null) existing.setDescription(payload.getDescription().trim());
        if (payload.getConsultationId() != null) existing.setConsultationId(payload.getConsultationId().trim());
        if (payload.getRendezVousId() != null) existing.setRendezVousId(payload.getRendezVousId().trim());
        if (payload.getTarifId() != null) existing.setTarifId(payload.getTarifId().trim());
        if (payload.getDateEmission() != null) existing.setDateEmission(payload.getDateEmission());
        if (payload.getDateEcheance() != null) existing.setDateEcheance(payload.getDateEcheance());
        if (payload.getTva() != null) existing.setTva(payload.getTva());
        if (payload.getStatut() != null && !payload.getStatut().isBlank()) existing.setStatut(payload.getStatut());
        if (payload.getModePaiement() != null) existing.setModePaiement(payload.getModePaiement());
        if (payload.getLignes() != null && !payload.getLignes().isEmpty()) {
            existing.setLignes(payload.getLignes());
        } else if (payload.getTarifId() != null && !payload.getTarifId().isBlank()) {
            applyTarifIfPresent(existing, principal);
        } else {
            existing.setMontantHT(payload.getMontantHT());
        }
        recalculateTotals(existing);
        return factureRepository.save(existing);
    }

    @Transactional
    public Facture annulerFacture(String id, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul un praticien ou administrateur peut annuler une facture.");
        }
        Facture existing = getFacture(id, principal);
        if ("PAYEE".equals(existing.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible d'annuler une facture déjà payée.");
        }
        existing.setStatut("ANNULEE");
        return factureRepository.save(existing);
    }

    @Transactional
    public void deleteFacture(String id, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Suppression non autorisée.");
        }
        Facture existing = getFacture(id, principal);
        if ("PAYEE".equals(existing.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Une facture payée ne peut pas être supprimée (contrainte comptable).");
        }
        factureRepository.delete(existing);
    }

    public List<Paiement> listPaiements(JwtUserPrincipal principal, String factureId) {
        List<Paiement> all = (factureId != null && !factureId.isBlank())
                ? paiementRepository.findByFactureId(factureId)
                : paiementRepository.findAllByOrderByDateDesc();
        if (principal.isAdmin()) return all;

        Set<String> allowedFactureIds = listFactures(principal, null, null).stream()
                .map(Facture::getId)
                .collect(Collectors.toSet());
        return all.stream().filter(p -> allowedFactureIds.contains(p.getFactureId())).toList();
    }

    @Transactional
    public Paiement enregistrerPaiement(Paiement paiement, JwtUserPrincipal principal) {
        Facture facture = getFacture(paiement.getFactureId(), principal);
        if ("PAYEE".equals(facture.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette facture est déjà réglée.");
        }
        if ("ANNULEE".equals(facture.getStatut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible de payer une facture annulée.");
        }
        paiement.setId(null);
        paiement.setFactureNumero(facture.getNumero());
        paiement.setPatientNom(facture.getPatientNom());
        Paiement saved = paiementRepository.save(paiement);

        facture.setStatut("PAYEE");
        facture.setModePaiement(paiement.getMethode());
        factureRepository.save(facture);

        return saved;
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

    private void recalculateTotals(Facture facture) {
        double ht;
        if (facture.getLignes() != null && !facture.getLignes().isEmpty()) {
            ht = 0.0;
            for (LigneFacture l : facture.getLignes()) {
                ht += l.getQuantite() * l.getPrixUnitaire();
            }
        } else {
            ht = facture.getMontantHT() != null ? facture.getMontantHT() : 0.0;
        }
        double tvaRate = facture.getTva() != null ? facture.getTva() : 19.0;
        double ttc = Math.round(ht * (1.0 + tvaRate / 100.0) * 100.0) / 100.0;
        facture.setMontantHT(Math.round(ht * 100.0) / 100.0);
        facture.setTva(tvaRate);
        facture.setMontantTTC(ttc);
    }
}
