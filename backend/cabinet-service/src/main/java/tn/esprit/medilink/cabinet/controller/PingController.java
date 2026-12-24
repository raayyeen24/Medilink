package tn.esprit.medilink.cabinet.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// Test du service et du gateway. A supprimer quand le vrai controller existe.
@RestController
public class PingController {

    @GetMapping("/api/cabinets/ping")
    public String ping() {
        return "cabinet-service OK";
    }
}
