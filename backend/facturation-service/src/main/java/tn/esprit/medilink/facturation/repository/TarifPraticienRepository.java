package tn.esprit.medilink.facturation.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.facturation.entity.TarifPraticien;

import java.util.List;

public interface TarifPraticienRepository extends JpaRepository<TarifPraticien, String> {
    List<TarifPraticien> findByPraticienIdOrderByNomAsc(Long praticienId);
    List<TarifPraticien> findByPraticienIdAndActifTrueOrderByNomAsc(Long praticienId);
    List<TarifPraticien> findAllByOrderByPraticienIdAscNomAsc();
}
