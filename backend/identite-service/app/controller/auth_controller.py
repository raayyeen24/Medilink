from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.config.security import decode_access_token
from app.dto.auth_dto import (
    RegisterRequest,
    LoginRequest,
    TokenResponse,
    UserResponse,
    MedecinResponse,
)
from app.repository import user_repository
from app.service import auth_service

router = APIRouter(prefix="/api", tags=["Identité"])
bearer_scheme = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Jeton JWT invalide ou expiré.")

    user = user_repository.get_by_id(db, int(payload["sub"]))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable.")
    return user


@router.post("/auth/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    return auth_service.register_user(db, data)


@router.post("/auth/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    return auth_service.login_user(db, data)


@router.get("/users/me", response_model=UserResponse)
def me(current_user=Depends(get_current_user)):
    return auth_service.to_user_response(current_user)


@router.get("/users/medecins", response_model=List[MedecinResponse])
def list_medecins(
    q: Optional[str] = Query(default=None, description="Recherche par nom, prénom, spécialité ou cabinet"),
    specialite: Optional[str] = Query(default=None, description="Filtre par spécialité"),
    db: Session = Depends(get_db),
):
    return auth_service.list_active_medecins(db, q=q, specialite=specialite)


@router.get("/users/{user_id}/exists")
def user_exists(user_id: int, db: Session = Depends(get_db)):
    return {"exists": user_repository.get_by_id(db, user_id) is not None}
