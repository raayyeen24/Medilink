from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.config.security import decode_access_token
from app.dto.auth_dto import (
    RegisterRequest,
    LoginRequest,
    ProfileUpdateRequest,
    AdminUserUpdateRequest,
    TokenResponse,
    UserResponse,
    MedecinResponse,
    PatientSummaryResponse,
)
from app.entity.user import RoleEnum, Utilisateur
from app.repository import user_repository
from app.service import auth_service

router = APIRouter(prefix="/api", tags=["Identité"])
bearer_scheme = HTTPBearer()


def get_current_user_with_token(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Jeton JWT invalide ou expiré.")

    sub = str(payload["sub"])
    if sub.isdigit():
        user = user_repository.get_by_id(db, int(sub))
    else:
        user = user_repository.get_by_keycloak_sub(db, sub)
        if not user and payload.get("email"):
            user = auth_service.sync_keycloak_user(db, payload)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable.")
    return user, credentials.credentials


def get_current_user(auth_ctx=Depends(get_current_user_with_token)) -> Utilisateur:
    return auth_ctx[0]


def require_roles(allowed: set[RoleEnum]):
    def dependency(current_user: Utilisateur = Depends(get_current_user)) -> Utilisateur:
        user_roles = {r.nom for r in current_user.roles}
        if not user_roles.intersection(allowed):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé pour votre rôle.",
            )
        return current_user

    return dependency


@router.post("/auth/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    return auth_service.register_user(db, data)


@router.post("/auth/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    return auth_service.login_user(db, data)


@router.get("/users/me", response_model=UserResponse)
def me(current_user: Utilisateur = Depends(get_current_user)):
    return auth_service.to_user_response(current_user)


@router.put("/users/me", response_model=UserResponse)
def update_me(
    data: ProfileUpdateRequest,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return auth_service.update_own_profile(db, current_user, data)


@router.get("/users/medecins", response_model=List[MedecinResponse])
def list_medecins(
    q: Optional[str] = Query(default=None, description="Recherche par nom, prénom, spécialité ou cabinet"),
    specialite: Optional[str] = Query(default=None, description="Filtre par spécialité"),
    db: Session = Depends(get_db),
):
    return auth_service.list_active_medecins(db, q=q, specialite=specialite)


@router.get("/users/medecins/{medecin_id}", response_model=MedecinResponse)
def get_medecin(medecin_id: int, db: Session = Depends(get_db)):
    return auth_service.get_medecin(db, medecin_id)


@router.get("/users/patients/authorized", response_model=List[PatientSummaryResponse])
def list_authorized_patients(
    auth_ctx=Depends(get_current_user_with_token),
    db: Session = Depends(get_db),
):
    current_user, token = auth_ctx
    roles = {r.nom for r in current_user.roles}
    if RoleEnum.MEDECIN not in roles and RoleEnum.ADMIN not in roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seuls les praticiens autorisés peuvent consulter la liste de leurs patients.",
        )
    if RoleEnum.ADMIN in roles and RoleEnum.MEDECIN not in roles:
        all_patients = [
            u for u in user_repository.get_all(db) if any(r.nom == RoleEnum.PATIENT for r in u.roles)
        ]
        return [auth_service.to_patient_summary(u) for u in all_patients]
    return auth_service.list_authorized_patients(db, token)


@router.get("/users", response_model=List[UserResponse])
def list_all_users(
    _admin: Utilisateur = Depends(require_roles({RoleEnum.ADMIN})),
    db: Session = Depends(get_db),
):
    return [auth_service.to_user_response(u) for u in user_repository.get_all(db)]


@router.put("/users/{user_id}", response_model=UserResponse)
def admin_update_user(
    user_id: int,
    data: AdminUserUpdateRequest,
    _admin: Utilisateur = Depends(require_roles({RoleEnum.ADMIN})),
    db: Session = Depends(get_db),
):
    return auth_service.admin_update_user(db, user_id, data)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_user(
    user_id: int,
    admin: Utilisateur = Depends(require_roles({RoleEnum.ADMIN})),
    db: Session = Depends(get_db),
):
    auth_service.admin_delete_user(db, user_id, admin.id)


@router.get("/users/by-keycloak/{keycloak_sub}", response_model=UserResponse)
def get_by_keycloak_sub(
    keycloak_sub: str,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    is_admin = any(r.nom == RoleEnum.ADMIN for r in current_user.roles)
    if not is_admin and current_user.keycloak_sub != keycloak_sub:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès refusé aux informations d'un autre utilisateur.",
        )
    user = user_repository.get_by_keycloak_sub(db, keycloak_sub)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur Keycloak non lié.")
    return auth_service.to_user_response(user)


@router.post("/users/sync-keycloak", response_model=UserResponse)
def sync_keycloak(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Jeton Keycloak invalide ou expiré.")
    if str(payload["sub"]).isdigit():
        user = user_repository.get_by_id(db, int(payload["sub"]))
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable.")
        return auth_service.to_user_response(user)
    user = auth_service.sync_keycloak_user(db, payload)
    return auth_service.to_user_response(user)


@router.get("/users/{user_id}/exists")
def user_exists(user_id: int, db: Session = Depends(get_db)):
    return {"exists": user_repository.get_by_id(db, user_id) is not None}


@router.get("/utilisateurs/ping")
def utilisateurs_ping():
    return "identite-service OK"
