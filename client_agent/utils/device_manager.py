import os
import platform
import socket
import threading
import time
import uuid
from pathlib import Path

import psutil
import requests
from dotenv import load_dotenv

load_dotenv()

MARIA_API_URL = os.getenv("MARIA_API_URL", "http://127.0.0.1:8000")
MARIA_API_TOKEN = os.getenv("MARIA_API_TOKEN", "")
BACKEND_EMAIL = os.getenv("BACKEND_EMAIL", "")
BACKEND_PASSWORD = os.getenv("BACKEND_PASSWORD", "")
DEVICE_NAME = os.getenv("DEVICE_NAME", socket.gethostname())
AGENT_VERSION = "1.0.0"

_cached_token: str | None = None
_token_obtained_at: float = 0

_BASE_DIR = Path(__file__).resolve().parent.parent
_DEVICE_ID_FILE = _BASE_DIR / "logs" / "device_id.txt"

_device_id: str | None = None
_device_lock = threading.Lock()


# ── helpers ──────────────────────────────────────────────────────────────────

def _get_token() -> str:
    global _cached_token, _token_obtained_at
    now = time.time()
    if _cached_token and (now - _token_obtained_at) < 3000:
        return _cached_token
    if BACKEND_EMAIL and BACKEND_PASSWORD:
        try:
            resp = requests.post(
                f"{MARIA_API_URL}/api/auth/login",
                json={"email": BACKEND_EMAIL, "password": BACKEND_PASSWORD},
                timeout=5,
            )
            if resp.status_code == 200:
                token = resp.json().get("access_token", "")
                _cached_token = token
                _token_obtained_at = now
                return token
        except Exception as e:
            print(f"[device_manager] Login failed: {e}")
    return MARIA_API_TOKEN or ""


def _build_headers() -> dict:
    headers = {"Content-Type": "application/json"}
    token = _get_token()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _get_local_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def _get_mac_address() -> str | None:
    try:
        mac_int = uuid.getnode()
        mac_hex = f"{mac_int:012x}"
        return ":".join(mac_hex[i : i + 2] for i in range(0, 12, 2))
    except Exception:
        return None


def _load_cached_id() -> str | None:
    if _DEVICE_ID_FILE.exists():
        try:
            val = _DEVICE_ID_FILE.read_text(encoding="utf-8").strip()
            return val if val else None
        except OSError:
            return None
    return None


def _save_cached_id(device_id: str) -> None:
    try:
        _DEVICE_ID_FILE.parent.mkdir(parents=True, exist_ok=True)
        _DEVICE_ID_FILE.write_text(str(device_id), encoding="utf-8")
    except OSError as e:
        print(f"[device_manager] Could not save device_id: {e}")


# ── public API ────────────────────────────────────────────────────────────────

def get_device_id() -> str | None:
    """Return cached device_id without making any network requests."""
    global _device_id
    if _device_id is not None:
        return _device_id
    _device_id = _load_cached_id()
    return _device_id


def register_or_get_device() -> str | None:
    """
    Return this machine's Defendra device ID (Firestore document id string).

    Order of resolution:
      1. In-memory cache (fastest)
      2. logs/device_id.txt  (persisted across restarts)
      3. POST /api/devices   (first-time registration; requires admin JWT)
    """
    global _device_id

    with _device_lock:
        if _device_id is not None:
            return _device_id

        cached = _load_cached_id()
        if cached is not None:
            _device_id = cached
            print(f"[device_manager] Using cached device_id={_device_id}")
            return _device_id

        payload = {
            "hostname": DEVICE_NAME,
            "ip_address": _get_local_ip(),
            "mac_address": _get_mac_address(),
            "os_name": f"{platform.system()} {platform.release()}",
            "agent_version": AGENT_VERSION,
        }

        try:
            resp = requests.post(
                f"{MARIA_API_URL}/api/devices",
                json=payload,
                headers=_build_headers(),
                timeout=10,
            )
            if resp.status_code in (200, 201):
                body = resp.json()
                raw_id = body.get("id")
                if raw_id is None:
                    print("[device_manager] Registration response missing id")
                    return None
                _device_id = str(raw_id)
                _save_cached_id(_device_id)
                print(f"[device_manager] Registered as device_id={_device_id}")
                return _device_id
            print(
                f"[device_manager] Registration failed HTTP {resp.status_code}: "
                f"{resp.text[:200]}"
            )
        except requests.RequestException as e:
            print(f"[device_manager] Registration failed (backend unreachable): {e}")

    return None


def send_heartbeat() -> bool:
    """
    POST /api/devices/{id}/heartbeat with current CPU & RAM usage.

    Returns True on success, False on any failure.
    """
    device_id = get_device_id()
    if device_id is None:
        device_id = register_or_get_device()
    if device_id is None:
        return False

    try:
        cpu = psutil.cpu_percent(interval=1)
        ram = psutil.virtual_memory().percent
    except Exception:
        cpu, ram = 0.0, 0.0

    payload = {"status": "online", "cpu_usage": cpu, "ram_usage": ram}

    try:
        resp = requests.post(
            f"{MARIA_API_URL}/api/devices/{device_id}/heartbeat",
            json=payload,
            headers=_build_headers(),
            timeout=10,
        )
        if resp.status_code in (200, 201):
            return True
        print(f"[device_manager] Heartbeat HTTP {resp.status_code}")
        return False
    except requests.RequestException as e:
        print(f"[device_manager] Heartbeat failed: {e}")
        return False


def run_heartbeat_loop(interval: int = 30) -> None:
    """
    Blocking loop — call from a daemon thread in main.py.

    Sends a heartbeat every `interval` seconds so the backend keeps the
    device marked as 'online'.
    """
    print(f"[device_manager] Heartbeat loop started (interval={interval}s).")
    while True:
        send_heartbeat()
        time.sleep(interval)
