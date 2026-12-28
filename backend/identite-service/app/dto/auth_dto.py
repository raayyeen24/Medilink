import re
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from typing import List, Optional
from app.entity.user import RoleEnum

PHONE_REGEX = re.compile(r"^[+0-9\s.\-()]{8,22}$")


class RegisterRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    nom: str = Field(..., min_length=2, max_length=100)
    prenom: Optional[str] = Field(default=None, max_length=100)
    email: EmailStr
    mot_de_passe: str = Field(..., min_length=6, max_length=128)
    telephone: Optional[str] = Field(default=None, max_length=25)
    specialite: Optional[str] = Field(default=None, max_length=120)
    cabinet_nom: Optional[str] = Field(default=None, alias="cabinetNom", max_length=150)
    cabinet_adresse: Optional[str] = Field(default=None, alias="cabinetAdresse", max_length=255)
    roles: Optional[List[RoleEnum]] = [RoleEnum.PATIENT]

    @field_validator("nom")
    @classmethod
    def validate_nom(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Le nom doit contenir au moins 2 caractères.")
        return cleaned

    @field_validator("telephone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip()
        if not PHONE_REGEX.match(cleaned):
            raise ValueError("Numéro de téléphone invalide.")
        return cleaned


class LoginRequest(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(..., min_length=1)


class ProfileUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    nom: str = Field(..., min_length=2, max_length=100)
    prenom: Optional[str] = Field(default=None, max_length=100)
    telephone: Optional[str] = Field(default=None, max_length=25)
    specialite: Optional[str] = Field(default=None, max_length=120)
    cabinet_nom: Optional[str] = Field(default=None, alias="cabinetNom", max_length=150)
    cabinet_adresse: Optional[str] = Field(default=None, alias="cabinetAdresse", max_length=255)
    photo_url: Optional[str] = Field(default=None, alias="photoUrl", max_length=750000)
    bio_professionnelle: Optional[str] = Field(default=None, alias="bioProfessionnelle", max_length=2000)
    horaires_consultation: Optional[str] = Field(default=None, alias="horairesConsultation", max_length=255)

    @field_validator("nom")
    @classmethod
    def validate_nom(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Le nom doit contenir au moins 2 caractères.")
        return cleaned

    @field_validator("telephone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip()
        if not PHONE_REGEX.match(cleaned):
            raise ValueError("Numéro de téléphone invalide.")
        return cleaned


class AdminUserUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    nom: Optional[str] = Field(default=None, min_length=2, max_length=100)
    prenom: Optional[str] = Field(default=None, max_length=100)
    telephone: Optional[str] = Field(default=None, max_length=25)
    specialite: Optional[str] = Field(default=None, max_length=120)
    cabinet_nom: Optional[str] = Field(default=None, alias="cabinetNom", max_length=150)
    statut: Optional[str] = Field(default=None, pattern="^(ACTIF|INACTIF|SUSPENDU)$")
    roles: Optional[List[RoleEnum]] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    nom: str
    prenom: Optional[str] = None
    email: EmailStr
    telephone: Optional[str] = None
    specialite: Optional[str] = None
    cabinetNom: Optional[str] = None
    cabinetAdresse: Optional[str] = None
    photoUrl: Optional[str] = None
    bioProfessionnelle: Optional[str] = None
    horairesConsultation: Optional[str] = None
    statut: str = "ACTIF"
    keycloakSub: Optional[str] = None
    roles: List[str]

    class Config:
        from_attributes = True


class MedecinResponse(BaseModel):
    id: int
    prenom: Optional[str] = None
    nom: str
    specialite: Optional[str] = None
    telephone: Optional[str] = None
    cabinetNom: Optional[str] = None
    cabinetAdresse: Optional[str] = None
    photoUrl: Optional[str] = None
    bioProfessionnelle: Optional[str] = None
    horairesConsultation: Optional[str] = None
    statut: str = "ACTIF"

    class Config:
        from_attributes = True


class PatientSummaryResponse(BaseModel):
    id: int
    prenom: Optional[str] = None
    nom: str
    email: EmailStr
    telephone: Optional[str] = None
    photoUrl: Optional[str] = None
    statut: str = "ACTIF"

    class Config:
        from_attributes = True
