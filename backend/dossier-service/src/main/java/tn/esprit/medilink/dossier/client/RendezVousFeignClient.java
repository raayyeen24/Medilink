package tn.esprit.medilink.dossier.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import tn.esprit.medilink.dossier.config.FeignConfig;

import java.util.List;
import java.util.Map;

@FeignClient(name = "RENDEZVOUS-SERVICE", configuration = FeignConfig.class)
public interface RendezVousFeignClient {

    @GetMapping("/api/rendezvous/autorisation")
    Map<String, Object> checkAutorisation(@RequestParam("patientId") Long patientId);

    @GetMapping("/api/rendezvous/mes-patient-ids")
    List<Long> getMesPatientIds(@RequestParam(value = "onlyAuthorized", defaultValue = "true") boolean onlyAuthorized);
}
