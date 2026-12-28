package tn.esprit.medilink.facturation.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.entity.TarifPraticien;
import tn.esprit.medilink.facturation.repository.TarifPraticienRepository;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TarifServiceTest {

    @Mock
    private TarifPraticienRepository repository;

    @InjectMocks
    private TarifService service;

    @Test
    void medecinCanCreateOwnTarif() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "dr@medilink.tn", List.of("MEDECIN"), null);
        TarifPraticien req = TarifPraticien.builder()
                .nom("Consultation cabinet")
                .typeConsultation("CABINET")
                .montantHT(60.0)
                .tva(7.0)
                .praticienId(999L) // Must be overridden by authenticated doctor's ID
                .build();
        when(repository.save(any(TarifPraticien.class))).thenAnswer(inv -> {
            TarifPraticien t = inv.getArgument(0);
            t.setId("TAR-1");
            return t;
        });

        TarifPraticien created = service.create(req, medecin);
        assertEquals(2L, created.getPraticienId());
        assertEquals("Consultation cabinet", created.getNom());
        assertTrue(created.getActif());
    }

    @Test
    void medecinCanUpdateAndDeactivateOwnTarif() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "dr@medilink.tn", List.of("MEDECIN"), null);
        TarifPraticien existing = TarifPraticien.builder()
                .id("TAR-1")
                .praticienId(2L)
                .nom("Consultation")
                .typeConsultation("CABINET")
                .montantHT(60.0)
                .tva(7.0)
                .actif(true)
                .build();
        when(repository.findById("TAR-1")).thenReturn(Optional.of(existing));
        when(repository.save(any(TarifPraticien.class))).thenAnswer(inv -> inv.getArgument(0));

        TarifPraticien payload = TarifPraticien.builder()
                .nom("Consultation spécialisée")
                .typeConsultation("TELECONSULTATION")
                .montantHT(75.0)
                .tva(7.0)
                .actif(false)
                .build();
        TarifPraticien updated = service.update("TAR-1", payload, medecin);

        assertEquals("Consultation spécialisée", updated.getNom());
        assertEquals("TELECONSULTATION", updated.getTypeConsultation());
        assertEquals(75.0, updated.getMontantHT());
        assertFalse(updated.getActif());
    }

    @Test
    void otherMedecinCannotUpdateOrDeleteTarif() {
        JwtUserPrincipal otherDoctor = new JwtUserPrincipal(99L, "other@medilink.tn", List.of("MEDECIN"), null);
        TarifPraticien existing = TarifPraticien.builder()
                .id("TAR-1")
                .praticienId(2L)
                .nom("Consultation")
                .montantHT(60.0)
                .build();
        when(repository.findById("TAR-1")).thenReturn(Optional.of(existing));

        ResponseStatusException updateEx = assertThrows(
                ResponseStatusException.class,
                () -> service.update("TAR-1", existing, otherDoctor)
        );
        assertEquals(HttpStatus.FORBIDDEN, updateEx.getStatusCode());

        ResponseStatusException deleteEx = assertThrows(
                ResponseStatusException.class,
                () -> service.delete("TAR-1", otherDoctor)
        );
        assertEquals(HttpStatus.FORBIDDEN, deleteEx.getStatusCode());
        verify(repository, never()).delete(any());
    }

    @Test
    void patientCanViewOnlyActivePublicTarifsAndCannotManage() {
        JwtUserPrincipal patient = new JwtUserPrincipal(48L, "p@medilink.tn", List.of("PATIENT"), null);
        TarifPraticien active = TarifPraticien.builder().id("TAR-1").praticienId(2L).nom("Cab").montantHT(60.0).actif(true).build();
        when(repository.findByPraticienIdAndActifTrueOrderByNomAsc(2L)).thenReturn(List.of(active));

        List<TarifPraticien> pub = service.listPublicByPraticien(2L);
        assertEquals(1, pub.size());
        assertTrue(pub.get(0).getActif());

        ResponseStatusException listEx = assertThrows(
                ResponseStatusException.class,
                () -> service.listMineOrAll(patient)
        );
        assertEquals(HttpStatus.FORBIDDEN, listEx.getStatusCode());

        ResponseStatusException createEx = assertThrows(
                ResponseStatusException.class,
                () -> service.create(active, patient)
        );
        assertEquals(HttpStatus.FORBIDDEN, createEx.getStatusCode());
    }
}
