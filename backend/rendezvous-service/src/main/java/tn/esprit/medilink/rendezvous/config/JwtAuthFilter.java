package tn.esprit.medilink.rendezvous.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    public static final String ATTR_USER = "JWT_USER";

    private final String identiteServiceUrl;
    private final Map<String, Long> keycloakIdCache = new ConcurrentHashMap<>();

    public JwtAuthFilter(
            @Value("${medilink.identite-service-url:http://localhost:8081}") String identiteServiceUrl
    ) {
        this.identiteServiceUrl = identiteServiceUrl;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken jwtAuth) {
            Jwt jwt = jwtAuth.getToken();
            String sub = jwt.getSubject();
            String email = jwt.getClaimAsString("email");
            if (email == null) email = jwt.getClaimAsString("preferred_username");
            if (email == null) email = "";

            List<String> roles = new ArrayList<>();
            for (GrantedAuthority ga : jwtAuth.getAuthorities()) {
                String name = ga.getAuthority();
                if (name.startsWith("ROLE_")) {
                    roles.add(name.substring(5));
                } else {
                    roles.add(name);
                }
            }

            Long userId = resolveUserId(sub, jwt);
            String kcSub = isNumeric(sub) ? null : sub;
            request.setAttribute(ATTR_USER, new JwtUserPrincipal(userId, email, roles, kcSub));
        }
        filterChain.doFilter(request, response);
    }

    private Long resolveUserId(String sub, Jwt jwt) {
        if (sub != null && isNumeric(sub)) {
            return Long.parseLong(sub);
        }
        Object claimId = jwt.getClaim("medilink_user_id");
        if (claimId instanceof Number n) {
            return n.longValue();
        }
        if (claimId instanceof String s && isNumeric(s)) {
            return Long.parseLong(s);
        }
        if (sub == null || sub.isBlank()) {
            return null;
        }
        return keycloakIdCache.computeIfAbsent(sub, key -> fetchOrSyncIdentiteUserId(key, jwt.getTokenValue()));
    }

    @SuppressWarnings("unchecked")
    private Long fetchOrSyncIdentiteUserId(String keycloakSub, String rawToken) {
        RestClient client = RestClient.create(identiteServiceUrl);
        try {
            Map<String, Object> body = client.get()
                    .uri("/api/users/by-keycloak/{sub}", keycloakSub)
                    .header("Authorization", "Bearer " + rawToken)
                    .retrieve()
                    .body(Map.class);
            if (body != null && body.get("id") instanceof Number n) {
                return n.longValue();
            }
        } catch (Exception ignored) {
            // Fall through to sync
        }
        try {
            Map<String, Object> body = client.post()
                    .uri("/api/users/sync-keycloak")
                    .header("Authorization", "Bearer " + rawToken)
                    .retrieve()
                    .body(Map.class);
            if (body != null && body.get("id") instanceof Number n) {
                return n.longValue();
            }
        } catch (Exception ignored) {
            // User could not be resolved right now
        }
        return null;
    }

    private boolean isNumeric(String s) {
        if (s == null || s.isBlank()) return false;
        for (int i = 0; i < s.length(); i++) {
            if (!Character.isDigit(s.charAt(i))) return false;
        }
        return true;
    }

    public static JwtUserPrincipal requirePrincipal(HttpServletRequest request) {
        Object attr = request.getAttribute(ATTR_USER);
        if (!(attr instanceof JwtUserPrincipal principal) || principal.userId() == null) {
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
