package tn.esprit.medilink.rendezvous.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.rendezvous.dto.CreneauOccupeDto;
import tn.esprit.medilink.rendezvous.dto.RendezVousRequest;
import tn.esprit.medilink.rendezvous.dto.RendezVousUpdateRequest;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.entity.TypeConsultation;
import tn.esprit.medilink.rendezvous.repository.RendezVousRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class RendezVousService {

    private final RendezVousRepository repository;

    @Value("${medilink.identite-service-url:http://localhost:8081}")
    private String identiteServiceUrl;

    public List<RendezVous> list(
            Long patientId,
            Long praticienId,
            LocalDate date,
            StatutRendezVous statut
    ) {
        return repository.findAllByOrderByDateDescHeureDesc().stream()
                .filter(r -> patientId == null || patientId.equals(r.getPatientId()))
                .filter(r -> praticienId == null || praticienId.equals(r.getPraticienId()))
                .filter(r -> date == null || date.equals(r.getDate()))
                .filter(r -> statut == null || statut == r.getStatut())
                .toList();
    }

    public RendezVous getById(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rendez-vous introuvable : " + id));
    }

    public List<CreneauOccupeDto> getCreneauxOccupes(Long praticienId, LocalDate date) {
        return repository.findByPraticienIdAndDateAndStatutNot(praticienId, date, StatutRendezVous.ANNULE)
                .stream()
                .map(r -> new CreneauOccupeDto(r.getId(), r.getHeure(), r.getDureeMinutes(), r.getStatut()))
                .toList();
    }

    @Transactional
    public RendezVous create(RendezVousRequest req) {
        if (req.type() == TypeConsultation.DOMICILE
                && (req.adresseDomicile() == null || req.adresseDomicile().isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'adresse est requise pour une consultation à domicile."
            );
        }

        verifyUserExistsIfReachable(req.patientId(), "Patient");
        verifyUserExistsIfReachable(req.praticienId(), "Médecin");

        int duree = req.dureeMinutes() != null ? req.dureeMinutes() : 30;
        checkNoOverlap(req.praticienId(), req.date(), req.heure(), duree, null);

        RendezVous entity = RendezVous.builder()
                .patientId(req.patientId())
                .patientNom(req.patientNom().trim())
                .praticienId(req.praticienId())
                .praticienNom(req.praticienNom().trim())
                .specialite(req.specialite() != null && !req.specialite().isBlank() ? req.specialite().trim() : "Médecine générale")
                .cabinetNom(req.cabinetNom() != null && !req.cabinetNom().isBlank() ? req.cabinetNom().trim() : "Cabinet médical")
                .date(req.date())
                .heure(req.heure())
                .dureeMinutes(duree)
                .type(req.type() != null ? req.type() : TypeConsultation.CABINET)
                .statut(req.statut() != null ? req.statut() : StatutRendezVous.EN_ATTENTE)
                .motif(req.motif().trim())
                .adresseDomicile(req.type() == TypeConsultation.DOMICILE && req.adresseDomicile() != null
                        ? req.adresseDomicile().trim()
                        : null)
                .notes(req.notes() != null ? req.notes().trim() : null)
                .build();

        return repository.save(entity);
    }

    @Transactional
    public RendezVous update(String id, RendezVousUpdateRequest req) {
        RendezVous existing = getById(id);

        LocalDate targetDate = req.date() != null ? req.date() : existing.getDate();
        String targetHeure = req.heure() != null ? req.heure() : existing.getHeure();
        int targetDuree = req.dureeMinutes() != null ? req.dureeMinutes() : existing.getDureeMinutes();
        StatutRendezVous targetStatut = req.statut() != null ? req.statut() : existing.getStatut();

        if (targetStatut != StatutRendezVous.ANNULE
                && (req.date() != null || req.heure() != null || req.dureeMinutes() != null)) {
            checkNoOverlap(existing.getPraticienId(), targetDate, targetHeure, targetDuree, existing.getId());
        }

        existing.setDate(targetDate);
        existing.setHeure(targetHeure);
        existing.setDureeMinutes(targetDuree);
        existing.setStatut(targetStatut);

        if (req.type() != null) {
            existing.setType(req.type());
        }
        if (req.motif() != null && !req.motif().isBlank()) {
            existing.setMotif(req.motif().trim());
        }
        if (req.adresseDomicile() != null) {
            existing.setAdresseDomicile(req.adresseDomicile().trim());
        }
        if (req.notes() != null) {
            existing.setNotes(req.notes().trim());
        }

        return repository.save(existing);
    }

    @Transactional
    public void delete(String id) {
        RendezVous existing = getById(id);
        repository.delete(existing);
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
            if (excludeId != null && excludeId.equals(other.getId())) {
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
    private void verifyUserExistsIfReachable(Long userId, String label) {
        try {
            RestClient client = RestClient.create(identiteServiceUrl);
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
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception ignored) {
            // Si le service identité est temporairement indisponible, ne pas bloquer
        }
    }
}
