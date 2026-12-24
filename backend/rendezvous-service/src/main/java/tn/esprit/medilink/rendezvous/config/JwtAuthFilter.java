package tn.esprit.medilink.rendezvous.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    public static final String ATTR_USER = "JWT_USER";

    private final String jwtSecret;
    private final ObjectMapper objectMapper;

    public JwtAuthFilter(
            @Value("${medilink.jwt.secret:change-moi-avec-la-meme-cle-que-la-gateway-medilink}") String jwtSecret,
            ObjectMapper objectMapper
    ) {
        this.jwtSecret = jwtSecret;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        boolean publicEndpoint = isPublicEndpoint(path);

        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            JwtUserPrincipal principal = parseAndVerify(token);
            if (principal == null) {
                writeUnauthorized(response, "Jeton JWT invalide ou expiré.");
                return;
            }
            request.setAttribute(ATTR_USER, principal);
            filterChain.doFilter(request, response);
            return;
        }

        if (publicEndpoint) {
            filterChain.doFilter(request, response);
            return;
        }

        writeUnauthorized(response, "Authentification JWT requise.");
    }

    private boolean isPublicEndpoint(String path) {
        if (path == null) return false;
        return path.equals("/api/rendezvous/ping")
                || path.equals("/api/rendezvous/creneaux-occupes")
                || path.startsWith("/api/disponibilites/praticien/")
                || path.startsWith("/v3/api-docs")
                || path.startsWith("/swagger-ui");
    }

    private JwtUserPrincipal parseAndVerify(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return null;

            String signingInput = parts[0] + "." + parts[1];
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(jwtSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expectedSig = mac.doFinal(signingInput.getBytes(StandardCharsets.UTF_8));
            byte[] actualSig = Base64.getUrlDecoder().decode(parts[2]);

            if (!MessageDigest.isEqual(expectedSig, actualSig)) {
                return null;
            }

            byte[] payloadBytes = Base64.getUrlDecoder().decode(parts[1]);
            JsonNode payload = objectMapper.readTree(payloadBytes);

            if (payload.has("exp")) {
                long exp = payload.get("exp").asLong();
                if (Instant.now().getEpochSecond() >= exp) {
                    return null;
                }
            }

            if (!payload.has("sub")) return null;
            Long userId = Long.parseLong(payload.get("sub").asText());
            String email = payload.has("email") ? payload.get("email").asText() : "";
            List<String> roles = new ArrayList<>();
            if (payload.has("roles") && payload.get("roles").isArray()) {
                for (JsonNode r : payload.get("roles")) {
                    roles.add(r.asText());
                }
            }
            return new JwtUserPrincipal(userId, email, roles);
        } catch (Exception e) {
            return null;
        }
    }

    private void writeUnauthorized(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"" + message + "\"}");
    }

    public static JwtUserPrincipal requirePrincipal(HttpServletRequest request) {
        Object attr = request.getAttribute(ATTR_USER);
        if (!(attr instanceof JwtUserPrincipal principal)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentification JWT requise.");
        }
        return principal;
    }

    public static JwtUserPrincipal requireMedecinOrAdmin(HttpServletRequest request) {
        JwtUserPrincipal p = requirePrincipal(request);
        if (!p.isMedecin() && !p.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé aux praticiens.");
        }
        return p;
    }
}
