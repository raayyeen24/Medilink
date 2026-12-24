package tn.esprit.medilink.cabinet.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.cabinet.entity.Cabinet;

import java.util.List;
import java.util.Optional;

public interface CabinetRepository extends JpaRepository<Cabinet, String> {
    boolean existsByNomIgnoreCaseAndVilleIgnoreCase(String nom, String ville);
    List<Cabinet> findByVilleIgnoreCase(String ville);
    Optional<Cabinet> findFirstByProprietaireId(Long proprietaireId);
}
