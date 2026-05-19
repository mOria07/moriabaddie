from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from google.cloud.firestore import Client

from auth.dependencies import get_current_user, require_admin
from database.firebase import get_firestore
from models.models import DeviceDoc, UserDoc
from models.schemas import (
    DeviceCreate,
    DeviceHeartbeat,
    DeviceRead,
    DeviceUpdate,
    MessageResponse,
    WorkstationLinkRequest,
)
from websocket.manager import manager


router = APIRouter(prefix="/devices", tags=["Devices"])


def _doc_to_read(d: DeviceDoc) -> DeviceRead:
    return DeviceRead(
        id=d.id,
        hostname=d.hostname,
        ip_address=d.ip_address,
        mac_address=d.mac_address,
        os_name=d.os_name,
        agent_version=d.agent_version,
        location=d.location,
        status=d.status,
        cpu_usage=d.cpu_usage,
        ram_usage=d.ram_usage,
        last_seen=d.last_seen,
        created_at=d.created_at,
    )


@router.get("", response_model=list[DeviceRead])
def list_devices(db: Client = Depends(get_firestore), _: UserDoc = Depends(get_current_user)):
    docs = db.collection("devices").order_by("hostname").stream()
    devices = [DeviceDoc.from_firestore(d.id, d.to_dict()) for d in docs]
    devices.sort(key=lambda d: (d.last_seen is None, d.last_seen or datetime.min), reverse=True)
    return [_doc_to_read(d) for d in devices]


@router.post("/workstation/link", response_model=DeviceRead)
def link_workstation(
    payload: WorkstationLinkRequest,
    db: Client = Depends(get_firestore),
    _: UserDoc = Depends(get_current_user),
):
    """Register or refresh this desktop as a managed endpoint (any authenticated user)."""
    now = datetime.now(timezone.utc)
    existing = list(db.collection("devices").where("hostname", "==", payload.hostname).limit(1).stream())
    if existing:
        snap = existing[0]
        ref = snap.reference
        data = snap.to_dict() or {}
        ref.update(
            {
                "status": "online",
                "last_seen": now,
                "updated_at": now,
                "os_name": payload.os_name or payload.platform or data.get("os_name"),
                "agent_version": payload.agent_version or data.get("agent_version") or "defendra-desktop",
            }
        )
        device = DeviceDoc.from_firestore(ref.id, ref.get().to_dict())
        return _doc_to_read(device)

    ref = db.collection("devices").document()
    ref.set(
        {
            "hostname": payload.hostname,
            "ip_address": "127.0.0.1",
            "mac_address": None,
            "os_name": payload.os_name or payload.platform,
            "agent_version": payload.agent_version or "defendra-desktop",
            "location": None,
            "status": "online",
            "cpu_usage": 0.0,
            "ram_usage": 0.0,
            "last_seen": now,
            "created_at": now,
            "updated_at": now,
        }
    )
    device = DeviceDoc.from_firestore(ref.id, ref.get().to_dict())
    return _doc_to_read(device)


@router.post("", response_model=DeviceRead, status_code=status.HTTP_201_CREATED)
async def create_device(
    payload: DeviceCreate,
    db: Client = Depends(get_firestore),
    _: UserDoc = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    ref = db.collection("devices").document()
    ref.set(
        {
            **payload.model_dump(),
            "status": "offline",
            "cpu_usage": 0.0,
            "ram_usage": 0.0,
            "last_seen": None,
            "created_at": now,
            "updated_at": now,
        }
    )
    device = DeviceDoc.from_firestore(ref.id, ref.get().to_dict())
    await manager.broadcast("device.created", {"id": device.id, "hostname": device.hostname})
    return _doc_to_read(device)


@router.put("/{device_id}", response_model=DeviceRead)
async def update_device(
    device_id: str,
    payload: DeviceUpdate,
    db: Client = Depends(get_firestore),
    _: UserDoc = Depends(get_current_user),
):
    ref = db.collection("devices").document(device_id)
    if not ref.get().exists:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc)
    ref.update(updates)

    device = DeviceDoc.from_firestore(device_id, ref.get().to_dict())
    await manager.broadcast("device.updated", {"id": device.id, "status": device.status})
    return _doc_to_read(device)


@router.delete("/{device_id}", response_model=MessageResponse)
def delete_device(
    device_id: str,
    db: Client = Depends(get_firestore),
    _: UserDoc = Depends(require_admin),
):
    ref = db.collection("devices").document(device_id)
    if not ref.get().exists:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    ref.delete()
    return {"message": "Device deleted"}


@router.post("/{device_id}/heartbeat", response_model=DeviceRead)
async def heartbeat(device_id: str, payload: DeviceHeartbeat, db: Client = Depends(get_firestore)):
    ref = db.collection("devices").document(device_id)
    if not ref.get().exists:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")

    now = datetime.now(timezone.utc)
    ref.update(
        {
            "status": payload.status,
            "cpu_usage": payload.cpu_usage,
            "ram_usage": payload.ram_usage,
            "last_seen": now,
            "updated_at": now,
        }
    )
    device = DeviceDoc.from_firestore(device_id, ref.get().to_dict())
    await manager.broadcast("device.heartbeat", {"id": device.id, "status": device.status})
    return _doc_to_read(device)
