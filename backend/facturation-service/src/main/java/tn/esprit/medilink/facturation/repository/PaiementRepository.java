package tn.esprit.medilink.facturation.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.facturation.entity.Paiement;

import java.util.List;

public interface PaiementRepository extends JpaRepository<Paiement, String> {
    List<Paiement> findByFactureId(String factureId);
    List<Paiement> findAllByOrderByDateDesc();
}
