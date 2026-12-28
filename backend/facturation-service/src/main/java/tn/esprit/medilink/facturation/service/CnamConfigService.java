package tn.esprit.medilink.facturation.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.dto.CnamConfigDto;
import tn.esprit.medilink.facturation.entity.CnamConfiguration;
import tn.esprit.medilink.facturation.repository.CnamConfigurationRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class CnamConfigService {

    private final CnamConfigurationRepository repository;

    public CnamConfigDto getConfig() {
        CnamConfiguration config = getOrDefault();
        return new CnamConfigDto(
                config.getTauxRemboursement().setScale(2, RoundingMode.HALF_UP),
                config.getUpdatedAt(),
                config.getUpdatedBy()
        );
    }

    public BigDecimal getCurrentRate() {
        return getOrDefault().getTauxRemboursement().setScale(2, RoundingMode.HALF_UP);
    }

    @Transactional
    public CnamConfigDto updateRate(BigDecimal newRate, JwtUserPrincipal principal) {
        if (!principal.isAdmin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Seul un administrateur peut modifier le taux de remboursement CNAM."
            );
        }
        if (newRate == null || newRate.compareTo(BigDecimal.ZERO) < 0 || newRate.compareTo(new BigDecimal("100")) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le taux de remboursement CNAM doit être compris entre 0% et 100%."
            );
        }
        BigDecimal normalized = newRate.setScale(2, RoundingMode.HALF_UP);
        CnamConfiguration config = getOrDefault();
        config.setId(CnamConfiguration.SINGLETON_ID);
        config.setTauxRemboursement(normalized);
        config.setUpdatedAt(LocalDateTime.now());
        config.setUpdatedBy(principal.email() != null && !principal.email().isBlank() ? principal.email() : "ADMIN");
        CnamConfiguration saved = repository.save(config);
        return new CnamConfigDto(saved.getTauxRemboursement(), saved.getUpdatedAt(), saved.getUpdatedBy());
    }

    private CnamConfiguration getOrDefault() {
        return repository.findById(CnamConfiguration.SINGLETON_ID)
                .orElseGet(() -> CnamConfiguration.builder()
                        .id(CnamConfiguration.SINGLETON_ID)
                        .tauxRemboursement(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                        .updatedAt(null)
                        .updatedBy(null)
                        .build());
    }
}
