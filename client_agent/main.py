import os
import threading
from email_scanner import run_email_scanner
from usb_scanner import run_usb_scanner
from behavior_monitor import run_behavior_monitor
from system_scanner import run_system_scanner
from utils.device_manager import register_or_get_device, run_heartbeat_loop


def ensure_directories():
    os.makedirs("logs", exist_ok=True)
    os.makedirs("quarantine", exist_ok=True)

    if not os.path.exists("logs/threats.log"):
        open("logs/threats.log", "a").close()


if __name__ == "__main__":
    print("Starting Cyber Resilience Protection System - Detection Layer...")
    ensure_directories()

    # Register this device with the Defendra backend (idempotent — reads from
    # logs/device_id.txt on subsequent runs so no duplicate devices are created).
    device_id = register_or_get_device()
    if device_id:
        print(f"Connected to Defendra backend as device_id={device_id}")
    else:
        print("Warning: Could not register with backend. Alerts will still be sent without device linkage.")

    threads = [
        threading.Thread(target=run_email_scanner, daemon=True, name="email-scanner"),
        threading.Thread(target=run_usb_scanner, daemon=True, name="usb-scanner"),
        threading.Thread(target=run_behavior_monitor, daemon=True, name="behavior-monitor"),
        threading.Thread(target=run_heartbeat_loop, daemon=True, name="heartbeat"),
        # Runs a full system scan on startup, then every 6 hours
        threading.Thread(target=run_system_scanner, daemon=True, name="system-scanner"),
    ]

    for t in threads:
        t.start()

    try:
        # Keep the main thread alive so daemon threads continue running
        for t in threads:
            t.join()
    except KeyboardInterrupt:
        print("Shutting down Detection Layer...")