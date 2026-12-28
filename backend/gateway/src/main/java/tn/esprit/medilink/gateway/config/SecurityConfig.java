package tn.esprit.medilink.gateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusReactiveJwtDecoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.ServerAuthenticationEntryPoint;
import org.springframework.security.web.server.authorization.ServerAccessDeniedHandler;
import reactor.core.publisher.Mono;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Configuration
@EnableWebFluxSecurity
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
    public SecurityWebFilterChain springSecurityFilterChain(ServerHttpSecurity http) {
        return http
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .cors(cors -> {})
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(jsonEntryPoint())
                        .accessDeniedHandler(jsonAccessDeniedHandler()))
                .authorizeExchange(ex -> ex
                        .pathMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .pathMatchers("/actuator/health", "/actuator/info").permitAll()
                        .pathMatchers("/api/auth/**").permitAll()
                        .pathMatchers(
                                "/api/utilisateurs/ping",
                                "/api/rendezvous/ping",
                                "/api/factures/ping",
                                "/api/cabinets/ping",
                                "/api/documents/ping"
                        ).permitAll()
                        .pathMatchers(HttpMethod.GET, "/api/users/medecins/**", "/api/users/*/exists").permitAll()
                        .pathMatchers(HttpMethod.GET, "/api/disponibilites/praticien/**", "/api/rendezvous/creneaux-occupes").permitAll()
                        .pathMatchers(HttpMethod.GET, "/api/tarifs/praticien/**").permitAll()
                        .pathMatchers(HttpMethod.GET, "/api/cabinets").permitAll()
                        .pathMatchers(HttpMethod.GET, "/api/cabinets/mon-cabinet").authenticated()
                        .pathMatchers(HttpMethod.GET, "/api/cabinets/*").permitAll()
                        .pathMatchers("/api/**").authenticated()
                        .anyExchange().permitAll())
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt
                                .jwtDecoder(hybridReactiveJwtDecoder())
                                .jwtAuthenticationConverter(jwtAuthConverter()))
                        .authenticationEntryPoint(jsonEntryPoint()))
                .build();
    }

    @Bean
    public ReactiveJwtDecoder hybridReactiveJwtDecoder() {
        NimbusReactiveJwtDecoder keycloakDecoder = NimbusReactiveJwtDecoder.withJwkSetUri(jwkSetUri).build();
        OAuth2TokenValidator<Jwt> withIssuer = JwtValidators.createDefaultWithIssuer(issuerUri);
        keycloakDecoder.setJwtValidator(withIssuer);

        SecretKeySpec secretKey = new SecretKeySpec(legacySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        NimbusReactiveJwtDecoder legacyDecoder = NimbusReactiveJwtDecoder.withSecretKey(secretKey).build();
        legacyDecoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefault()));

        return token -> {
            String alg = peekAlg(token);
            if ("HS256".equalsIgnoreCase(alg)) {
                if (!legacyHs256Enabled) {
                    return Mono.error(new JwtException("Algorithme HS256 désactivé."));
                }
                return legacyDecoder.decode(token);
            }
            if ("RS256".equalsIgnoreCase(alg)) {
                return keycloakDecoder.decode(token);
            }
            return Mono.error(new JwtException("Algorithme JWT non autorisé : " + (alg.isBlank() ? "inconnu" : alg)));
        };
    }

    private Converter<Jwt, Mono<AbstractAuthenticationToken>> jwtAuthConverter() {
        return jwt -> {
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
            Collection<GrantedAuthority> authorities = roleNames.stream()
                    .map(r -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + r))
                    .toList();
            return Mono.just(new JwtAuthenticationToken(jwt, authorities, jwt.getSubject()));
        };
    }

    private String peekAlg(String token) {
        try {
            return com.nimbusds.jwt.SignedJWT.parse(token).getHeader().getAlgorithm().getName();
        } catch (Exception e) {
            return "";
        }
    }

    private ServerAuthenticationEntryPoint jsonEntryPoint() {
        return (exchange, ex) -> {
            var response = exchange.getResponse();
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
            byte[] body = "{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"Authentification JWT Keycloak requise ou jeton invalide.\"}"
                    .getBytes(StandardCharsets.UTF_8);
            return response.writeWith(Mono.just(response.bufferFactory().wrap(body)));
        };
    }

    private ServerAccessDeniedHandler jsonAccessDeniedHandler() {
        return (exchange, ex) -> {
            var response = exchange.getResponse();
            response.setStatusCode(HttpStatus.FORBIDDEN);
            response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
            byte[] body = "{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Accès refusé pour votre rôle.\"}"
                    .getBytes(StandardCharsets.UTF_8);
            return response.writeWith(Mono.just(response.bufferFactory().wrap(body)));
        };
    }
}
