from sqlalchemy.orm import Session
from app.entity.user import Utilisateur, Role, RoleEnum

def get_by_email(db: Session, email: str) -> Utilisateur | None:
    return db.query(Utilisateur).filter(Utilisateur.email == email).first()

def get_by_id(db: Session, user_id: int) -> Utilisateur | None:
    return db.query(Utilisateur).filter(Utilisateur.id == user_id).first()

def get_or_create_role(db: Session, role_enum: RoleEnum) -> Role:
    role = db.query(Role).filter(Role.nom == role_enum).first()
    if not role:
        role = Role(nom=role_enum)
        db.add(role)
        db.commit()
        db.refresh(role)
    return role

def create_user(db: Session, nom: str, email: str, mot_de_passe_hash: str, telephone: str | None, roles: list[Role]) -> Utilisateur:
    user = Utilisateur(
        nom=nom,
        email=email,
        mot_de_passe_hash=mot_de_passe_hash,
        telephone=telephone,
        roles=roles,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user