package tn.esprit.medilink.dossier.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.dossier.dto.TimelinePageDto;
import tn.esprit.medilink.dossier.service.DossierAccessService;
import tn.esprit.medilink.dossier.service.TimelineService;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/timeline")
public class TimelineController {

    private final TimelineService timelineService;
    private final DossierAccessService accessService;

    public TimelineController(TimelineService timelineService, DossierAccessService accessService) {
        this.timelineService = timelineService;
        this.accessService = accessService;
    }

    @GetMapping("/patient/{patientId}")
    public TimelinePageDto getTimeline(
            @PathVariable Long patientId,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request
    ) {
        accessService.assertCanAccessPrivateMedicalData(request, patientId);
        return timelineService.getTimelineForPatient(patientId, type, from, to, q, page, size);
    }
}
