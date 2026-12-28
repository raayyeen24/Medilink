package tn.esprit.medilink.dossier.dto;

import java.time.LocalDate;
import java.util.List;

public record AnalyseHistoriqueDto(
        String nomAnalyse,
        String unite,
        Double valeurMinRef,
        Double valeurMaxRef,
        Double derniereValeur,
        Double valeurPrecedente,
        Double variation,
        LocalDate derniereDate,
        boolean horsReference,
        List<AnalysePointDto> points
) {
    public record AnalysePointDto(
            String id,
            LocalDate date,
            Double valeur,
            String resultatTextuel,
            boolean horsReference,
            String statutValidation,
            String laboratoire,
            String fichierId
    ) {
    }
}
