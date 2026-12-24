package tn.esprit.medilink.rendezvous.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.rendezvous.entity.DisponibilitePraticien;

import java.util.List;

public interface DisponibiliteRepository extends JpaRepository<DisponibilitePraticien, String> {
    List<DisponibilitePraticien> findByPraticienIdOrderByJourIndexAsc(Long praticienId);
    void deleteByPraticienId(Long praticienId);
}
