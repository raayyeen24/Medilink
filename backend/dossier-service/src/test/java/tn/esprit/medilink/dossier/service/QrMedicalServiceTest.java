package tn.esprit.medilink.dossier.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.QrVerificationResponseDto;
import tn.esprit.medilink.dossier.entity.QrMedical;
import tn.esprit.medilink.dossier.entity.QrScanAudit;
import tn.esprit.medilink.dossier.repository.QrMedicalRepository;
import tn.esprit.medilink.dossier.repository.QrScanAuditRepository;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QrMedicalServiceTest {

    @Mock
    private QrMedicalRepository qrRepository;

    @Mock
    private QrScanAuditRepository auditRepository;

    @InjectMocks
    private QrMedicalService service;

    @Test
    void generatesOpaqueTokenAndStoresOnlyHash() {
        JwtUserPrincipal patient = new JwtUserPrincipal(48L, "p@test.tn", List.of("PATIENT"), null);
        when(qrRepository.findByPatientId(48L)).thenReturn(Optional.empty());
        when(qrRepository.save(any(QrMedical.class))).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> result = service.genererOuRenouveler(patient);
        String token = (String) result.get("token");
        assertNotNull(token);
        assertTrue(((String) result.get("qrContent")).startsWith("medilink-qr://"));
        assertFalse(result.containsKey("tokenHash"));
        assertEquals("ACTIF", result.get("statut"));
    }

    @Test
    void rejectsRevokedAndExpiredQrCodesAndAuditsScan() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "dr@test.tn", List.of("MEDECIN"), null);
        String raw = "opaque-token-123";
        String hash = QrMedicalService.sha256Hex(raw);

        QrMedical revoked = QrMedical.builder()
                .id("qr-1").patientId(48L).tokenHash(hash).statut("REVOQUE")
                .dateExpiration(Instant.now().plusSeconds(3600)).build();
        when(qrRepository.findByTokenHash(hash)).thenReturn(Optional.of(revoked));

        QrVerificationResponseDto revResp = service.verifier("medilink-qr://" + raw, false, "Controle", medecin);
        assertFalse(revResp.valide());
        assertEquals("REVOQUE", revResp.statut());

        QrMedical expired = QrMedical.builder()
                .id("qr-1").patientId(48L).tokenHash(hash).statut("ACTIF")
                .dateExpiration(Instant.now().minusSeconds(60)).build();
        when(qrRepository.findByTokenHash(hash)).thenReturn(Optional.of(expired));

        QrVerificationResponseDto expResp = service.verifier(raw, true, "Urgence", medecin);
        assertFalse(expResp.valide());
        assertEquals("EXPIRE", expResp.statut());

        verify(auditRepository, times(2)).save(any(QrScanAudit.class));
    }

    @Test
    void validQrReturnsOnlyExplicitlyAuthorizedFields() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "dr@test.tn", List.of("MEDECIN"), null);
        String raw = "valid-token";
        String hash = QrMedicalService.sha256Hex(raw);

        QrMedical qr = QrMedical.builder()
                .id("qr-1").patientId(48L).identifiantMedical("ML-MED-AAA").tokenHash(hash).statut("ACTIF")
                .dateExpiration(Instant.now().plusSeconds(86400))
                .groupeSanguin("O+").groupeSanguinVerifie(true).partagerGroupeSanguin(false)
                .allergies(List.of("Pénicilline")).partagerAllergies(true)
                .traitements(List.of("Insuline")).partagerTraitements(false)
                .build();
        when(qrRepository.findByTokenHash(hash)).thenReturn(Optional.of(qr));

        QrVerificationResponseDto resp = service.verifier(raw, false, "Consultation", medecin);
        assertTrue(resp.valide());
        assertEquals("ML-MED-AAA", resp.identifiantMedical());
        assertNull(resp.groupeSanguin());
        assertEquals(List.of("Pénicilline"), resp.allergies());
        assertTrue(resp.traitements().isEmpty());
    }

    @Test
    void nonMedecinCannotVerifyQrCode() {
        JwtUserPrincipal patient = new JwtUserPrincipal(48L, "p@test.tn", List.of("PATIENT"), null);
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.verifier("abc", false, null, patient)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }
}
