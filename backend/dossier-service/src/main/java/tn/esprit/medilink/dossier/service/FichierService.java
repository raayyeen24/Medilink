package tn.esprit.medilink.dossier.service;

import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.web.multipart.MultipartFile;
import tn.esprit.medilink.dossier.dto.FichierResponseDto;
import tn.esprit.medilink.dossier.dto.FichierUploadRequest;

import java.util.List;

public interface FichierService {

    FichierResponseDto upload(MultipartFile file, FichierUploadRequest request);

    FichierResponseDto trouverMetadata(String id);

    GridFsResource telecharger(String id);

    List<FichierResponseDto> lister(Long patientId);

    void supprimer(String id);
}
