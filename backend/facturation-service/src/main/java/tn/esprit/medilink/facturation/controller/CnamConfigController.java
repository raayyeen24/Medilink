package tn.esprit.medilink.facturation.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.facturation.config.JwtAuthFilter;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.dto.CnamConfigDto;
import tn.esprit.medilink.facturation.dto.UpdateCnamConfigRequest;
import tn.esprit.medilink.facturation.service.CnamConfigService;

@RestController
@RequestMapping("/api/cnam")
@RequiredArgsConstructor
public class CnamConfigController {

    private final CnamConfigService cnamConfigService;

    @GetMapping("/config")
    public CnamConfigDto getConfig(HttpServletRequest request) {
        JwtAuthFilter.requirePrincipal(request);
        return cnamConfigService.getConfig();
    }

    @PutMapping("/config")
    public CnamConfigDto updateConfig(
            @Valid @RequestBody UpdateCnamConfigRequest body,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return cnamConfigService.updateRate(body.tauxRemboursement(), principal);
    }
}
