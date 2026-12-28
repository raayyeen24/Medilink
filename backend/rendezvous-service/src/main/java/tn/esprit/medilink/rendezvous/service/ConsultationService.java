package tn.esprit.medilink.rendezvous.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.rendezvous.config.JwtUserPrincipal;
import tn.esprit.medilink.rendezvous.dto.ConsultationDtos.ConsultationCreateRequest;
import tn.esprit.medilink.rendezvous.dto.ConsultationDtos.ConsultationUpdateRequest;
import tn.esprit.medilink.rendezvous.entity.Consultation;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.messaging.RendezVousEventPublisher;
import tn.esprit.medilink.rendezvous.repository.ConsultationRepository;
import tn.esprit.medilink.rendezvous.repository.RendezVousRepository;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ConsultationService {

    private final ConsultationRepository repository;
    private final RendezVousRepository rdvRepository;
    private final NotificationService notificationService;
    private final RendezVousEventPublisher eventPublisher;

    public List<Consultation> listForUser(JwtUserPrincipal principal, Long patientId) {
        List<Consultation> list;
        if (principal.isAdmin()) {
            list = repository.findAllByOrderByDateConsultationDescCreatedAtDesc();
        } else if (principal.isMedecin()) {
            if (principal.userId() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité praticien non résolue.");
            }
            list = repository.findByPraticienIdOrderByDateConsultationDescCreatedAtDesc(principal.userId());
        } else if (principal.isPatient()) {
            if (principal.userId() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité patient non résolue.");
            }
            list = repository.findByPatientIdOrderByDateConsultationDescCreatedAtDesc(principal.userId());
        } else {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rôle utilisateur non autorisé pour consulter les consultations.");
        }
        if (patientId != null && (principal.isAdmin() || principal.isMedecin())) {
            return list.stream().filter(c -> patientId.equals(c.getPatientId())).toList();
        }
        return list;
    }

    public Consultation getById(String id, JwtUserPrincipal principal) {
        Consultation c = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Consultation introuvable : " + id));
        boolean isOwnerMedecin = principal.isMedecin() && principal.userId() != null && principal.userId().equals(c.getPraticienId());
        boolean isOwnerPatient = principal.isPatient() && principal.userId() != null && principal.userId().equals(c.getPatientId());
        if (!principal.isAdmin() && !isOwnerMedecin && !isOwnerPatient) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé à cette consultation.");
        }
        return c;
    }

    @Transactional
    public Consultation create(ConsultationCreateRequest req, JwtUserPrincipal principal) {
        if (!principal.isMedecin() && !principal.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul un praticien peut créer une consultation.");
        }

        RendezVous linkedRdv = null;
        if (req.rendezVousId() != null && !req.rendezVousId().isBlank()) {
            linkedRdv = rdvRepository.findById(req.rendezVousId().trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rendez-vous introuvable."));
            if (!principal.isAdmin() && !principal.userId().equals(linkedRdv.getPraticienId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Ce rendez-vous appartient à un autre praticien.");
            }
            if (linkedRdv.getStatut() == StatutRendezVous.REFUSE || linkedRdv.getStatut() == StatutRendezVous.ANNULE) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Impossible de créer une consultation pour un rendez-vous " + linkedRdv.getStatut() + "."
                );
            }
            if (repository.findByRendezVousId(linkedRdv.getId()).isPresent()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Une consultation existe déjà pour ce rendez-vous.");
            }
        }

        Long praticienId = linkedRdv != null ? linkedRdv.getPraticienId() : principal.userId();
        String praticienNom = linkedRdv != null
                ? linkedRdv.getPraticienNom()
                : (req.praticienNom() != null && !req.praticienNom().isBlank() ? req.praticienNom().trim() : principal.email());
        String cabinetNom = linkedRdv != null
                ? linkedRdv.getCabinetNom()
                : (req.cabinetNom() != null ? req.cabinetNom().trim() : "Cabinet médical");

        Consultation c = Consultation.builder()
                .rendezVousId(linkedRdv != null ? linkedRdv.getId() : null)
                .patientId(linkedRdv != null ? linkedRdv.getPatientId() : req.patientId())
                .patientNom(linkedRdv != null ? linkedRdv.getPatientNom() : req.patientNom().trim())
                .praticienId(praticienId)
                .praticienNom(praticienNom)
                .cabinetNom(cabinetNom)
                .dateConsultation(req.dateConsultation() != null ? req.dateConsultation() : LocalDate.now())
                .motif(req.motif().trim())
                .symptomes(clean(req.symptomes()))
                .observations(clean(req.observations()))
                .diagnostic(clean(req.diagnostic()))
                .compteRendu(clean(req.compteRendu()))
                .prescriptions(clean(req.prescriptions()))
                .tarifMontant(req.tarifMontant())
                .documentIds(clean(req.documentIds()))
                .build();

        Consultation saved = repository.save(c);

        if (linkedRdv != null && linkedRdv.getStatut() == StatutRendezVous.CONFIRME) {
            linkedRdv.setStatut(StatutRendezVous.TERMINE);
            rdvRepository.save(linkedRdv);
        }

        notificationService.notify(
                saved.getPatientId(),
                "info",
                "Nouveau compte rendu de consultation",
                saved.getPraticienNom() + " a enregistré votre consultation du " + saved.getDateConsultation() + ".",
                saved.getRendezVousId()
        );
        eventPublisher.enqueueConsultationCompleted(saved);

        return saved;
    }

    @Transactional
    public Consultation update(String id, ConsultationUpdateRequest req, JwtUserPrincipal principal) {
        Consultation existing = getById(id, principal);
        if (!principal.isAdmin() && !(principal.isMedecin() && principal.userId().equals(existing.getPraticienId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul le praticien auteur peut modifier cette consultation.");
        }
        if (req.dateConsultation() != null) existing.setDateConsultation(req.dateConsultation());
        if (req.motif() != null && !req.motif().isBlank()) existing.setMotif(req.motif().trim());
        if (req.symptomes() != null) existing.setSymptomes(clean(req.symptomes()));
        if (req.observations() != null) existing.setObservations(clean(req.observations()));
        if (req.diagnostic() != null) existing.setDiagnostic(clean(req.diagnostic()));
        if (req.compteRendu() != null) existing.setCompteRendu(clean(req.compteRendu()));
        if (req.prescriptions() != null) existing.setPrescriptions(clean(req.prescriptions()));
        if (req.tarifMontant() != null) existing.setTarifMontant(req.tarifMontant());
        if (req.documentIds() != null) existing.setDocumentIds(clean(req.documentIds()));
        return repository.save(existing);
    }

    @Transactional
    public void delete(String id, JwtUserPrincipal principal) {
        if (!principal.isAdmin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Pour préserver l'historique médical, seul un administrateur peut supprimer une consultation."
            );
        }
        Consultation existing = getById(id, principal);
        repository.delete(existing);
    }

    private String clean(String v) {
        return (v == null || v.isBlank()) ? null : v.trim();
    }
}
