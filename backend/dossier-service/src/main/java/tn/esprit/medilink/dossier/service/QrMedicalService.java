package tn.esprit.medilink.dossier.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.QrProfilPartageRequest;
import tn.esprit.medilink.dossier.dto.QrVerificationResponseDto;
import tn.esprit.medilink.dossier.entity.QrMedical;
import tn.esprit.medilink.dossier.entity.QrScanAudit;
import tn.esprit.medilink.dossier.repository.QrMedicalRepository;
import tn.esprit.medilink.dossier.repository.QrScanAuditRepository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class QrMedicalService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int MAX_ATTEMPTS_PER_MINUTE = 20;
    private static final Duration DEFAULT_EXPIRY = Duration.ofDays(365);

    private final QrMedicalRepository qrRepository;
    private final QrScanAuditRepository auditRepository;
    private final Map<String, Deque<Instant>> rateLimits = new ConcurrentHashMap<>();

    public QrMedicalService(QrMedicalRepository qrRepository, QrScanAuditRepository auditRepository) {
        this.qrRepository = qrRepository;
        this.auditRepository = auditRepository;
    }

    public Map<String, Object> getOwnQrStatus(JwtUserPrincipal principal) {
        requirePatient(principal);
        QrMedical qr = qrRepository.findByPatientId(principal.userId())
                .orElseGet(() -> createInitialRecord(principal.userId()));
        Map<String, Object> out = toSafeStatusMap(qr);
        out.put("historiqueScans", auditRepository.findByPatientIdOrderByTimestampDesc(principal.userId()));
        return out;
    }

    public Map<String, Object> genererOuRenouveler(JwtUserPrincipal principal) {
        requirePatient(principal);
        QrMedical qr = qrRepository.findByPatientId(principal.userId())
                .orElseGet(() -> createInitialRecord(principal.userId()));

        String rawToken = generateOpaqueToken();
        qr.setTokenHash(sha256Hex(rawToken));
        qr.setStatut("ACTIF");
        qr.setDateCreation(Instant.now());
        qr.setDateExpiration(Instant.now().plus(DEFAULT_EXPIRY));
        QrMedical saved = qrRepository.save(qr);

        Map<String, Object> out = toSafeStatusMap(saved);
        // Le token brut est retourné UNIQUEMENT à la génération/renouvellement (jamais stocké en clair en base)
        out.put("token", rawToken);
        out.put("qrContent", "medilink-qr://" + rawToken);
        return out;
    }

    public Map<String, Object> revoquer(JwtUserPrincipal principal) {
        requirePatient(principal);
        QrMedical qr = qrRepository.findByPatientId(principal.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Aucun QR Code médical trouvé."));
        qr.setStatut("REVOQUE");
        qr.setTokenHash(null);
        return toSafeStatusMap(qrRepository.save(qr));
    }

    public Map<String, Object> updateProfilPartage(JwtUserPrincipal principal, QrProfilPartageRequest req) {
        requirePatient(principal);
        QrMedical qr = qrRepository.findByPatientId(principal.userId())
                .orElseGet(() -> createInitialRecord(principal.userId()));

        if (req.groupeSanguin() != null) {
            String gs = req.groupeSanguin().trim();
            if (!Objects.equals(gs, qr.getGroupeSanguin())) {
                qr.setGroupeSanguin(gs.isEmpty() ? null : gs);
                qr.setGroupeSanguinVerifie(false); // Doit être vérifié par un médecin si modifié
            }
        }
        qr.setAllergies(cleanList(req.allergies()));
        qr.setTraitements(cleanList(req.traitements()));
        qr.setAntecedents(cleanList(req.antecedents()));
        qr.setContactUrgence(req.contactUrgence() != null && !req.contactUrgence().isBlank() ? req.contactUrgence().trim() : null);

        qr.setPartagerGroupeSanguin(req.partagerGroupeSanguin());
        qr.setPartagerAllergies(req.partagerAllergies());
        qr.setPartagerTraitements(req.partagerTraitements());
        qr.setPartagerAntecedents(req.partagerAntecedents());
        qr.setPartagerContactUrgence(req.partagerContactUrgence());

        return toSafeStatusMap(qrRepository.save(qr));
    }

    public List<QrScanAudit> getOwnAudit(JwtUserPrincipal principal) {
        requirePatient(principal);
        return auditRepository.findByPatientIdOrderByTimestampDesc(principal.userId());
    }

    public List<QrScanAudit> getAdminSecurityAudit(JwtUserPrincipal principal) {
        if (!principal.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé aux administrateurs.");
        }
        return auditRepository.findTop100ByOrderByTimestampDesc();
    }

    public QrVerificationResponseDto verifier(
            String rawInput,
            boolean accesUrgence,
            String motif,
            JwtUserPrincipal principal
    ) {
        if (!principal.isMedecin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Seul un médecin authentifié peut vérifier un QR Code médical."
            );
        }

        String rateKey = "u:" + principal.userId();
        if (!allowAttempt(rateKey)) {
            logAudit(null, null, principal, motif, accesUrgence, false, "RATE_LIMITED");
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Trop de tentatives de vérification QR. Réessayez dans une minute."
            );
        }

        String cleanedToken = extractToken(rawInput);
        if (cleanedToken.isBlank()) {
            logAudit(null, null, principal, motif, accesUrgence, false, "INVALIDE");
            return denied("INVALIDE", "Code QR invalide ou vide.", accesUrgence);
        }

        String hash = sha256Hex(cleanedToken);
        Optional<QrMedical> opt = qrRepository.findByTokenHash(hash);
        if (opt.isEmpty()) {
            logAudit(null, null, principal, motif, accesUrgence, false, "INVALIDE");
            return denied("INVALIDE", "QR Code introuvable, invalide ou déjà révoqué.", accesUrgence);
        }

        QrMedical qr = opt.get();
        if (!"ACTIF".equalsIgnoreCase(qr.getStatut())) {
            logAudit(qr.getId(), qr.getPatientId(), principal, motif, accesUrgence, false, "REVOQUE");
            return denied("REVOQUE", "Ce QR Code médical a été révoqué par le patient.", accesUrgence);
        }
        if (qr.getDateExpiration() != null && qr.getDateExpiration().isBefore(Instant.now())) {
            logAudit(qr.getId(), qr.getPatientId(), principal, motif, accesUrgence, false, "EXPIRE");
            return denied("EXPIRE", "Ce QR Code médical a expiré. Demandez au patient de le renouveler.", accesUrgence);
        }

        logAudit(qr.getId(), qr.getPatientId(), principal, motif, accesUrgence, true, "OK");

        // Retourner UNIQUEMENT les informations explicitement autorisées par le patient
        String groupe = (qr.isPartagerGroupeSanguin() && qr.isGroupeSanguinVerifie()) ? qr.getGroupeSanguin() : null;
        List<String> allergies = qr.isPartagerAllergies() ? qr.getAllergies() : List.of();
        List<String> traitements = qr.isPartagerTraitements() ? qr.getTraitements() : List.of();
        List<String> antecedents = qr.isPartagerAntecedents() ? qr.getAntecedents() : List.of();
        String contact = qr.isPartagerContactUrgence() ? qr.getContactUrgence() : null;

        return new QrVerificationResponseDto(
                true,
                "ACTIF",
                qr.getIdentifiantMedical(),
                qr.getDateExpiration(),
                accesUrgence,
                groupe,
                allergies,
                traitements,
                antecedents,
                contact,
                accesUrgence
                        ? "Accès d'urgence journalisé. Seules les informations autorisées sont affichées."
                        : "QR Code valide. Seules les informations autorisées par le patient sont affichées."
        );
    }

    private QrMedical createInitialRecord(Long patientId) {
        String medId = "ML-MED-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        QrMedical qr = QrMedical.builder()
                .patientId(patientId)
                .identifiantMedical(medId)
                .tokenHash(null)
                .statut("REVOQUE")
                .dateCreation(Instant.now())
                .dateExpiration(null)
                .partagerAllergies(true)
                .partagerGroupeSanguin(false)
                .partagerTraitements(false)
                .partagerAntecedents(false)
                .partagerContactUrgence(false)
                .build();
        return qrRepository.save(qr);
    }

    private Map<String, Object> toSafeStatusMap(QrMedical qr) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", qr.getId());
        map.put("patientId", qr.getPatientId());
        map.put("identifiantMedical", qr.getIdentifiantMedical());
        map.put("statut", qr.getStatut());
        map.put("dateCreation", qr.getDateCreation());
        map.put("dateExpiration", qr.getDateExpiration());
        map.put("groupeSanguin", qr.getGroupeSanguin());
        map.put("groupeSanguinVerifie", qr.isGroupeSanguinVerifie());
        map.put("allergies", qr.getAllergies());
        map.put("traitements", qr.getTraitements());
        map.put("antecedents", qr.getAntecedents());
        map.put("contactUrgence", qr.getContactUrgence());
        map.put("partagerGroupeSanguin", qr.isPartagerGroupeSanguin());
        map.put("partagerAllergies", qr.isPartagerAllergies());
        map.put("partagerTraitements", qr.isPartagerTraitements());
        map.put("partagerAntecedents", qr.isPartagerAntecedents());
        map.put("partagerContactUrgence", qr.isPartagerContactUrgence());
        return map;
    }

    private QrVerificationResponseDto denied(String statut, String msg, boolean urgence) {
        return new QrVerificationResponseDto(false, statut, null, null, urgence, null, List.of(), List.of(), List.of(), null, msg);
    }

    private void logAudit(
            String qrId,
            Long patientId,
            JwtUserPrincipal principal,
            String motif,
            boolean urgence,
            boolean autorise,
            String resultat
    ) {
        auditRepository.save(QrScanAudit.builder()
                .qrId(qrId)
                .patientId(patientId)
                .scannerUserId(principal.userId())
                .scannerRole(principal.roles() != null ? String.join(",", principal.roles()) : "UNKNOWN")
                .scannerEmail(principal.email())
                .motif(motif != null && !motif.isBlank() ? motif.trim() : null)
                .accesUrgence(urgence)
                .autorise(autorise)
                .statutResultat(resultat)
                .timestamp(Instant.now())
                .build());
    }

    private boolean allowAttempt(String key) {
        Instant now = Instant.now();
        Instant windowStart = now.minusSeconds(60);
        Deque<Instant> q = rateLimits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && q.peekFirst().isBefore(windowStart)) {
                q.pollFirst();
            }
            if (q.size() >= MAX_ATTEMPTS_PER_MINUTE) {
                return false;
            }
            q.addLast(now);
            return true;
        }
    }

    private void requirePatient(JwtUserPrincipal principal) {
        if (!principal.isPatient() || principal.userId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé au patient propriétaire du QR Code médical.");
        }
    }

    private String extractToken(String raw) {
        if (raw == null) return "";
        String trimmed = raw.trim();
        if (trimmed.startsWith("medilink-qr://")) {
            return trimmed.substring("medilink-qr://".length()).trim();
        }
        return trimmed;
    }

    private List<String> cleanList(List<String> input) {
        if (input == null) return new ArrayList<>();
        return input.stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .toList();
    }

    static String generateOpaqueToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Erreur SHA-256", e);
        }
    }
}
