"""
Backup system: ZIP compression, local storage, optional S3, scheduled jobs.
"""

import zipfile
from pathlib import Path
from typing import Any

from app.integrations.s3_client import S3BackupClient
from app.utils.config import get_settings
from app.utils.helper import (
    archive_path,
    generate_backup_id,
    prune_old_backups,
    resolve_safe_paths,
    utc_now_iso,
    write_metadata,
)
from app.utils.logger import get_logger

logger = get_logger("backup_service")


class BackupService:
    """Create and list compressed backups."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self.s3 = S3BackupClient()
        self.settings.backup_root_path.mkdir(parents=True, exist_ok=True)

    def create_backup(
        self,
        paths: list[str] | None = None,
        label: str | None = None,
        device_id: str | None = None,
    ) -> dict[str, Any]:
        """
        Backup selected files/folders into a ZIP under backups/.
        Optionally uploads to S3 and records rclone placeholder status.
        """
        backup_id = generate_backup_id()
        targets = resolve_safe_paths(paths or self.settings.default_backup_paths)

        if not targets:
            # Create minimal manifest backup so workflow still succeeds in dev
            manifest_dir = self.settings.backup_root_path / "_manifest"
            manifest_dir.mkdir(parents=True, exist_ok=True)
            manifest_file = manifest_dir / f"{backup_id}.txt"
            manifest_file.write_text(
                f"Defendra recovery manifest\nbackup_id={backup_id}\n",
                encoding="utf-8",
            )
            targets = [manifest_dir]

        zip_path = archive_path(backup_id)
        file_count = 0

        logger.info("Creating backup %s from %d path(s)", backup_id, len(targets))
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for target in targets:
                if target.is_file():
                    zf.write(target, arcname=target.name)
                    file_count += 1
                elif target.is_dir():
                    for item in target.rglob("*"):
                        if item.is_file():
                            arcname = str(item.relative_to(target.parent))
                            zf.write(item, arcname=arcname)
                            file_count += 1

        size_bytes = zip_path.stat().st_size
        s3_uri = self.s3.upload_backup(zip_path, backup_id)
        rclone_status = self._rclone_sync_placeholder(zip_path)

        meta = {
            "backup_id": backup_id,
            "label": label or "manual",
            "device_id": device_id,
            "created_at": utc_now_iso(),
            "paths": [str(p) for p in targets],
            "file_count": file_count,
            "size_bytes": size_bytes,
            "archive": str(zip_path.name),
            "s3_uri": s3_uri,
            "rclone_status": rclone_status,
        }
        write_metadata(backup_id, meta)
        removed = prune_old_backups(self.settings.backup_retention_days)
        if removed:
            logger.info("Pruned %d old backup(s)", removed)

        logger.info("Backup complete: %s (%d bytes)", backup_id, size_bytes)
        return meta

    def list_backups(self) -> list[dict[str, Any]]:
        """Return metadata for all local backups, newest first."""
        root = self.settings.backup_root_path
        backups: list[dict[str, Any]] = []
        for meta_file in sorted(root.glob("*.meta.json"), reverse=True):
            try:
                import json

                data = json.loads(meta_file.read_text(encoding="utf-8"))
                zip_file = archive_path(data.get("backup_id", ""))
                data["exists"] = zip_file.exists()
                backups.append(data)
            except (OSError, json.JSONDecodeError) as exc:
                logger.error("Invalid metadata %s: %s", meta_file, exc)
        return backups

    def _rclone_sync_placeholder(self, zip_path: Path) -> str:
        """
        Rclone sync placeholder — logs intent without executing destructive sync.
        Set RCLONE_ENABLED=true and RCLONE_REMOTE in .env for future wiring.
        """
        if not self.settings.rclone_enabled or not self.settings.rclone_remote:
            return "disabled"
        remote = self.settings.rclone_remote
        logger.info(
            "[RCLONE PLACEHOLDER] Would sync %s -> %s (not executed in simulation mode)",
            zip_path,
            remote,
        )
        return f"simulated:{remote}"

    def run_scheduled_backup(self) -> dict[str, Any]:
        """Invoked by scheduler thread."""
        logger.info("Running scheduled backup")
        return self.create_backup(label="scheduled")
