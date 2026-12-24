package tn.esprit.medilink.rendezvous.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.rendezvous.dto.CreneauOccupeDto;
import tn.esprit.medilink.rendezvous.dto.RendezVousRequest;
import tn.esprit.medilink.rendezvous.dto.RendezVousUpdateRequest;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.service.RendezVousService;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/rendezvous")
@RequiredArgsConstructor
public class RendezVousController {

    private final RendezVousService service;

    @GetMapping
    public List<RendezVous> list(
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) Long praticienId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) StatutRendezVous statut
    ) {
        return service.list(patientId, praticienId, date, statut);
    }

    @GetMapping("/creneaux-occupes")
    public List<CreneauOccupeDto> creneauxOccupes(
            @RequestParam Long praticienId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return service.getCreneauxOccupes(praticienId, date);
    }

    @GetMapping("/{id}")
    public RendezVous getById(@PathVariable String id) {
        return service.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RendezVous create(@Valid @RequestBody RendezVousRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    public RendezVous update(@PathVariable String id, @Valid @RequestBody RendezVousUpdateRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        service.delete(id);
    }
}
