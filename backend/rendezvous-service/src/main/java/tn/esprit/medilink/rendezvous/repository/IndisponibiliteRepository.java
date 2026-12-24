package tn.esprit.medilink.rendezvous.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.rendezvous.entity.IndisponibilitePraticien;

import java.time.LocalDate;
import java.util.List;

public interface IndisponibiliteRepository extends JpaRepository<IndisponibilitePraticien, String> {
    List<IndisponibilitePraticien> findByPraticienIdOrderByDateDebutAsc(Long praticienId);

    List<IndisponibilitePraticien> findByPraticienIdAndDateDebutLessThanEqualAndDateFinGreaterThanEqual(
            Long praticienId,
            LocalDate dateFin,
            LocalDate dateDebut
    );
}
