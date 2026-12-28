package tn.esprit.medilink.facturation.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.dto.CnamConfigDto;
import tn.esprit.medilink.facturation.entity.CnamConfiguration;
import tn.esprit.medilink.facturation.repository.CnamConfigurationRepository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CnamConfigServiceTest {

    @Mock
    private CnamConfigurationRepository repository;

    @InjectMocks
    private CnamConfigService service;

    @Test
    void defaultRateIsZeroPercent() {
        when(repository.findById(CnamConfiguration.SINGLETON_ID)).thenReturn(Optional.empty());
        assertEquals(new BigDecimal("0.00"), service.getCurrentRate());
    }

    @Test
    void adminCanUpdateRate() {
        JwtUserPrincipal admin = new JwtUserPrincipal(1L, "admin@medilink.tn", List.of("ADMIN"), null);
        when(repository.findById(CnamConfiguration.SINGLETON_ID)).thenReturn(Optional.empty());
        when(repository.save(any(CnamConfiguration.class))).thenAnswer(inv -> inv.getArgument(0));

        CnamConfigDto dto = service.updateRate(new BigDecimal("70"), admin);
        assertEquals(new BigDecimal("70.00"), dto.tauxRemboursement());
        assertEquals("admin@medilink.tn", dto.updatedBy());
    }

    @Test
    void nonAdminCannotUpdateRate() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "dr@medilink.tn", List.of("MEDECIN"), null);
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.updateRate(new BigDecimal("50"), medecin)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void outOfRangeRateIsRejected() {
        JwtUserPrincipal admin = new JwtUserPrincipal(1L, "admin@medilink.tn", List.of("ADMIN"), null);
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.updateRate(new BigDecimal("105"), admin)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }
}
