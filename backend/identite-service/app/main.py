from fastapi import FastAPI
from sqlalchemy import text
from app.config.database import Base, engine
from app.controller.auth_controller import router as auth_router

Base.metadata.create_all(bind=engine)


def ensure_utilisateur_columns():
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS prenom VARCHAR"))
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS specialite VARCHAR"))
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS cabinet_nom VARCHAR"))
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS cabinet_adresse VARCHAR"))
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS photo_url TEXT"))
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS bio_professionnelle TEXT"))
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS horaires_consultation VARCHAR"))
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS statut VARCHAR NOT NULL DEFAULT 'ACTIF'"))


ensure_utilisateur_columns()

app = FastAPI(title="MediLink - Service Identité", version="1.1.0")

# CORS est géré exclusivement par l'API Gateway (port 8080) pour éviter tout doublon d'en-tête Access-Control-Allow-Origin.
app.include_router(auth_router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "identite"}
