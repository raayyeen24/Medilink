from pydantic import BaseModel, EmailStr
from typing import List, Optional
from app.entity.user import RoleEnum

class RegisterRequest(BaseModel):
    nom: str
    email: EmailStr
    mot_de_passe: str
    telephone: Optional[str] = None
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
    email: EmailStr
    telephone: Optional[str] = None
    roles: List[str]

    class Config:
        from_attributes = True