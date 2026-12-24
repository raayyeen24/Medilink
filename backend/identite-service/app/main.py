from fastapi import FastAPI
from app.config.database import Base, engine
from app.controller.auth_controller import router as auth_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="MediLink - Service Identité", version="1.0.0")
app.include_router(auth_router)

@app.get("/health")
def health():
    return {"status": "ok", "service": "identite"}