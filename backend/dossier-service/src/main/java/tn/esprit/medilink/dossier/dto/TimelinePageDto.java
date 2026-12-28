package tn.esprit.medilink.dossier.dto;

import java.util.List;

public record TimelinePageDto(
        List<TimelineEventDto> items,
        long total,
        int page,
        int size
) {
}
