package tn.esprit.medilink.rendezvous.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.rendezvous.dto.DisponibiliteDtos.*;
import tn.esprit.medilink.rendezvous.entity.*;
import tn.esprit.medilink.rendezvous.repository.DisponibiliteRepository;
import tn.esprit.medilink.rendezvous.repository.IndisponibiliteRepository;
import tn.esprit.medilink.rendezvous.repository.RendezVousRepository;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DisponibiliteService {

    private static final Map<Integer, String> JOUR_LABELS = Map.of(
            1, "Lundi",
            2, "Mardi",
            3, "Mercredi",
            4, "Jeudi",
            5, "Vendredi",
            6, "Samedi",
            7, "Dimanche"
    );

    private final DisponibiliteRepository dispoRepository;
    private final IndisponibiliteRepository indispoRepository;
    private final RendezVousRepository rdvRepository;

    @Transactional
    public DisponibiliteMeResponse getForPraticien(Long praticienId) {
        List<DisponibilitePraticien> regles = dispoRepository.findByPraticienIdOrderByJourIndexAsc(praticienId);
        if (regles.isEmpty()) {
            regles = createDefaultSchedule(praticienId);
        }
        List<IndisponibilitePraticien> indispos = indispoRepository.findByPraticienIdOrderByDateDebutAsc(praticienId);
        return new DisponibiliteMeResponse(regles, indispos);
    }

    @Transactional
    public List<DisponibilitePraticien> saveRules(Long praticienId, SaveRulesRequest request) {
        for (RuleRequest r : request.regles()) {
            if (r.actif()) {
                int start = toMinutes(r.debut());
                int end = toMinutes(r.fin());
                if (start >= end) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Pour " + JOUR_LABELS.getOrDefault(r.jourIndex(), "ce jour")
                                    + ", l'heure de début doit précéder l'heure de fin."
                    );
                }
                if (hasBoth(r.pauseDebut(), r.pauseFin())) {
                    int pStart = toMinutes(r.pauseDebut());
                    int pEnd = toMinutes(r.pauseFin());
                    if (pStart >= pEnd || pStart < start || pEnd > end) {
                        throw new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "La pause doit être comprise à l'intérieur des horaires de travail."
                        );
                    }
                }
            }
        }

        dispoRepository.deleteByPraticienId(praticienId);
        List<DisponibilitePraticien> entities = request.regles().stream()
                .map(r -> DisponibilitePraticien.builder()
                        .praticienId(praticienId)
                        .jourIndex(r.jourIndex())
                        .jourSemaine(JOUR_LABELS.getOrDefault(r.jourIndex(), r.jourSemaine()))
                        .debut(r.debut())
                        .fin(r.fin())
                        .pauseDebut(cleanTime(r.pauseDebut()))
                        .pauseFin(cleanTime(r.pauseFin()))
                        .dureeMinutes(r.dureeMinutes())
                        .type(r.type())
                        .actif(r.actif())
                        .build())
                .toList();

        return dispoRepository.saveAll(entities);
    }

    @Transactional
    public IndisponibilitePraticien addIndisponibilite(Long praticienId, IndisponibiliteRequest req) {
        if (req.dateFin().isBefore(req.dateDebut())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date de fin ne peut pas être antérieure à la date de début."
            );
        }
        if (!Boolean.TRUE.equals(req.journeeEntiere())) {
            if (!hasBoth(req.heureDebut(), req.heureFin())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Les heures de début et de fin sont obligatoires pour un blocage partiel."
                );
            }
            if (toMinutes(req.heureDebut()) >= toMinutes(req.heureFin())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "L'heure de début doit précéder l'heure de fin."
                );
            }
        }

        IndisponibilitePraticien entity = IndisponibilitePraticien.builder()
                .praticienId(praticienId)
                .dateDebut(req.dateDebut())
                .dateFin(req.dateFin())
                .journeeEntiere(req.journeeEntiere())
                .heureDebut(Boolean.TRUE.equals(req.journeeEntiere()) ? null : cleanTime(req.heureDebut()))
                .heureFin(Boolean.TRUE.equals(req.journeeEntiere()) ? null : cleanTime(req.heureFin()))
                .type(req.type())
                .motif(req.motif() != null ? req.motif().trim() : null)
                .build();

        return indispoRepository.save(entity);
    }

    @Transactional
    public void deleteIndisponibilite(String id, Long praticienId, boolean isAdmin) {
        IndisponibilitePraticien entity = indispoRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Indisponibilité introuvable."));
        if (!isAdmin && !entity.getPraticienId().equals(praticienId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Vous ne pouvez pas supprimer l'indisponibilité d'un autre praticien."
            );
        }
        indispoRepository.delete(entity);
    }

    public SlotsDayResponse computeSlotsForDay(Long praticienId, LocalDate date) {
        int dayOfWeek = date.getDayOfWeek().getValue();
        List<DisponibilitePraticien> regles = dispoRepository.findByPraticienIdOrderByJourIndexAsc(praticienId);

        DisponibilitePraticien rule = regles.stream()
                .filter(r -> r.getJourIndex().equals(dayOfWeek))
                .findFirst()
                .orElse(null);

        if (!regles.isEmpty() && (rule == null || !Boolean.TRUE.equals(rule.getActif()))) {
            return new SlotsDayResponse(
                    praticienId,
                    date,
                    false,
                    rule != null ? rule.getDureeMinutes() : 30,
                    "Le praticien ne consulte pas ce jour (" + JOUR_LABELS.get(dayOfWeek) + ").",
                    List.of()
            );
        }

        List<IndisponibilitePraticien> indispos = indispoRepository
                .findByPraticienIdAndDateDebutLessThanEqualAndDateFinGreaterThanEqual(praticienId, date, date);

        for (IndisponibilitePraticien ind : indispos) {
            if (Boolean.TRUE.equals(ind.getJourneeEntiere())) {
                String reason = ind.getMotif() != null && !ind.getMotif().isBlank()
                        ? ind.getMotif()
                        : ("CONGE".equals(ind.getType()) ? "Praticien en congé" : "Journée bloquée");
                return new SlotsDayResponse(praticienId, date, false, 30, reason, List.of());
            }
        }

        String debut = rule != null ? rule.getDebut() : "08:30";
        String fin = rule != null ? rule.getFin() : "17:30";
        String pauseDebut = rule != null ? rule.getPauseDebut() : null;
        String pauseFin = rule != null ? rule.getPauseFin() : null;
        int step = rule != null && rule.getDureeMinutes() != null ? rule.getDureeMinutes() : 30;

        List<RendezVous> booked = rdvRepository.findByPraticienIdAndDateAndStatutNot(
                praticienId, date, StatutRendezVous.ANNULE
        ).stream().filter(r -> r.getStatut() != StatutRendezVous.REFUSE).toList();

        int startMin = toMinutes(debut);
        int endMin = toMinutes(fin);
        Integer pStart = hasBoth(pauseDebut, pauseFin) ? toMinutes(pauseDebut) : null;
        Integer pEnd = hasBoth(pauseDebut, pauseFin) ? toMinutes(pauseFin) : null;

        List<SlotItem> slots = new ArrayList<>();
        for (int t = startMin; t + step <= endMin; t += step) {
            int slotEnd = t + step;
            String hhmm = formatMinutes(t);
            String slotStatus = "LIBRE";
            boolean ok = true;

            if (pStart != null && pEnd != null && t < pEnd && pStart < slotEnd) {
                slotStatus = "PAUSE";
                ok = false;
            }

            if (ok) {
                for (IndisponibilitePraticien ind : indispos) {
                    if (hasBoth(ind.getHeureDebut(), ind.getHeureFin())) {
                        int iStart = toMinutes(ind.getHeureDebut());
                        int iEnd = toMinutes(ind.getHeureFin());
                        if (t < iEnd && iStart < slotEnd) {
                            slotStatus = "BLOQUE";
                            ok = false;
                            break;
                        }
                    }
                }
            }

            if (ok) {
                for (RendezVous rdv : booked) {
                    int rStart = toMinutes(rdv.getHeure());
                    int rEnd = rStart + (rdv.getDureeMinutes() != null ? rdv.getDureeMinutes() : 30);
                    if (t < rEnd && rStart < slotEnd) {
                        slotStatus = "RESERVE";
                        ok = false;
                        break;
                    }
                }
            }

            slots.add(new SlotItem(hhmm, ok, slotStatus));
        }

        boolean anyFree = slots.stream().anyMatch(SlotItem::disponible);
        return new SlotsDayResponse(
                praticienId,
                date,
                anyFree,
                step,
                anyFree ? null : "Aucun créneau disponible pour cette date.",
                slots
        );
    }

    public void assertBookingAllowedBySchedule(Long praticienId, LocalDate date, String heure, int duree) {
        int start = toMinutes(heure);
        int end = start + duree;
        int dayOfWeek = date.getDayOfWeek().getValue();

        List<IndisponibilitePraticien> indispos = indispoRepository
                .findByPraticienIdAndDateDebutLessThanEqualAndDateFinGreaterThanEqual(praticienId, date, date);
        for (IndisponibilitePraticien ind : indispos) {
            if (Boolean.TRUE.equals(ind.getJourneeEntiere())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Le praticien est indisponible à cette date (" + (ind.getMotif() != null ? ind.getMotif() : ind.getType()) + ")."
                );
            }
            if (hasBoth(ind.getHeureDebut(), ind.getHeureFin())) {
                int iStart = toMinutes(ind.getHeureDebut());
                int iEnd = toMinutes(ind.getHeureFin());
                if (start < iEnd && iStart < end) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Ce créneau est bloqué par le praticien."
                    );
                }
            }
        }

        List<DisponibilitePraticien> regles = dispoRepository.findByPraticienIdOrderByJourIndexAsc(praticienId);
        if (regles.isEmpty()) {
            return;
        }
        DisponibilitePraticien rule = regles.stream()
                .filter(r -> r.getJourIndex().equals(dayOfWeek))
                .findFirst()
                .orElse(null);

        if (rule == null || !Boolean.TRUE.equals(rule.getActif())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Le praticien ne consulte pas le " + JOUR_LABELS.get(dayOfWeek) + "."
            );
        }

        int wStart = toMinutes(rule.getDebut());
        int wEnd = toMinutes(rule.getFin());
        if (start < wStart || end > wEnd) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ce créneau est en dehors des horaires du praticien (" + rule.getDebut() + " - " + rule.getFin() + ")."
            );
        }

        if (hasBoth(rule.getPauseDebut(), rule.getPauseFin())) {
            int pStart = toMinutes(rule.getPauseDebut());
            int pEnd = toMinutes(rule.getPauseFin());
            if (start < pEnd && pStart < end) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Ce créneau chevauche la pause du praticien (" + rule.getPauseDebut() + " - " + rule.getPauseFin() + ")."
                );
            }
        }
    }

    private List<DisponibilitePraticien> createDefaultSchedule(Long praticienId) {
        List<DisponibilitePraticien> defaults = new ArrayList<>();
        for (int i = 1; i <= 7; i++) {
            boolean active = i <= 5;
            defaults.add(DisponibilitePraticien.builder()
                    .praticienId(praticienId)
                    .jourIndex(i)
                    .jourSemaine(JOUR_LABELS.get(i))
                    .debut("08:30")
                    .fin("17:00")
                    .pauseDebut("12:30")
                    .pauseFin("14:00")
                    .dureeMinutes(30)
                    .type(TypeConsultation.CABINET)
                    .actif(active)
                    .build());
        }
        return dispoRepository.saveAll(defaults);
    }

    private int toMinutes(String hhmm) {
        String[] parts = hhmm.split(":");
        return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
    }

    private String formatMinutes(int totalMinutes) {
        return String.format("%02d:%02d", totalMinutes / 60, totalMinutes % 60);
    }

    private boolean hasBoth(String a, String b) {
        return a != null && !a.isBlank() && b != null && !b.isBlank();
    }

    private String cleanTime(String t) {
        return (t == null || t.isBlank()) ? null : t.trim();
    }
}
