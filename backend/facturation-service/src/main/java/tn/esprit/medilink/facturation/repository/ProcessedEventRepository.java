package tn.esprit.medilink.facturation.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.facturation.entity.ProcessedEvent;

public interface ProcessedEventRepository extends JpaRepository<ProcessedEvent, String> {
}
