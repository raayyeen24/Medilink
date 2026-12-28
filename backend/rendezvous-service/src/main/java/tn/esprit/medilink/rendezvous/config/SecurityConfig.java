package tn.esprit.medilink.rendezvous.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri:http://localhost:8086/realms/medilink/protocol/openid-connect/certs}")
    private String jwkSetUri;

    @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri:http://localhost:8086/realms/medilink}")
    private String issuerUri;

    @Value("${medilink.jwt.secret:change-moi-avec-la-meme-cle-que-la-gateway-medilink}")
    private String legacySecret;

    @Value("${medilink.security.legacy-hs256-enabled:true}")
    private boolean legacyHs256Enabled;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtAuthFilter jwtAuthFilter) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, e) -> {
                            res.setStatus(HttpStatus.UNAUTHORIZED.value());
                            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            res.setCharacterEncoding(StandardCharsets.UTF_8.name());
                            res.getWriter().write("{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"Authentification JWT requise ou jeton invalide.\"}");
                        })
                        .accessDeniedHandler((req, res, e) -> {
                            res.setStatus(HttpStatus.FORBIDDEN.value());
                            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            res.setCharacterEncoding(StandardCharsets.UTF_8.name());
                            res.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Accès refusé pour votre rôle.\"}");
                        }))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        .requestMatchers(
                                "/api/rendezvous/ping",
                                "/api/rendezvous/creneaux-occupes",
                                "/api/disponibilites/praticien/**"
                        ).permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt
                                .decoder(hybridJwtDecoder())
                                .jwtAuthenticationConverter(jwtAuthenticationConverter())))
                .addFilterAfter(jwtAuthFilter, BearerTokenAuthenticationFilter.class)
                .build();
    }

    @Bean
    public JwtDecoder hybridJwtDecoder() {
        NimbusJwtDecoder keycloakDecoder = NimbusJwtDecoder.withJwkSetUri(jwkSetUri).build();
        keycloakDecoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(issuerUri));

        SecretKeySpec secretKey = new SecretKeySpec(legacySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        NimbusJwtDecoder legacyDecoder = NimbusJwtDecoder.withSecretKey(secretKey).build();
        legacyDecoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefault()));

        return token -> {
            String alg = peekAlg(token);
            if ("HS256".equalsIgnoreCase(alg)) {
                if (!legacyHs256Enabled) {
                    throw new JwtException("Algorithme HS256 désactivé.");
                }
                return legacyDecoder.decode(token);
            }
            if ("RS256".equalsIgnoreCase(alg)) {
                return keycloakDecoder.decode(token);
            }
            throw new JwtException("Algorithme JWT non autorisé : " + (alg.isBlank() ? "inconnu" : alg));
        };
    }

    private JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(this::extractAuthorities);
        return converter;
    }

    private Collection<GrantedAuthority> extractAuthorities(Jwt jwt) {
        Set<String> roleNames = new LinkedHashSet<>();
        Map<String, Object> realmAccess = jwt.getClaim("realm_access");
        if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> list) {
            for (Object r : list) {
                if (r != null) roleNames.add(r.toString().toUpperCase(Locale.ROOT));
            }
        }
        Object directRoles = jwt.getClaim("roles");
        if (directRoles instanceof Collection<?> list) {
            for (Object r : list) {
                if (r != null) roleNames.add(r.toString().toUpperCase(Locale.ROOT));
            }
        }
        return roleNames.stream()
                .map(r -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + r))
                .toList();
    }

    private String peekAlg(String token) {
        try {
            return com.nimbusds.jwt.SignedJWT.parse(token).getHeader().getAlgorithm().getName();
        } catch (Exception e) {
            return "";
        }
    }
}
