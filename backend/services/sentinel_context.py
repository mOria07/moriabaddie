"""Compact Firestore snapshot for Sentinel AI (Gemini) system context."""

from google.cloud.firestore import Client


def build_sentinel_context(db: Client) -> str:
    lines: list[str] = []

    try:
        dev_docs = list(db.collection("devices").limit(60).stream())
        online = sum(1 for s in dev_docs if (s.to_dict() or {}).get("status") == "online")
        lines.append(f"Devices (sample): {len(dev_docs)} documents, ~{online} marked online.")
        for s in dev_docs[:15]:
            d = s.to_dict() or {}
            lines.append(
                f"  • id={s.id} hostname={d.get('hostname', '?')} status={d.get('status')} "
                f"ip={d.get('ip_address')} agent={d.get('agent_version')}"
            )
    except Exception as exc:
        lines.append(f"(Devices unavailable: {exc})")

    try:
        a_docs = list(
            db.collection("alerts")
            .order_by("created_at", direction="DESCENDING")
            .limit(15)
            .stream()
        )
        lines.append("Recent alerts:")
        for s in a_docs:
            d = s.to_dict() or {}
            desc = str(d.get("description") or "")[:200]
            lines.append(f"  • [{d.get('severity')}] {d.get('title')} — {desc}")
    except Exception as exc:
        lines.append(f"(Alerts unavailable: {exc})")

    try:
        l_docs = list(
            db.collection("logs")
            .order_by("created_at", direction="DESCENDING")
            .limit(20)
            .stream()
        )
        lines.append("Recent logs:")
        for s in l_docs:
            d = s.to_dict() or {}
            msg = str(d.get("message") or "")[:200]
            lines.append(
                f"  • device={d.get('device_id')} [{d.get('severity')}] {d.get('category')}: {msg}"
            )
    except Exception as exc:
        lines.append(f"(Logs unavailable: {exc})")

    return "\n".join(lines) if lines else "(No Firestore context available.)"
