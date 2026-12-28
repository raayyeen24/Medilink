package tn.esprit.medilink.facturation.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CnamConfigDto(
        BigDecimal tauxRemboursement,
        LocalDateTime updatedAt,
        String updatedBy
) {
}
