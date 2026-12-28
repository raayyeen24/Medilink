package tn.esprit.medilink.dossier.service;

import org.springframework.stereotype.Service;
import tn.esprit.medilink.dossier.dto.TimelineEventDto;
import tn.esprit.medilink.dossier.dto.TimelinePageDto;
import tn.esprit.medilink.dossier.entity.AnalyseMedicale;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.repository.AnalyseMedicaleRepository;
import tn.esprit.medilink.dossier.repository.DocumentRepository;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Agrège dynamiquement la timeline médicale d'un patient à partir des documents
 * et des analyses stockés dans MongoDB, sans dupliquer les données métier.
 */
@Service
public class TimelineService {

    private final DocumentRepository documentRepository;
    private final AnalyseMedicaleRepository analyseRepository;

    public TimelineService(DocumentRepository documentRepository, AnalyseMedicaleRepository analyseRepository) {
        this.documentRepository = documentRepository;
        this.analyseRepository = analyseRepository;
    }

    public TimelinePageDto getTimelineForPatient(
            Long patientId,
            String type,
            LocalDate from,
            LocalDate to,
            String q,
            int page,
            int size
    ) {
        List<TimelineEventDto> events = new ArrayList<>();

        for (DocumentMedical doc : documentRepository.findByPatientId(patientId)) {
            LocalDate d = doc.getDate() != null ? doc.getDate() : LocalDate.now();
            events.add(new TimelineEventDto(
                    "DOC-" + doc.getId(),
                    doc.getPatientId(),
                    d,
                    d.atStartOfDay().toInstant(ZoneOffset.UTC),
                    doc.getType() != null ? doc.getType().toUpperCase(Locale.ROOT) : "DOCUMENT",
                    doc.getTitre(),
                    "Document médical ajouté au dossier",
                    doc.getAuteurId(),
                    doc.getId(),
                    doc.getFichier(),
                    "DOCUMENT",
                    null
            ));
        }

        for (AnalyseMedicale a : analyseRepository.findByPatientIdOrderByDatePrelevementDesc(patientId)) {
            LocalDate d = a.getDatePrelevement() != null ? a.getDatePrelevement() : LocalDate.now();
            String val = a.getValeurNumerique() != null
                    ? a.getValeurNumerique() + (a.getUnite() != null ? " " + a.getUnite() : "")
                    : (a.getResultatTextuel() != null ? a.getResultatTextuel() : "Résultat renseigné");
            String desc = val + (a.getLaboratoire() != null && !a.getLaboratoire().isBlank() ? " · " + a.getLaboratoire() : "");
            if (a.isHorsReference()) {
                desc += " (hors intervalle de référence)";
            }
            events.add(new TimelineEventDto(
                    "ANA-" + a.getId(),
                    a.getPatientId(),
                    d,
                    a.getCreatedAt() != null ? a.getCreatedAt() : d.atStartOfDay().toInstant(ZoneOffset.UTC),
                    "ANALYSE",
                    a.getNomAnalyse(),
                    desc,
                    a.getMedecinId(),
                    a.getId(),
                    a.getFichierId(),
                    "ANALYSE",
                    a.getStatutValidation()
            ));
        }

        String typeFilter = type != null && !type.isBlank() ? type.trim().toUpperCase(Locale.ROOT) : null;
        String qFilter = q != null && !q.isBlank() ? q.trim().toLowerCase(Locale.ROOT) : null;

        List<TimelineEventDto> filtered = events.stream()
                .filter(e -> typeFilter == null || e.type().equalsIgnoreCase(typeFilter))
                .filter(e -> from == null || (e.date() != null && !e.date().isBefore(from)))
                .filter(e -> to == null || (e.date() != null && !e.date().isAfter(to)))
                .filter(e -> qFilter == null
                        || (e.titre() != null && e.titre().toLowerCase(Locale.ROOT).contains(qFilter))
                        || (e.description() != null && e.description().toLowerCase(Locale.ROOT).contains(qFilter)))
                .sorted(Comparator
                        .comparing(TimelineEventDto::date, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(TimelineEventDto::timestamp, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        int fromIdx = Math.min(safePage * safeSize, filtered.size());
        int toIdx = Math.min(fromIdx + safeSize, filtered.size());

        return new TimelinePageDto(
                filtered.subList(fromIdx, toIdx),
                filtered.size(),
                safePage,
                safeSize
        );
    }
}
