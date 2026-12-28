package tn.esprit.medilink.dossier.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.dossier.config.JwtAuthFilter;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.QrProfilPartageRequest;
import tn.esprit.medilink.dossier.dto.QrVerificationResponseDto;
import tn.esprit.medilink.dossier.entity.QrScanAudit;
import tn.esprit.medilink.dossier.service.QrMedicalService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/qr-medical")
public class QrMedicalController {

    private final QrMedicalService qrService;

    public QrMedicalController(QrMedicalService qrService) {
        this.qrService = qrService;
    }

    @GetMapping("/me")
    public Map<String, Object> getMe(HttpServletRequest request) {
        return qrService.getOwnQrStatus(JwtAuthFilter.requirePrincipal(request));
    }

    @PostMapping("/generer")
    public Map<String, Object> generer(HttpServletRequest request) {
        return qrService.genererOuRenouveler(JwtAuthFilter.requirePrincipal(request));
    }

    @PatchMapping("/revoquer")
    public Map<String, Object> revoquer(HttpServletRequest request) {
        return qrService.revoquer(JwtAuthFilter.requirePrincipal(request));
    }

    @PutMapping("/profil-partage")
    public Map<String, Object> updateProfilPartage(
            @RequestBody QrProfilPartageRequest body,
            HttpServletRequest request
    ) {
        return qrService.updateProfilPartage(JwtAuthFilter.requirePrincipal(request), body);
    }

    @GetMapping("/audit")
    public List<QrScanAudit> getAudit(HttpServletRequest request) {
        return qrService.getOwnAudit(JwtAuthFilter.requirePrincipal(request));
    }

    @GetMapping("/admin/audit")
    public List<QrScanAudit> getAdminAudit(HttpServletRequest request) {
        return qrService.getAdminSecurityAudit(JwtAuthFilter.requirePrincipal(request));
    }

    @PostMapping("/verifier")
    public QrVerificationResponseDto verifier(
            @RequestBody Map<String, Object> body,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        String token = body != null && body.get("token") != null ? body.get("token").toString() : "";
        boolean urgence = body != null && Boolean.TRUE.equals(body.get("urgence"));
        String motif = body != null && body.get("motif") != null ? body.get("motif").toString() : null;
        return qrService.verifier(token, urgence, motif, principal);
    }
}
