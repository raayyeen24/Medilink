package tn.esprit.medilink.rendezvous.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.rendezvous.config.JwtUserPrincipal;
import tn.esprit.medilink.rendezvous.dto.CreneauOccupeDto;
import tn.esprit.medilink.rendezvous.dto.PatientRdvSummaryDto;
import tn.esprit.medilink.rendezvous.dto.RendezVousRequest;
import tn.esprit.medilink.rendezvous.dto.RendezVousUpdateRequest;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.entity.TypeConsultation;
import tn.esprit.medilink.rendezvous.config.RabbitMqConfig;
import tn.esprit.medilink.rendezvous.messaging.RendezVousEventPublisher;
import tn.esprit.medilink.rendezvous.repository.RendezVousRepository;

import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class RendezVousService {

    private static final List<StatutRendezVous> DOSSIER_AUTHORIZED_STATUTS = List.of(
            StatutRendezVous.CONFIRME,
            StatutRendezVous.TERMINE
    );

    private final RendezVousRepository repository;
    private final DisponibiliteService disponibiliteService;
    private final NotificationService notificationService;
    private final RendezVousEventPublisher eventPublisher;

    @Value("${medilink.identite-service-url:http://localhost:8081}")
    private String identiteServiceUrl;

    public List<RendezVous> listForUser(
            JwtUserPrincipal principal,
            Long patientId,
            Long praticienId,
            LocalDate date,
            StatutRendezVous statut
    ) {
        List<RendezVous> base;
        if (principal.isAdmin()) {
            base = repository.findAllByOrderByDateDescHeureDesc();
        } else if (principal.isMedecin()) {
            if (principal.userId() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité praticien non résolue.");
            }
            base = repository.findByPraticienIdOrderByDateDescHeureDesc(principal.userId());
        } else if (principal.isPatient()) {
            if (principal.userId() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité patient non résolue.");
            }
            base = repository.findByPatientIdOrderByDateDescHeureDesc(principal.userId());
        } else {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rôle utilisateur non autorisé pour consulter les rendez-vous.");
        }

        return base.stream()
                .filter(r -> {
                    if (patientId == null) return true;
                    if (!principal.isAdmin() && !principal.isMedecin()) return true;
                    return patientId.equals(r.getPatientId());
                })
                .filter(r -> {
                    if (praticienId == null) return true;
                    if (principal.isMedecin() && !principal.isAdmin()) return true;
                    return praticienId.equals(r.getPraticienId());
                })
                .filter(r -> date == null || date.equals(r.getDate()))
                .filter(r -> statut == null || statut == r.getStatut())
                .toList();
    }

    public List<RendezVous> listByPatient(Long patientId, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            if (!principal.isPatient() || principal.userId() == null || !principal.userId().equals(patientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé aux rendez-vous d'un autre patient.");
            }
        }
        return listForUser(principal, patientId, null, null, null);
    }

    public List<RendezVous> listByPraticien(Long praticienId, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin() && !principal.isPatient()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rôle utilisateur non autorisé.");
        }
        if (principal.isMedecin() && !principal.isAdmin() && (principal.userId() == null || !principal.userId().equals(praticienId))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé au planning d'un autre praticien.");
        }
        return listForUser(principal, null, praticienId, null, null);
    }

    public RendezVous getByIdForUser(String id, JwtUserPrincipal principal) {
        RendezVous rdv = getById(id);
        assertCanView(rdv, principal);
        return rdv;
    }

    public RendezVous getById(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rendez-vous introuvable : " + id));
    }

    public List<CreneauOccupeDto> getCreneauxOccupes(Long praticienId, LocalDate date) {
        return repository.findByPraticienIdAndDateAndStatutNot(praticienId, date, StatutRendezVous.ANNULE)
                .stream()
                .filter(r -> r.getStatut() != StatutRendezVous.REFUSE)
                .map(r -> new CreneauOccupeDto(r.getId(), r.getHeure(), r.getDureeMinutes(), r.getStatut()))
                .toList();
    }

    @Transactional
    public RendezVous create(RendezVousRequest req, JwtUserPrincipal principal) {
        if (req.date().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La date du rendez-vous ne peut pas être dans le passé.");
        }
        if (req.type() == TypeConsultation.DOMICILE
                && (req.adresseDomicile() == null || req.adresseDomicile().isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'adresse est requise pour une consultation à domicile."
            );
        }

        if (!principal.isAdmin() && !principal.isMedecin() && !principal.isPatient()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rôle utilisateur non autorisé pour réserver un rendez-vous.");
        }

        Long effectivePatientId = (principal.isPatient() && !principal.isAdmin())
                ? principal.userId()
                : req.patientId();

        if (effectivePatientId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant patient requis.");
        }
        if (effectivePatientId.equals(req.praticienId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le patient et le praticien doivent être distincts.");
        }

        verifyUserExistsIfReachable(effectivePatientId, "Patient", false);
        verifyUserExistsIfReachable(req.praticienId(), "Médecin", true);

        int duree = req.dureeMinutes() != null ? req.dureeMinutes() : 30;
        disponibiliteService.assertBookingAllowedBySchedule(req.praticienId(), req.date(), req.heure(), duree);
        checkNoOverlap(req.praticienId(), req.date(), req.heure(), duree, null);

        StatutRendezVous initialStatut = (principal.isAdmin() && req.statut() != null)
                ? req.statut()
                : StatutRendezVous.EN_ATTENTE;

        RendezVous entity = RendezVous.builder()
                .patientId(effectivePatientId)
                .patientNom(req.patientNom().trim())
                .praticienId(req.praticienId())
                .praticienNom(req.praticienNom().trim())
                .specialite(req.specialite() != null && !req.specialite().isBlank() ? req.specialite().trim() : "Médecine générale")
                .cabinetNom(req.cabinetNom() != null && !req.cabinetNom().isBlank() ? req.cabinetNom().trim() : "Cabinet médical")
                .date(req.date())
                .heure(req.heure())
                .dureeMinutes(duree)
                .type(req.type() != null ? req.type() : TypeConsultation.CABINET)
                .statut(initialStatut)
                .motif(req.motif().trim())
                .adresseDomicile(req.type() == TypeConsultation.DOMICILE && req.adresseDomicile() != null
                        ? req.adresseDomicile().trim()
                        : null)
                .latitude(req.type() == TypeConsultation.DOMICILE ? req.latitude() : null)
                .longitude(req.type() == TypeConsultation.DOMICILE ? req.longitude() : null)
                .notes(req.notes() != null ? req.notes().trim() : null)
                .build();

        RendezVous saved = repository.save(entity);

        notificationService.notify(
                saved.getPraticienId(),
                "info",
                "Nouvelle demande de rendez-vous",
                saved.getPatientNom() + " souhaite consulter le " + saved.getDate() + " à " + saved.getHeure() + ".",
                saved.getId()
        );
        eventPublisher.enqueueRendezVousEvent("RendezVousCreatedEvent", RabbitMqConfig.RK_RDV_CREATED, saved);

        return saved;
    }

    @Transactional
    public RendezVous update(String id, RendezVousUpdateRequest req, JwtUserPrincipal principal) {
        RendezVous existing = getById(id);
        assertCanView(existing, principal);

        if (!principal.isAdmin()
                && (existing.getStatut() == StatutRendezVous.TERMINE || existing.getStatut() == StatutRendezVous.REFUSE)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Un rendez-vous " + existing.getStatut() + " ne peut plus être modifié."
            );
        }

        if (principal.isPatient() && !principal.isAdmin() && req.statut() != null
                && req.statut() != StatutRendezVous.ANNULE && req.statut() != existing.getStatut()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Un patient ne peut pas modifier le statut d'un rendez-vous vers " + req.statut() + "."
            );
        }

        LocalDate targetDate = req.date() != null ? req.date() : existing.getDate();
        String targetHeure = req.heure() != null ? req.heure() : existing.getHeure();
        int targetDuree = req.dureeMinutes() != null ? req.dureeMinutes() : existing.getDureeMinutes();
        StatutRendezVous targetStatut = req.statut() != null ? req.statut() : existing.getStatut();

        if (targetStatut != StatutRendezVous.ANNULE && targetStatut != StatutRendezVous.REFUSE
                && (req.date() != null || req.heure() != null || req.dureeMinutes() != null)) {
            disponibiliteService.assertBookingAllowedBySchedule(existing.getPraticienId(), targetDate, targetHeure, targetDuree);
            checkNoOverlap(existing.getPraticienId(), targetDate, targetHeure, targetDuree, existing.getId());
        }

        StatutRendezVous oldStatut = existing.getStatut();
        existing.setDate(targetDate);
        existing.setHeure(targetHeure);
        existing.setDureeMinutes(targetDuree);
        existing.setStatut(targetStatut);

        if (req.type() != null) existing.setType(req.type());
        if (req.motif() != null && !req.motif().isBlank()) existing.setMotif(req.motif().trim());
        if (req.adresseDomicile() != null) existing.setAdresseDomicile(req.adresseDomicile().trim());
        if (req.latitude() != null) existing.setLatitude(req.latitude());
        if (req.longitude() != null) existing.setLongitude(req.longitude());
        if (req.notes() != null) existing.setNotes(req.notes().trim());

        RendezVous saved = repository.save(existing);

        if (oldStatut != targetStatut && targetStatut == StatutRendezVous.ANNULE) {
            Long recipient = (principal.userId() != null && principal.userId().equals(existing.getPatientId()))
                    ? existing.getPraticienId()
                    : existing.getPatientId();
            notificationService.notify(
                    recipient,
                    "warning",
                    "Rendez-vous annulé",
                    "Le rendez-vous " + saved.getId() + " prévu le " + saved.getDate() + " à " + saved.getHeure() + " a été annulé.",
                    saved.getId()
            );
        }

        return saved;
    }

    @Transactional
    public RendezVous accepter(String id, JwtUserPrincipal principal) {
        RendezVous rdv = changerDecision(id, StatutRendezVous.CONFIRME, principal);
        notificationService.notify(
                rdv.getPatientId(),
                "success",
                "Rendez-vous confirmé",
                rdv.getPraticienNom() + " a accepté votre rendez-vous du " + rdv.getDate() + " à " + rdv.getHeure() + ".",
                rdv.getId()
        );
        eventPublisher.enqueueRendezVousEvent("RendezVousAcceptedEvent", RabbitMqConfig.RK_RDV_ACCEPTED, rdv);
        return rdv;
    }

    @Transactional
    public RendezVous refuser(String id, JwtUserPrincipal principal) {
        RendezVous rdv = changerDecision(id, StatutRendezVous.REFUSE, principal);
        notificationService.notify(
                rdv.getPatientId(),
                "error",
                "Rendez-vous refusé",
                rdv.getPraticienNom() + " a refusé votre demande de rendez-vous du " + rdv.getDate() + " à " + rdv.getHeure() + ".",
                rdv.getId()
        );
        eventPublisher.enqueueRendezVousEvent("RendezVousRejectedEvent", RabbitMqConfig.RK_RDV_REJECTED, rdv);
        return rdv;
    }

    @Transactional
    public RendezVous terminer(String id, JwtUserPrincipal principal) {
        RendezVous existing = getById(id);
        assertIsOwningPraticien(existing, principal);
        if (existing.getStatut() != StatutRendezVous.CONFIRME) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Seul un rendez-vous confirmé peut être marqué comme terminé."
            );
        }
        existing.setStatut(StatutRendezVous.TERMINE);
        return repository.save(existing);
    }

    @Transactional
    public RendezVous annuler(String id, JwtUserPrincipal principal) {
        RendezVous existing = getById(id);
        assertCanView(existing, principal);
        if (existing.getStatut() == StatutRendezVous.ANNULE
                || existing.getStatut() == StatutRendezVous.REFUSE
                || existing.getStatut() == StatutRendezVous.TERMINE) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Impossible d'annuler un rendez-vous déjà " + existing.getStatut() + "."
            );
        }
        existing.setStatut(StatutRendezVous.ANNULE);
        RendezVous saved = repository.save(existing);
        Long recipient = (principal.userId() != null && principal.userId().equals(existing.getPatientId()))
                ? existing.getPraticienId()
                : existing.getPatientId();
        notificationService.notify(
                recipient,
                "warning",
                "Rendez-vous annulé",
                "Le rendez-vous " + saved.getId() + " prévu le " + saved.getDate() + " à " + saved.getHeure() + " a été annulé.",
                saved.getId()
        );
        eventPublisher.enqueueRendezVousEvent("RendezVousCancelledEvent", RabbitMqConfig.RK_RDV_CANCELLED, saved);
        return saved;
    }

    private RendezVous changerDecision(String id, StatutRendezVous nouveauStatut, JwtUserPrincipal principal) {
        RendezVous existing = getById(id);
        assertIsOwningPraticien(existing, principal);
        if (existing.getStatut() != StatutRendezVous.EN_ATTENTE) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ce rendez-vous a déjà été traité (statut actuel : " + existing.getStatut() + ")."
            );
        }
        existing.setStatut(nouveauStatut);
        return repository.save(existing);
    }

    @Transactional
    public void delete(String id, JwtUserPrincipal principal) {
        RendezVous existing = getById(id);
        assertCanView(existing, principal);

        if (!principal.isAdmin()
                && (existing.getStatut() == StatutRendezVous.TERMINE || existing.getStatut() == StatutRendezVous.REFUSE)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Un rendez-vous " + existing.getStatut() + " ne peut plus être modifié."
            );
        }
        repository.delete(existing);
    }

    public List<PatientRdvSummaryDto> listPatientsForPraticien(JwtUserPrincipal principal) {
        if (!principal.isMedecin() && !principal.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé aux praticiens.");
        }
        List<RendezVous> all = principal.isAdmin()
                ? repository.findAllByOrderByDateDescHeureDesc()
                : repository.findByPraticienIdOrderByDateDescHeureDesc(principal.userId());

        Map<Long, List<RendezVous>> grouped = new LinkedHashMap<>();
        for (RendezVous r : all) {
            grouped.computeIfAbsent(r.getPatientId(), k -> new ArrayList<>()).add(r);
        }

        LocalDate today = LocalDate.now();
        List<PatientRdvSummaryDto> summaries = new ArrayList<>();
        for (Map.Entry<Long, List<RendezVous>> entry : grouped.entrySet()) {
            List<RendezVous> hist = entry.getValue();
            String patientNom = hist.get(0).getPatientNom();
            int enAttente = (int) hist.stream().filter(r -> r.getStatut() == StatutRendezVous.EN_ATTENTE).count();
            int confirme = (int) hist.stream().filter(r -> r.getStatut() == StatutRendezVous.CONFIRME).count();
            int refuse = (int) hist.stream().filter(r -> r.getStatut() == StatutRendezVous.REFUSE).count();
            int annule = (int) hist.stream().filter(r -> r.getStatut() == StatutRendezVous.ANNULE).count();
            int termine = (int) hist.stream().filter(r -> r.getStatut() == StatutRendezVous.TERMINE).count();

            LocalDate dernier = hist.stream()
                    .filter(r -> !r.getDate().isAfter(today))
                    .map(RendezVous::getDate)
                    .max(LocalDate::compareTo)
                    .orElse(null);

            LocalDate prochain = hist.stream()
                    .filter(r -> !r.getDate().isBefore(today)
                            && (r.getStatut() == StatutRendezVous.CONFIRME || r.getStatut() == StatutRendezVous.EN_ATTENTE))
                    .map(RendezVous::getDate)
                    .min(LocalDate::compareTo)
                    .orElse(null);

            boolean autorise = confirme > 0 || termine > 0;
            summaries.add(new PatientRdvSummaryDto(
                    entry.getKey(),
                    patientNom,
                    hist.size(),
                    enAttente,
                    confirme,
                    refuse,
                    annule,
                    termine,
                    dernier,
                    prochain,
                    autorise,
                    hist
            ));
        }
        return summaries;
    }

    public List<Long> listAuthorizedPatientIds(JwtUserPrincipal principal, boolean onlyAuthorized) {
        if (!principal.isMedecin() && !principal.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé aux praticiens.");
        }
        if (!principal.isAdmin() && principal.userId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité praticien non résolue.");
        }
        List<RendezVous> list = principal.isAdmin()
                ? repository.findAllByOrderByDateDescHeureDesc()
                : repository.findByPraticienIdOrderByDateDescHeureDesc(principal.userId());
        return list.stream()
                .filter(r -> !onlyAuthorized || DOSSIER_AUTHORIZED_STATUTS.contains(r.getStatut()))
                .map(RendezVous::getPatientId)
                .distinct()
                .toList();
    }

    public boolean isDossierAuthorized(JwtUserPrincipal principal, Long patientId) {
        if (principal.isAdmin()) return true;
        if (principal.userId() == null) return false;
        if (principal.isMedecin()) {
            return repository.existsByPraticienIdAndPatientIdAndStatutIn(
                    principal.userId(), patientId, DOSSIER_AUTHORIZED_STATUTS
            );
        }
        return principal.isPatient() && principal.userId().equals(patientId);
    }

    private void assertCanView(RendezVous rdv, JwtUserPrincipal principal) {
        if (principal.isAdmin()) return;
        if (principal.userId() != null) {
            if (principal.isMedecin() && principal.userId().equals(rdv.getPraticienId())) return;
            if (principal.isPatient() && principal.userId().equals(rdv.getPatientId())) return;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous n'êtes pas autorisé à accéder à ce rendez-vous.");
    }

    private void assertIsOwningPraticien(RendezVous rdv, JwtUserPrincipal principal) {
        if (principal.isAdmin()) return;
        if (!principal.isMedecin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Seul un praticien autorisé peut effectuer cette action."
            );
        }
        if (principal.userId() == null || !principal.userId().equals(rdv.getPraticienId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Vous ne pouvez pas traiter le rendez-vous d'un autre praticien."
            );
        }
    }

    private void checkNoOverlap(
            Long praticienId,
            LocalDate date,
            String heure,
            int dureeMinutes,
            String excludeId
    ) {
        int newStart = toMinutes(heure);
        int newEnd = newStart + dureeMinutes;

        List<RendezVous> sameDay = repository.findByPraticienIdAndDateAndStatutNot(
                praticienId, date, StatutRendezVous.ANNULE
        );

        for (RendezVous other : sameDay) {
            if ((excludeId != null && excludeId.equals(other.getId()))
                    || other.getStatut() == StatutRendezVous.REFUSE) {
                continue;
            }
            int otherStart = toMinutes(other.getHeure());
            int otherEnd = otherStart + (other.getDureeMinutes() != null ? other.getDureeMinutes() : 30);
            if (newStart < otherEnd && otherStart < newEnd) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Ce créneau (" + heure + ") chevauche un rendez-vous existant pour ce médecin."
                );
            }
        }
    }

    private int toMinutes(String hhmm) {
        String[] parts = hhmm.split(":");
        return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
    }

    @SuppressWarnings("unchecked")
    private void verifyUserExistsIfReachable(Long userId, String label, boolean mustBeMedecin) {
        try {
            RestClient client = RestClient.create(identiteServiceUrl);
            if (mustBeMedecin) {
                client.get()
                        .uri("/api/users/medecins/{id}", userId)
                        .retrieve()
                        .toBodilessEntity();
                return;
            }
            Map<String, Object> resp = client.get()
                    .uri("/api/users/{id}/exists", userId)
                    .retrieve()
                    .body(Map.class);
            if (resp != null && Boolean.FALSE.equals(resp.get("exists"))) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        label + " introuvable (ID " + userId + ")."
                );
            }
        } catch (HttpClientErrorException.NotFound e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    label + " introuvable (ID " + userId + ")."
            );
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception ignored) {
            // Si le service identité est temporairement indisponible, ne pas bloquer
        }
    }
}
