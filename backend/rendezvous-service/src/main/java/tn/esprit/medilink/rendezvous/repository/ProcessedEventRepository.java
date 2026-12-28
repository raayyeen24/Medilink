package tn.esprit.medilink.rendezvous.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.rendezvous.entity.ProcessedEvent;

public interface ProcessedEventRepository extends JpaRepository<ProcessedEvent, String> {
}
