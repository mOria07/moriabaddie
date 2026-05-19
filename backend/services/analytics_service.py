from datetime import date, datetime, timedelta, timezone

from google.cloud.firestore import Client


def get_overview(db: Client) -> dict:
    today_start = datetime.combine(date.today(), datetime.min.time()).replace(tzinfo=timezone.utc)

    total_devices = len(list(db.collection("devices").stream()))
    
    try:
        active_devices = len(list(db.collection("devices").where("status", "==", "online").stream()))
    except Exception:
        active_devices = 0
    
    try:
        offline_devices = len(list(db.collection("devices").where("status", "==", "offline").stream()))
    except Exception:
        offline_devices = 0
    
    try:
        critical_alerts = len(
            list(
                db.collection("alerts")
                .where("status", "==", "open")
                .where("severity", "==", "critical")
                .stream()
            )
        )
    except Exception:
        critical_alerts = 0
    
    try:
        logs_today = len(list(db.collection("logs").where("created_at", ">=", today_start).stream()))
    except Exception:
        logs_today = 0
    
    try:
        pending_queue = len(list(db.collection("connectivity_queue").where("status", "==", "pending").stream()))
    except Exception:
        pending_queue = 0

    return {
        "total_devices": total_devices,
        "active_devices": active_devices,
        "offline_devices": offline_devices,
        "critical_alerts": critical_alerts,
        "logs_today": logs_today,
        "pending_queue": pending_queue,
    }


def get_trends(db: Client, days: int = 7) -> list[dict]:
    start = datetime.now(timezone.utc) - timedelta(days=days - 1)
    rows = []
    for offset in range(days):
        day_start = datetime.combine(
            (start + timedelta(days=offset)).date(), datetime.min.time()
        ).replace(tzinfo=timezone.utc)
        day_end = day_start + timedelta(days=1)

        try:
            logs_count = len(
                list(
                    db.collection("logs")
                    .where("created_at", ">=", day_start)
                    .where("created_at", "<", day_end)
                    .stream()
                )
            )
        except Exception:
            logs_count = 0

        try:
            alerts_count = len(
                list(
                    db.collection("alerts")
                    .where("created_at", ">=", day_start)
                    .where("created_at", "<", day_end)
                    .stream()
                )
            )
        except Exception:
            alerts_count = 0

        try:
            critical_count = len(
                list(
                    db.collection("alerts")
                    .where("created_at", ">=", day_start)
                    .where("created_at", "<", day_end)
                    .where("severity", "==", "critical")
                    .stream()
                )
            )
        except Exception:
            critical_count = 0

        rows.append(
            {
                "label": day_start.strftime("%b %d"),
                "logs": logs_count,
                "alerts": alerts_count,
                "critical": critical_count,
            }
        )
    return rows
