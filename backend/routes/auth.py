from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from google.cloud.firestore import Client

from auth.dependencies import get_current_user, require_admin
from auth.security import create_access_token, hash_password, verify_password
from database.firebase import get_firestore
from models.models import UserDoc
from models.schemas import LoginRequest, Token, UserCreate, UserRead
from services.audit_service import record_audit


router = APIRouter(prefix="/auth", tags=["Authentication"])


def _normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def _user_to_read(user: UserDoc) -> UserRead:
    return UserRead(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
    )


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserCreate,
    request: Request,
    db: Client = Depends(get_firestore),
    _: UserDoc = Depends(require_admin),
):
    email = _normalize_email(str(payload.email))
    existing = db.collection("users").where("email", "==", email).limit(1).get()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    now = datetime.now(timezone.utc)
    ref = db.collection("users").document()
    ref.set(
        {
            "email": email,
            "full_name": payload.full_name,
            "hashed_password": hash_password(payload.password),
            "role": payload.role,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
    )
    user = UserDoc.from_firestore(ref.id, ref.get().to_dict())
    record_audit(db, "user.register", user=user, request=request, resource_type="user", resource_id=user.id)
    return _user_to_read(user)


@router.post("/bootstrap-admin", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def bootstrap_admin(payload: UserCreate, db: Client = Depends(get_firestore)):
    has_users = list(db.collection("users").limit(1).stream())
    if has_users:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bootstrap is available only before users exist",
        )
    email = _normalize_email(str(payload.email))
    now = datetime.now(timezone.utc)
    ref = db.collection("users").document()
    ref.set(
        {
            "email": email,
            "full_name": payload.full_name,
            "hashed_password": hash_password(payload.password),
            "role": "admin",
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
    )
    user = UserDoc.from_firestore(ref.id, ref.get().to_dict())
    return _user_to_read(user)


@router.post("/login", response_model=Token)
def login(payload: LoginRequest, request: Request, db: Client = Depends(get_firestore)):
    email = _normalize_email(str(payload.email))
    docs = list(db.collection("users").where("email", "==", email).limit(1).stream())
    if not docs:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    user = UserDoc.from_firestore(docs[0].id, docs[0].to_dict())
    if not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = create_access_token(user.id, {"role": user.role})
    record_audit(db, "auth.login", user=user, request=request)
    return {"access_token": token, "role": user.role, "user": _user_to_read(user)}


@router.get("/me", response_model=UserRead)
def me(current_user: UserDoc = Depends(get_current_user)):
    return _user_to_read(current_user)
