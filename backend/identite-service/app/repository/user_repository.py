from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.entity.user import Utilisateur, Role, RoleEnum


def get_by_email(db: Session, email: str) -> Utilisateur | None:
    return db.query(Utilisateur).filter(Utilisateur.email == email).first()


def get_by_keycloak_sub(db: Session, keycloak_sub: str) -> Utilisateur | None:
    return db.query(Utilisateur).filter(Utilisateur.keycloak_sub == keycloak_sub).first()


def get_by_id(db: Session, user_id: int) -> Utilisateur | None:
    return db.query(Utilisateur).filter(Utilisateur.id == user_id).first()


def get_by_ids(db: Session, user_ids: list[int]) -> list[Utilisateur]:
    if not user_ids:
        return []
    return db.query(Utilisateur).filter(Utilisateur.id.in_(user_ids)).order_by(Utilisateur.nom.asc()).all()


def get_all(db: Session) -> list[Utilisateur]:
    return db.query(Utilisateur).order_by(Utilisateur.id.asc()).all()


def get_or_create_role(db: Session, role_enum: RoleEnum) -> Role:
    role = db.query(Role).filter(Role.nom == role_enum).first()
    if not role:
        role = Role(nom=role_enum)
        db.add(role)
        db.commit()
        db.refresh(role)
    return role


def create_user(
    db: Session,
    nom: str,
    email: str,
    mot_de_passe_hash: str,
    telephone: str | None,
    roles: list[Role],
    prenom: str | None = None,
    specialite: str | None = None,
    cabinet_nom: str | None = None,
    cabinet_adresse: str | None = None,
) -> Utilisateur:
    user = Utilisateur(
        nom=nom,
        prenom=prenom,
        email=email,
        mot_de_passe_hash=mot_de_passe_hash,
        telephone=telephone,
        specialite=specialite,
        cabinet_nom=cabinet_nom,
        cabinet_adresse=cabinet_adresse,
        statut="ACTIF",
        roles=roles,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def get_active_medecins(
    db: Session,
    q: str | None = None,
    specialite: str | None = None,
) -> list[Utilisateur]:
    query = (
        db.query(Utilisateur)
        .join(Utilisateur.roles)
        .filter(Role.nom == RoleEnum.MEDECIN)
        .filter(or_(Utilisateur.statut == "ACTIF", Utilisateur.statut.is_(None)))
    )

    if specialite and specialite.strip():
        spec_term = f"%{specialite.strip()}%"
        query = query.filter(Utilisateur.specialite.ilike(spec_term))

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Utilisateur.nom.ilike(term),
                Utilisateur.prenom.ilike(term),
                Utilisateur.specialite.ilike(term),
                Utilisateur.cabinet_nom.ilike(term),
            )
        )

    return query.distinct().order_by(Utilisateur.nom.asc(), Utilisateur.id.asc()).all()


def get_medecin_by_id(db: Session, medecin_id: int) -> Utilisateur | None:
    return (
        db.query(Utilisateur)
        .join(Utilisateur.roles)
        .filter(Utilisateur.id == medecin_id)
        .filter(Role.nom == RoleEnum.MEDECIN)
        .first()
    )
