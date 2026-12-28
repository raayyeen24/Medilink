package tn.esprit.medilink.rendezvous.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.rendezvous.config.JwtUserPrincipal;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.entity.TypeConsultation;
import tn.esprit.medilink.rendezvous.messaging.RendezVousEventPublisher;
import tn.esprit.medilink.rendezvous.repository.RendezVousRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RendezVousServiceSecurityTest {

    @Mock
    private RendezVousRepository repository;

    @Mock
    private DisponibiliteService disponibiliteService;

    @Mock
    private NotificationService notificationService;

    @Mock
    private RendezVousEventPublisher eventPublisher;

    @InjectMocks
    private RendezVousService service;

    private RendezVous sampleRdv(String id, Long patientId, Long praticienId, StatutRendezVous statut) {
        return RendezVous.builder()
                .id(id)
                .patientId(patientId)
                .patientNom("Patient " + patientId)
                .praticienId(praticienId)
                .praticienNom("Dr " + praticienId)
                .date(LocalDate.now().plusDays(1))
                .heure("10:00")
                .dureeMinutes(30)
                .type(TypeConsultation.CABINET)
                .statut(statut)
                .motif("Consultation")
                .build();
    }

    @Test
    void unknownRoleCannotListRendezVous() {
        JwtUserPrincipal unknown = new JwtUserPrincipal(50L, "x@test.tn", List.of("UNKNOWN"), null);
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.listForUser(unknown, null, null, null, null)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verifyNoInteractions(repository);
    }

    @Test
    void unknownRoleIsNotAuthorizedForDossier() {
        JwtUserPrincipal unknown = new JwtUserPrincipal(10L, "x@test.tn", List.of("GUEST"), null);
        assertFalse(service.isDossierAuthorized(unknown, 10L));
    }

    @Test
    void adminListAuthorizedPatientIdsQueriesAllInsteadOfByPraticien() {
        JwtUserPrincipal admin = new JwtUserPrincipal(1L, "admin@medilink.tn", List.of("ADMIN"), null);
        when(repository.findAllByOrderByDateDescHeureDesc()).thenReturn(List.of(
                sampleRdv("rdv-1", 10L, 2L, StatutRendezVous.CONFIRME),
                sampleRdv("rdv-2", 11L, 3L, StatutRendezVous.EN_ATTENTE),
                sampleRdv("rdv-3", 12L, 3L, StatutRendezVous.TERMINE)
        ));

        List<Long> authorized = service.listAuthorizedPatientIds(admin, true);
        assertEquals(List.of(10L, 12L), authorized);
        verify(repository).findAllByOrderByDateDescHeureDesc();
        verify(repository, never()).findByPraticienIdOrderByDateDescHeureDesc(anyLong());
    }

    @Test
    void medecinListAuthorizedPatientIdsFiltersAuthorizedStatutsOnly() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "med@medilink.tn", List.of("MEDECIN"), null);
        when(repository.findByPraticienIdOrderByDateDescHeureDesc(2L)).thenReturn(List.of(
                sampleRdv("rdv-1", 10L, 2L, StatutRendezVous.CONFIRME),
                sampleRdv("rdv-2", 11L, 2L, StatutRendezVous.EN_ATTENTE),
                sampleRdv("rdv-3", 12L, 2L, StatutRendezVous.REFUSE),
                sampleRdv("rdv-4", 13L, 2L, StatutRendezVous.TERMINE)
        ));

        List<Long> authorized = service.listAuthorizedPatientIds(medecin, true);
        assertEquals(List.of(10L, 13L), authorized);
    }

    @Test
    void medecinCannotAcceptAnotherMedecinsRendezVous() {
        JwtUserPrincipal otherMedecin = new JwtUserPrincipal(9L, "other@medilink.tn", List.of("MEDECIN"), null);
        RendezVous rdv = sampleRdv("rdv-1", 10L, 2L, StatutRendezVous.EN_ATTENTE);
        when(repository.findById("rdv-1")).thenReturn(Optional.of(rdv));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.accepter("rdv-1", otherMedecin)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void patientCannotViewAnotherPatientsRendezVous() {
        JwtUserPrincipal patientA = new JwtUserPrincipal(10L, "a@medilink.tn", List.of("PATIENT"), null);
        RendezVous rdvB = sampleRdv("rdv-b", 20L, 2L, StatutRendezVous.CONFIRME);
        when(repository.findById("rdv-b")).thenReturn(Optional.of(rdvB));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.getByIdForUser("rdv-b", patientA)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }
}
