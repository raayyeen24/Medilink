from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.dto.auth_dto import RegisterRequest, LoginRequest, UserResponse, TokenResponse
from app.entity.user import RoleEnum
from app.repository import user_repository
from app.config.security import hash_password, verify_password, create_access_token

def to_user_response(user) -> UserResponse:
    return UserResponse(
        id=user.id,
        nom=user.nom,
        email=user.email,
        telephone=user.telephone,
        roles=[r.nom.value for r in user.roles],
    )

def register_user(db: Session, data: RegisterRequest) -> UserResponse:
    if user_repository.get_by_email(db, data.email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email déjà utilisé.")

    role_enums = data.roles if data.roles else [RoleEnum.PATIENT]
    roles = [user_repository.get_or_create_role(db, r) for r in role_enums]

    user = user_repository.create_user(
        db=db,
        nom=data.nom,
        email=data.email,
        mot_de_passe_hash=hash_password(data.mot_de_passe),
        telephone=data.telephone,
        roles=roles,
    )
    return to_user_response(user)

def login_user(db: Session, data: LoginRequest) -> TokenResponse:
    user = user_repository.get_by_email(db, data.email)
    if not user or not verify_password(data.mot_de_passe, user.mot_de_passe_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email ou mot de passe incorrect.")

    token = create_access_token({
        "sub": str(user.id),
        "email": user.email,
        "roles": [r.nom.value for r in user.roles],
    })
    return TokenResponse(access_token=token)