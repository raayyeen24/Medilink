package tn.esprit.medilink.rendezvous.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.rendezvous.entity.NotificationEvent;
import tn.esprit.medilink.rendezvous.repository.NotificationRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository repository;

    public List<NotificationEvent> listForUser(Long userId) {
        return repository.findTop50ByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public void notify(Long userId, String type, String title, String message, String rdvId) {
        if (userId == null) return;
        repository.save(NotificationEvent.builder()
                .userId(userId)
                .type(type)
                .title(title)
                .message(message)
                .rdvId(rdvId)
                .read(false)
                .build());
    }

    @Transactional
    public NotificationEvent markRead(String id, Long currentUserId) {
        NotificationEvent event = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification introuvable."));
        if (!event.getUserId().equals(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé à cette notification.");
        }
        event.setRead(true);
        return repository.save(event);
    }

    @Transactional
    public void markAllRead(Long currentUserId) {
        List<NotificationEvent> list = repository.findTop50ByUserIdOrderByCreatedAtDesc(currentUserId);
        list.forEach(n -> n.setRead(true));
        repository.saveAll(list);
    }
}
