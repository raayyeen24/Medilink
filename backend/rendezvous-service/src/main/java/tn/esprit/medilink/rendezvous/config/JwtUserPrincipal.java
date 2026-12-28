package tn.esprit.medilink.rendezvous.config;

import java.util.List;

public record JwtUserPrincipal(Long userId, String email, List<String> roles, String keycloakSub) {

    public JwtUserPrincipal(Long userId, String email, List<String> roles) {
        this(userId, email, roles, null);
    }

    public boolean hasRole(String role) {
        return roles != null && roles.contains(role);
    }

    public boolean isAdmin() {
        return hasRole("ADMIN");
    }

    public boolean isMedecin() {
        return hasRole("MEDECIN");
    }

    public boolean isPatient() {
        return hasRole("PATIENT");
    }
}
