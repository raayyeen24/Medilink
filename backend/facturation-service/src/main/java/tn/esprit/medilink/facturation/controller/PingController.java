package tn.esprit.medilink.facturation.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// Test du service et du gateway. A supprimer quand le vrai controller existe.
@RestController
public class PingController {

    @GetMapping("/api/factures/ping")
    public String ping() {
        return "facturation-service OK";
    }
}
