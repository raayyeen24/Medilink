package tn.esprit.medilink.facturation.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import tn.esprit.medilink.facturation.config.FeignConfig;

import java.util.Map;

@FeignClient(name = "RENDEZVOUS-SERVICE", configuration = FeignConfig.class)
public interface RendezVousFeignClient {

    @GetMapping("/api/rendezvous/{id}")
    Map<String, Object> getRendezVousById(@PathVariable("id") String id);
}
