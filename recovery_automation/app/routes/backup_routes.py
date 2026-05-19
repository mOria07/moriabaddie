"""Backup API routes."""

from fastapi import APIRouter, HTTPException, status

from app.models.schemas import BackupCreateRequest, BackupRestoreRequest
from app.services.backup_service import BackupService
from app.services.restore_service import RestoreService
from app.utils.logger import get_logger

logger = get_logger("backup_routes")

router = APIRouter(prefix="/backup", tags=["Backup"])

_backup = BackupService()
_restore = RestoreService()


@router.post("/create", response_model=dict, status_code=status.HTTP_201_CREATED)
def create_backup(payload: BackupCreateRequest) -> dict:
    """Create a new ZIP backup of selected paths."""
    try:
        result = _backup.create_backup(
            paths=payload.paths,
            label=payload.label,
            device_id=payload.device_id,
        )
        return result
    except Exception as exc:
        logger.exception("Backup creation failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@router.get("/list", response_model=list)
def list_backups() -> list:
    """List all local backups with metadata."""
    return _backup.list_backups()


@router.post("/restore", response_model=dict)
def restore_backup(payload: BackupRestoreRequest) -> dict:
    """Restore a specific backup or the latest if backup_id is omitted."""
    try:
        if payload.backup_id:
            return _restore.restore_backup(
                payload.backup_id,
                target_dir=payload.target_dir,
            )
        return _restore.restore_latest(target_dir=payload.target_dir)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Restore failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc
