import json
import os
import urllib.error
import urllib.request
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.dto.auth_dto import (
    RegisterRequest,
    LoginRequest,
    ProfileUpdateRequest,
    AdminUserUpdateRequest,
    UserResponse,
    TokenResponse,
    MedecinResponse,
    PatientSummaryResponse,
)
from app.entity.user import RoleEnum, Utilisateur
from app.repository import user_repository
from app.config.security import hash_password, verify_password, create_access_token


def to_user_response(user: Utilisateur) -> UserResponse:
    return UserResponse(
        id=user.id,
        nom=user.nom,
        prenom=user.prenom,
        email=user.email,
        telephone=user.telephone,
        specialite=user.specialite,
        cabinetNom=user.cabinet_nom,
        cabinetAdresse=user.cabinet_adresse,
        photoUrl=user.photo_url,
        bioProfessionnelle=user.bio_professionnelle,
        horairesConsultation=user.horaires_consultation,
        statut=user.statut or "ACTIF",
        keycloakSub=user.keycloak_sub,
        roles=[r.nom.value for r in user.roles],
    )


def to_medecin_response(user: Utilisateur) -> MedecinResponse:
    return MedecinResponse(
        id=user.id,
        prenom=user.prenom,
        nom=user.nom,
        specialite=user.specialite,
        telephone=user.telephone,
        cabinetNom=user.cabinet_nom,
        cabinetAdresse=user.cabinet_adresse,
        photoUrl=user.photo_url,
        bioProfessionnelle=user.bio_professionnelle,
        horairesConsultation=user.horaires_consultation,
        statut=user.statut or "ACTIF",
    )


def to_patient_summary(user: Utilisateur) -> PatientSummaryResponse:
    return PatientSummaryResponse(
        id=user.id,
        prenom=user.prenom,
        nom=user.nom,
        email=user.email,
        telephone=user.telephone,
        photoUrl=user.photo_url,
        statut=user.statut or "ACTIF",
    )


def register_user(db: Session, data: RegisterRequest) -> UserResponse:
    if user_repository.get_by_email(db, data.email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email déjà utilisé.")

    raw_roles = data.roles if data.roles else [RoleEnum.PATIENT]
    role_enums = list(dict.fromkeys(raw_roles))
    if RoleEnum.ADMIN in role_enums:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Le rôle ADMIN n'est pas autorisé à l'inscription publique.",
        )

    roles = [user_repository.get_or_create_role(db, r) for r in role_enums]

    user = user_repository.create_user(
        db=db,
        nom=data.nom.strip(),
        prenom=data.prenom.strip() if data.prenom else None,
        email=data.email,
        mot_de_passe_hash=hash_password(data.mot_de_passe),
        telephone=data.telephone.strip() if data.telephone else None,
        specialite=data.specialite.strip() if data.specialite else None,
        cabinet_nom=data.cabinet_nom.strip() if data.cabinet_nom else None,
        cabinet_adresse=data.cabinet_adresse.strip() if data.cabinet_adresse else None,
        roles=roles,
    )
    return to_user_response(user)


def login_user(db: Session, data: LoginRequest) -> TokenResponse:
    user = user_repository.get_by_email(db, data.email)
    if not user or not verify_password(data.mot_de_passe, user.mot_de_passe_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email ou mot de passe incorrect.")
    if user.statut == "SUSPENDU":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Votre compte est suspendu.")

    token = create_access_token({
        "sub": str(user.id),
        "email": user.email,
        "roles": [r.nom.value for r in user.roles],
    })
    return TokenResponse(access_token=token)


def update_own_profile(db: Session, current_user: Utilisateur, data: ProfileUpdateRequest) -> UserResponse:
    role_names = {r.nom for r in current_user.roles}
    current_user.nom = data.nom.strip()
    current_user.prenom = data.prenom.strip() if data.prenom else None
    current_user.telephone = data.telephone.strip() if data.telephone else None
    if data.photo_url is not None:
        cleaned_photo = data.photo_url.strip()
        current_user.photo_url = cleaned_photo if cleaned_photo else None

    if RoleEnum.MEDECIN in role_names or RoleEnum.ADMIN in role_names:
        if data.specialite is not None:
            current_user.specialite = data.specialite.strip() or None
        if data.cabinet_nom is not None:
            current_user.cabinet_nom = data.cabinet_nom.strip() or None
        if data.cabinet_adresse is not None:
            current_user.cabinet_adresse = data.cabinet_adresse.strip() or None
        if data.bio_professionnelle is not None:
            current_user.bio_professionnelle = data.bio_professionnelle.strip() or None
        if data.horaires_consultation is not None:
            current_user.horaires_consultation = data.horaires_consultation.strip() or None

    db.commit()
    db.refresh(current_user)
    return to_user_response(current_user)


def list_active_medecins(
    db: Session,
    q: str | None = None,
    specialite: str | None = None,
) -> list[MedecinResponse]:
    medecins = user_repository.get_active_medecins(db, q=q, specialite=specialite)
    return [to_medecin_response(m) for m in medecins]


def get_medecin(db: Session, medecin_id: int) -> MedecinResponse:
    med = user_repository.get_medecin_by_id(db, medecin_id)
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Praticien introuvable.")
    return to_medecin_response(med)


def fetch_authorized_patient_ids_from_rdv(bearer_token: str) -> list[int]:
    urls = [
        os.getenv("RENDEZVOUS_SERVICE_URL", "").strip(),
        "http://host.docker.internal:8082",
        "http://localhost:8082",
    ]
    for base in [u for u in urls if u]:
        try:
            req = urllib.request.Request(
                f"{base}/api/rendezvous/mes-patient-ids",
                headers={"Authorization": f"Bearer {bearer_token}"},
            )
            with urllib.request.urlopen(req, timeout=3) as resp:
                if resp.status == 200:
                    data = json.loads(resp.read().decode("utf-8"))
                    return [int(x) for x in data]
        except Exception:
            continue
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Impossible de vérifier les autorisations patients auprès de rendezvous-service.",
    )


def list_authorized_patients(db: Session, bearer_token: str) -> list[PatientSummaryResponse]:
    patient_ids = fetch_authorized_patient_ids_from_rdv(bearer_token)
    users = user_repository.get_by_ids(db, patient_ids)
    return [to_patient_summary(u) for u in users]


def admin_update_user(db: Session, user_id: int, data: AdminUserUpdateRequest) -> UserResponse:
    user = user_repository.get_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable.")
    if data.nom is not None:
        user.nom = data.nom.strip()
    if data.prenom is not None:
        user.prenom = data.prenom.strip() or None
    if data.telephone is not None:
        user.telephone = data.telephone.strip() or None
    if data.specialite is not None:
        user.specialite = data.specialite.strip() or None
    if data.cabinet_nom is not None:
        user.cabinet_nom = data.cabinet_nom.strip() or None
    if data.statut is not None:
        user.statut = data.statut
    if data.roles is not None and len(data.roles) > 0:
        user.roles = [user_repository.get_or_create_role(db, r) for r in data.roles]
    db.commit()
    db.refresh(user)
    return to_user_response(user)


def sync_keycloak_user(db: Session, payload: dict) -> Utilisateur:
    from app.config.security import extract_realm_roles

    kc_sub = str(payload.get("sub", "")).strip()
    if not kc_sub:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Claim 'sub' absent du jeton Keycloak.")

    existing = user_repository.get_by_keycloak_sub(db, kc_sub)
    if existing:
        return existing

    email = (payload.get("email") or "").strip().lower()
    if email:
        by_email = user_repository.get_by_email(db, email)
        if by_email:
            if not by_email.keycloak_sub:
                by_email.keycloak_sub = kc_sub
                db.commit()
                db.refresh(by_email)
            return by_email

    role_names = extract_realm_roles(payload)
    role_enums = [RoleEnum(r) for r in role_names] if role_names else [RoleEnum.PATIENT]
    roles = [user_repository.get_or_create_role(db, r) for r in role_enums]

    nom = (payload.get("family_name") or payload.get("preferred_username") or "Utilisateur").strip()
    prenom = (payload.get("given_name") or "").strip() or None
    effective_email = email or f"{kc_sub}@medilink.local"

    user = Utilisateur(
        nom=nom,
        prenom=prenom,
        email=effective_email,
        mot_de_passe_hash="!KEYCLOAK_MANAGED!",
        statut="ACTIF",
        keycloak_sub=kc_sub,
        roles=roles,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def admin_delete_user(db: Session, user_id: int, actor_id: int) -> None:
    if user_id == actor_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Impossible de supprimer votre propre compte.")
    user = user_repository.get_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable.")
    db.delete(user)
    db.commit()
