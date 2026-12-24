package tn.esprit.medilink.cabinet.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.cabinet.config.JwtAuthFilter;
import tn.esprit.medilink.cabinet.config.JwtUserPrincipal;
import tn.esprit.medilink.cabinet.entity.Cabinet;
import tn.esprit.medilink.cabinet.service.CabinetService;

import java.util.List;

@RestController
@RequestMapping("/api/cabinets")
@RequiredArgsConstructor
public class CabinetController {

    private final CabinetService service;

    @GetMapping
    public List<Cabinet> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String ville
    ) {
        return service.list(q, ville);
    }

    @GetMapping("/mon-cabinet")
    public ResponseEntity<Cabinet> getMyCabinet(HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        if (!principal.isMedecin() && !principal.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé aux praticiens.");
        }
        return service.findMyCabinet(principal.userId())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping("/mon-cabinet")
    public Cabinet saveMyCabinet(@Valid @RequestBody Cabinet cabinet, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        if (!principal.isMedecin() && !principal.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé aux praticiens.");
        }
        return service.saveMyCabinet(cabinet, principal);
    }

    @GetMapping("/{id}")
    public Cabinet getById(@PathVariable String id) {
        return service.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Cabinet create(@Valid @RequestBody Cabinet cabinet, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.create(cabinet, principal);
    }

    @PutMapping("/{id}")
    public Cabinet update(@PathVariable String id, @Valid @RequestBody Cabinet cabinet, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.update(id, cabinet, principal);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        service.delete(id, principal);
    }
}
