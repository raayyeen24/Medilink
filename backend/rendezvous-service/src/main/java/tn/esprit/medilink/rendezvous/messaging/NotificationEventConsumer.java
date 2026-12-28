package tn.esprit.medilink.rendezvous.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.medilink.rendezvous.config.RabbitMqConfig;
import tn.esprit.medilink.rendezvous.entity.ProcessedEvent;
import tn.esprit.medilink.rendezvous.repository.ProcessedEventRepository;
import tn.esprit.medilink.rendezvous.service.NotificationService;

import java.time.Instant;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationEventConsumer {

    private final ProcessedEventRepository processedRepository;
    private final NotificationService notificationService;

    @RabbitListener(queues = RabbitMqConfig.NOTIFICATIONS_QUEUE)
    @Transactional
    @SuppressWarnings("unchecked")
    public void onEvent(Map<String, Object> envelope) {
        if (envelope == null) return;
        String eventId = String.valueOf(envelope.getOrDefault("eventId", ""));
        String eventType = String.valueOf(envelope.getOrDefault("eventType", ""));
        if (eventId.isBlank() || processedRepository.existsById(eventId)) {
            return;
        }

        Map<String, Object> payload = envelope.get("payload") instanceof Map<?, ?> m
                ? (Map<String, Object>) m
                : Map.of();

        if ("FactureCreatedEvent".equals(eventType)) {
            Long patientId = toLong(payload.get("patientId"));
            String numero = String.valueOf(payload.getOrDefault("numero", ""));
            Object ttc = payload.get("montantTTC");
            if (patientId != null) {
                notificationService.notify(
                        patientId,
                        "info",
                        "Nouvelle facture disponible",
                        "La facture " + numero + " (" + ttc + " DT TTC) a été émise.",
                        payload.get("rendezVousId") != null ? String.valueOf(payload.get("rendezVousId")) : null
                );
            }
        }

        processedRepository.save(new ProcessedEvent(eventId, eventType, Instant.now()));
        log.info("NotificationEventConsumer traité {} (eventId={})", eventType, eventId);
    }

    private Long toLong(Object val) {
        if (val instanceof Number n) return n.longValue();
        if (val instanceof String s && !s.isBlank()) {
            try { return Long.parseLong(s); } catch (NumberFormatException ignored) {}
        }
        return null;
    }
}
