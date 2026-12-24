
import os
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
        conn.execute(text("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS statut VARCHAR NOT NULL DEFAULT 'ACTIF'"))


ensure_utilisateur_columns()

app = FastAPI(title="MediLink - Service Identité", version="1.0.0")

app.include_router(auth_router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "identite"}
