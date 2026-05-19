"""
Recovery & Automation Module — standalone FastAPI application.

Runs on port 8001 by default and integrates with the existing Defendra backend
via HTTP (port 8000). Does NOT modify Defendra main.py or core routes.

Run from recovery_automation/:
  uvicorn app.main:app --reload --host 0.0.0.0 --port 8001
"""

import threading
import time
from contextlib import asynccontextmanager

import schedule
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import (
    automation_router,
    backup_router,
    notification_router,
    recovery_router,
)
from app.services.backup_service import BackupService
from app.utils.config import get_settings
from app.utils.logger import get_logger

logger = get_logger("main")
_scheduler_stop = threading.Event()


def _run_scheduler_loop() -> None:
    """Background thread for scheduled backups."""
    while not _scheduler_stop.is_set():
        schedule.run_pending()
        time.sleep(30)


def _configure_schedule() -> None:
    settings = get_settings()
    if not settings.backup_schedule_enabled:
        logger.info("Scheduled backups disabled")
        return

    backup_service = BackupService()
    # Simple daily schedule at 02:00 — extend with cron parser if needed
    schedule.every().day.at("02:00").do(backup_service.run_scheduled_backup)
    logger.info("Scheduled backup registered (daily at 02:00)")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: logging + optional scheduler. Shutdown: stop scheduler."""
    settings = get_settings()
    logger.info(
        "Recovery & Automation starting on %s:%s",
        settings.recovery_host,
        settings.recovery_port,
    )
    logger.info("Defendra API target: %s", settings.defendra_api_url)

    _configure_schedule()
    thread = None
    if get_settings().backup_schedule_enabled:
        thread = threading.Thread(target=_run_scheduler_loop, daemon=True)
        thread.start()
        logger.info("Backup scheduler thread started")

    yield

    _scheduler_stop.set()
    if thread and thread.is_alive():
        thread.join(timeout=2)
    logger.info("Recovery & Automation shutdown complete")


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title="Defendra Recovery & Automation",
        description=(
            "Backup, recovery, automated incident response, and safe isolation simulation. "
            "Integrates with existing Defendra APIs without modifying core backend files."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register all route modules
    application.include_router(backup_router)
    application.include_router(recovery_router)
    application.include_router(automation_router)
    application.include_router(notification_router)

    @application.get("/health", tags=["Health"])
    def health() -> dict:
        return {
            "status": "ok",
            "module": "recovery_automation",
            "defendra_api": settings.defendra_api_url,
        }

    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    s = get_settings()
    uvicorn.run(
        "app.main:app",
        host=s.recovery_host,
        port=s.recovery_port,
        reload=s.recovery_debug,
    )
