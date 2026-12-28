package tn.esprit.medilink.dossier.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "qr_scan_audits")
public class QrScanAudit {

    @Id
    private String id;

    private String qrId;

    @Indexed
    private Long patientId;

    private Long scannerUserId;

    private String scannerRole;

    private String scannerEmail;

    private String motif;

    private boolean accesUrgence;

    private boolean autorise;

    private String statutResultat; // OK, REVOQUE, EXPIRE, INVALIDE, RATE_LIMITED

    private Instant timestamp;
}
