package tn.esprit.medilink.rendezvous.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.rendezvous.config.JwtAuthFilter;
import tn.esprit.medilink.rendezvous.config.JwtUserPrincipal;
import tn.esprit.medilink.rendezvous.dto.ConsultationDtos.ConsultationCreateRequest;
import tn.esprit.medilink.rendezvous.dto.ConsultationDtos.ConsultationUpdateRequest;
import tn.esprit.medilink.rendezvous.entity.Consultation;
import tn.esprit.medilink.rendezvous.service.ConsultationService;

import java.util.List;

@RestController
@RequestMapping("/api/consultations")
@RequiredArgsConstructor
public class ConsultationController {

    private final ConsultationService service;

    @GetMapping
    public List<Consultation> list(
            HttpServletRequest request,
            @RequestParam(required = false) Long patientId
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.listForUser(principal, patientId);
    }

    @GetMapping("/{id}")
    public Consultation getById(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.getById(id, principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Consultation create(
            @Valid @RequestBody ConsultationCreateRequest body,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(request);
        return service.create(body, principal);
    }

    @PutMapping("/{id}")
    public Consultation update(
            @PathVariable String id,
            @Valid @RequestBody ConsultationUpdateRequest body,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(request);
        return service.update(id, body, principal);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        service.delete(id, principal);
    }
}
