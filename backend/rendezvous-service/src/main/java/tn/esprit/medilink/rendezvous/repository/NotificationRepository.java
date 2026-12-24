package tn.esprit.medilink.rendezvous.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.rendezvous.entity.NotificationEvent;

import java.util.List;

public interface NotificationRepository extends JpaRepository<NotificationEvent, String> {
    List<NotificationEvent> findTop50ByUserIdOrderByCreatedAtDesc(Long userId);
}
