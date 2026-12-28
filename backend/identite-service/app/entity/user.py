import enum
from sqlalchemy import Column, Integer, String, Text, Table, ForeignKey, Enum
from sqlalchemy.orm import relationship
from app.config.database import Base


class RoleEnum(str, enum.Enum):
    PATIENT = "PATIENT"
    MEDECIN = "MEDECIN"
    ADMIN = "ADMIN"


utilisateur_roles = Table(
    "utilisateur_roles",
    Base.metadata,
    Column("utilisateur_id", Integer, ForeignKey("utilisateurs.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", Integer, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
)


class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    nom = Column(Enum(RoleEnum), unique=True, nullable=False)


class Utilisateur(Base):
    __tablename__ = "utilisateurs"

    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String, nullable=False)
    prenom = Column(String, nullable=True)
    email = Column(String, unique=True, index=True, nullable=False)
    mot_de_passe_hash = Column(String, nullable=False)
    telephone = Column(String, nullable=True)
    specialite = Column(String, nullable=True)
    cabinet_nom = Column(String, nullable=True)
    cabinet_adresse = Column(String, nullable=True)
    photo_url = Column(Text, nullable=True)
    bio_professionnelle = Column(Text, nullable=True)
    horaires_consultation = Column(String, nullable=True)
    statut = Column(String, nullable=False, default="ACTIF", server_default="ACTIF")
    keycloak_sub = Column(String, unique=True, index=True, nullable=True)

    roles = relationship("Role", secondary=utilisateur_roles, lazy="joined")
