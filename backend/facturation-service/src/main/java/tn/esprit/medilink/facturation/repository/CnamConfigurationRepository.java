package tn.esprit.medilink.facturation.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.facturation.entity.CnamConfiguration;

public interface CnamConfigurationRepository extends JpaRepository<CnamConfiguration, Long> {
}
