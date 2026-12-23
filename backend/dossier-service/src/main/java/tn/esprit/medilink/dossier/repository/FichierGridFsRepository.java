package tn.esprit.medilink.dossier.repository;

import com.mongodb.client.gridfs.model.GridFSFile;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.stereotype.Repository;
import tn.esprit.medilink.dossier.entity.FichierMetadata;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Repository
public class FichierGridFsRepository {

    private final GridFsTemplate gridFsTemplate;

    public FichierGridFsRepository(GridFsTemplate gridFsTemplate) {
        this.gridFsTemplate = gridFsTemplate;
    }

    public String save(InputStream inputStream, String filename, String contentType, FichierMetadata metadata) {
        Document metaDoc = new Document();
        metaDoc.put("patientId", metadata.getPatientId());
        if (metadata.getDocumentId() != null && !metadata.getDocumentId().isBlank()) {
            metaDoc.put("documentId", metadata.getDocumentId());
        }
        if (metadata.getDescription() != null && !metadata.getDescription().isBlank()) {
            metaDoc.put("description", metadata.getDescription());
        }
        metaDoc.put("originalFilename", metadata.getOriginalFilename());
        metaDoc.put("contentType", metadata.getContentType());
        metaDoc.put("size", metadata.getSize());
        metaDoc.put("uploadedAt", metadata.getUploadedAt().toString());

        ObjectId id = gridFsTemplate.store(inputStream, filename, contentType, metaDoc);
        return id.toHexString();
    }

    public Optional<GridFSFile> findById(String id) {
        if (!ObjectId.isValid(id)) {
            return Optional.empty();
        }
        GridFSFile file = gridFsTemplate.findOne(Query.query(Criteria.where("_id").is(new ObjectId(id))));
        return Optional.ofNullable(file);
    }

    public List<GridFSFile> findAll() {
        List<GridFSFile> files = new ArrayList<>();
        gridFsTemplate.find(new Query()).into(files);
        return files;
    }

    public List<GridFSFile> findByPatientId(Long patientId) {
        List<GridFSFile> files = new ArrayList<>();
        gridFsTemplate.find(Query.query(Criteria.where("metadata.patientId").is(patientId))).into(files);
        return files;
    }

    public GridFsResource getResource(GridFSFile file) {
        return gridFsTemplate.getResource(file);
    }

    public void deleteById(String id) {
        if (ObjectId.isValid(id)) {
            gridFsTemplate.delete(Query.query(Criteria.where("_id").is(new ObjectId(id))));
        }
    }
}
