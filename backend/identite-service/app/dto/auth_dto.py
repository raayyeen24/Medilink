from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import List, Optional
from app.entity.user import RoleEnum


class RegisterRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    nom: str
    prenom: Optional[str] = None
    email: EmailStr
    mot_de_passe: str
    telephone: Optional[str] = None
    specialite: Optional[str] = None
    cabinet_nom: Optional[str] = Field(default=None, alias="cabinetNom")
    roles: Optional[List[RoleEnum]] = [RoleEnum.PATIENT]


class LoginRequest(BaseModel):
    email: EmailStr
    mot_de_passe: str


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
    statut: str = "ACTIF"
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
    statut: str = "ACTIF"

    class Config:
        from_attributes = True
