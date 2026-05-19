from datetime import datetime, timezone

from fastapi import Request
from google.cloud.firestore import Client

from models.models import UserDoc


def record_audit(
    db: Client,
    action: str,
    user: UserDoc | None = None,
    request: Request | None = None,
    resource_type: str | None = None,
    resource_id: str | None = None,
) -> None:
    db.collection("audit_logs").document().set(
        {
            "user_id": user.id if user else None,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "ip_address": request.client.host if request and request.client else None,
            "user_agent": request.headers.get("user-agent") if request else None,
            "created_at": datetime.now(timezone.utc),
        }
    )
