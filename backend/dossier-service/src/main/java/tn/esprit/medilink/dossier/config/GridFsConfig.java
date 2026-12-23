package tn.esprit.medilink.dossier.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.data.mongodb.core.convert.MongoConverter;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;

@Configuration
public class GridFsConfig {

    public static final String BUCKET_NAME = "fichiers_medicaux";

    @Bean
    public GridFsTemplate gridFsTemplate(MongoDatabaseFactory dbFactory, MongoConverter mongoConverter) {
        return new GridFsTemplate(dbFactory, mongoConverter, BUCKET_NAME);
    }
}
