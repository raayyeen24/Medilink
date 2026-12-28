import json
import os
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from jose import jwt, JWTError
from passlib.context import CryptContext

load_dotenv()

JWT_SECRET = os.getenv("JWT_SECRET", "change-moi-avec-la-meme-cle-que-la-gateway-medilink")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))
LEGACY_HS256_ENABLED = os.getenv("LEGACY_HS256_ENABLED", "true").lower() == "true"

KEYCLOAK_ISSUER_URI = os.getenv("KEYCLOAK_ISSUER_URI", "http://localhost:8086/realms/medilink").rstrip("/")
KEYCLOAK_JWKS_URL = os.getenv(
    "KEYCLOAK_JWKS_URL",
    f"{KEYCLOAK_ISSUER_URI}/protocol/openid-connect/certs",
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

_jwks_cache: dict = {"keys": None, "fetched_at": 0.0}
_JWKS_TTL_SECONDS = 300


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)


def _fetch_jwks(force_refresh: bool = False) -> dict | None:
    now = time.time()
    if not force_refresh and _jwks_cache["keys"] and (now - _jwks_cache["fetched_at"] < _JWKS_TTL_SECONDS):
        return _jwks_cache["keys"]
    urls = [KEYCLOAK_JWKS_URL]
    fallback = f"{KEYCLOAK_ISSUER_URI}/protocol/openid-connect/certs"
    if fallback not in urls:
        urls.append(fallback)
    for url in urls:
        try:
            with urllib.request.urlopen(url, timeout=4) as resp:
                if resp.status == 200:
                    data = json.loads(resp.read().decode("utf-8"))
                    _jwks_cache["keys"] = data
                    _jwks_cache["fetched_at"] = now
                    return data
        except Exception:
            continue
    return None


def decode_keycloak_token(token: str) -> dict | None:
    try:
        unverified_header = jwt.get_unverified_header(token)
        if unverified_header.get("alg") != "RS256":
            return None
        kid = unverified_header.get("kid")
        jwks = _fetch_jwks(force_refresh=False)
        if not jwks:
            return None
        key = next((k for k in jwks.get("keys", []) if k.get("kid") == kid), None)
        if not key:
            jwks = _fetch_jwks(force_refresh=True)
            if not jwks:
                return None
            key = next((k for k in jwks.get("keys", []) if k.get("kid") == kid), None)
        if not key:
            return None
        payload = jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            issuer=KEYCLOAK_ISSUER_URI,
            options={"verify_aud": False},
        )
        return payload
    except JWTError:
        return None
    except Exception:
        return None


def decode_access_token(token: str) -> dict | None:
    try:
        header = jwt.get_unverified_header(token)
        alg = str(header.get("alg", "")).upper()
    except JWTError:
        return None
    if alg == "RS256":
        return decode_keycloak_token(token)
    if alg == "HS256" and LEGACY_HS256_ENABLED:
        try:
            return jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        except JWTError:
            return None
    return None


def extract_realm_roles(payload: dict) -> list[str]:
    roles: list[str] = []
    if isinstance(payload.get("roles"), list):
        roles.extend([str(r).upper() for r in payload["roles"]])
    realm_access = payload.get("realm_access")
    if isinstance(realm_access, dict) and isinstance(realm_access.get("roles"), list):
        roles.extend([str(r).upper() for r in realm_access["roles"]])
    return list(dict.fromkeys([r for r in roles if r in {"PATIENT", "MEDECIN", "ADMIN"}]))
