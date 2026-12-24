package tn.esprit.medilink.rendezvous.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.rendezvous.config.JwtAuthFilter;
import tn.esprit.medilink.rendezvous.config.JwtUserPrincipal;
import tn.esprit.medilink.rendezvous.dto.DisponibiliteDtos.*;
import tn.esprit.medilink.rendezvous.entity.DisponibilitePraticien;
import tn.esprit.medilink.rendezvous.entity.IndisponibilitePraticien;
import tn.esprit.medilink.rendezvous.service.DisponibiliteService;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/disponibilites")
@RequiredArgsConstructor
public class DisponibiliteController {

    private final DisponibiliteService service;

    @GetMapping("/me")
    public DisponibiliteMeResponse getMine(HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(request);
        return service.getForPraticien(principal.userId());
    }

    @PutMapping("/me")
    public List<DisponibilitePraticien> saveMine(
            @Valid @RequestBody SaveRulesRequest body,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(request);
        return service.saveRules(principal.userId(), body);
    }

    @PostMapping("/me/indisponibilites")
    @ResponseStatus(HttpStatus.CREATED)
    public IndisponibilitePraticien addIndisponibilite(
            @Valid @RequestBody IndisponibiliteRequest body,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(request);
        return service.addIndisponibilite(principal.userId(), body);
    }

    @DeleteMapping("/me/indisponibilites/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteIndisponibilite(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(request);
        service.deleteIndisponibilite(id, principal.userId(), principal.isAdmin());
    }

    @GetMapping("/praticien/{praticienId}")
    public DisponibiliteMeResponse getForPraticien(@PathVariable Long praticienId) {
        return service.getForPraticien(praticienId);
    }

    @GetMapping("/praticien/{praticienId}/slots")
    public SlotsDayResponse getDaySlots(
            @PathVariable Long praticienId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return service.computeSlotsForDay(praticienId, date);
    }
}
