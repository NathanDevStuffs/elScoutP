"""
El ScoutP laptop receiver.

Run this on the laptop, then use "Send to laptop" on the app's Dashboard to
copy the CSV exports (and a backup) onto this laptop over Wi-Fi.

    python receive.py               (default port 8765)
    python receive.py --port 9000

The phone and laptop must be on the same network. Venue Wi-Fi often blocks
devices from talking to each other; if so, turn on the phone's hotspot and
join the laptop to it.

Files are saved in received/<date>/ next to this script. Only .csv, .tsv and
.json files are accepted, and only from a phone that knows the PIN printed below.
Uses the Python standard library only.
"""

import argparse
import hmac
import json
import os
import re
import secrets
import socket
import sys
import time
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP_ID = "elscoutp-receiver"
MAX_BYTES = 20 * 1024 * 1024
ALLOWED_EXT = {".csv", ".tsv", ".json"}
SAFE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$")
OUT_DIR = Path(__file__).resolve().parent / "received"

# Lock out PIN guessing: after this many wrong PINs, refuse for a minute.
MAX_BAD_PINS = 8
LOCK_SECONDS = 60


class State:
    pin = ""
    bad_pins = 0
    locked_until = 0.0


def lan_addresses():
    """IPv4 addresses other devices on the network can reach this laptop at."""
    found = []
    try:
        # No packets are sent: connecting a UDP socket just picks the outgoing interface.
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            found.append(s.getsockname()[0])
    except OSError:
        pass
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip not in found:
                found.append(ip)
    except OSError:
        pass
    return [ip for ip in found if not ip.startswith(("127.", "169.254."))] or ["127.0.0.1"]


class Handler(BaseHTTPRequestHandler):
    server_version = "ElScoutPReceiver/1"

    # Quieter log: we print our own lines for uploads.
    def log_message(self, fmt, *args):
        pass

    def _send(self, code, body):
        data = b"" if code == 204 else json.dumps(body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        # Lets the app's web preview talk to the receiver too.
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-ElScoutP-Pin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(data)

    def _pin_ok(self):
        now = time.time()
        if now < State.locked_until:
            return "locked"
        given = self.headers.get("X-ElScoutP-Pin", "")
        if hmac.compare_digest(given.encode(), State.pin.encode()):
            State.bad_pins = 0
            return "ok"
        State.bad_pins += 1
        if State.bad_pins >= MAX_BAD_PINS:
            State.bad_pins = 0
            State.locked_until = now + LOCK_SECONDS
            print(f"  ! Too many wrong PINs from {self.client_address[0]}, refusing for {LOCK_SECONDS}s")
        return "bad"

    def do_OPTIONS(self):
        self._send(204, {})

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/elscoutp", "/elscoutp/"):
            # Discovery: no PIN needed, says nothing private.
            return self._send(200, {"app": APP_ID, "v": 1, "name": socket.gethostname()})
        if path == "/elscoutp/check":
            pin = self._pin_ok()
            if pin != "ok":
                return self._send(429 if pin == "locked" else 403, {"error": pin})
            return self._send(200, {"app": APP_ID, "ok": True, "name": socket.gethostname()})
        if path == "/":
            body = f"El ScoutP receiver is running. Files are saved in {OUT_DIR}\n".encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self._send(404, {"error": "not found"})

    def do_POST(self):
        if self.path.split("?")[0] != "/elscoutp/files":
            return self._send(404, {"error": "not found"})
        pin = self._pin_ok()
        if pin != "ok":
            return self._send(429 if pin == "locked" else 403, {"error": pin})

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BYTES:
            return self._send(413, {"error": "too big"})
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            files = payload["files"]
            assert isinstance(files, list) and 0 < len(files) <= 20
        except Exception:
            return self._send(400, {"error": "bad request"})

        device = str(payload.get("device") or "phone")[:60]
        folder = OUT_DIR / datetime.now().strftime("%Y-%m-%d")
        saved = []
        for f in files:
            name = str(f.get("name", "")) if isinstance(f, dict) else ""
            text = f.get("text") if isinstance(f, dict) else None
            if not SAFE_NAME.match(name) or Path(name).suffix.lower() not in ALLOWED_EXT or not isinstance(text, str):
                return self._send(400, {"error": f"refused file name {name[:40]!r}"})
            folder.mkdir(parents=True, exist_ok=True)
            # Excel on Windows needs the BOM to read UTF-8 CSVs (names with accents etc.).
            enc = "utf-8-sig" if name.lower().endswith((".csv", ".tsv")) and not text.startswith("﻿") else "utf-8"
            (folder / name).write_text(text, encoding=enc, newline="")
            saved.append(name)

        stamp = datetime.now().strftime("%H:%M:%S")
        print(f"  {stamp}  received {len(saved)} file(s) from {device} ({self.client_address[0]}):")
        for name in saved:
            print(f"            {name}")
        return self._send(200, {"ok": True, "saved": saved, "folder": str(folder)})


def main():
    ap = argparse.ArgumentParser(description="Receive El ScoutP exports over Wi-Fi.")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--pin", help="use this PIN instead of a random one (4-8 digits)")
    args = ap.parse_args()

    if args.pin and not re.fullmatch(r"\d{4,8}", args.pin):
        sys.exit("--pin must be 4 to 8 digits")
    State.pin = args.pin or f"{secrets.randbelow(10000):04d}"

    try:
        server = ThreadingHTTPServer(("0.0.0.0", args.port), Handler)
    except OSError as e:
        sys.exit(f"Couldn't start on port {args.port}: {e}\nIs the receiver already running? Try --port 8766.")

    addrs = lan_addresses()
    port_suffix = "" if args.port == 8765 else f":{args.port}"
    print()
    print("  El ScoutP receiver")
    print("  ------------------")
    print(f"  Laptop address : {addrs[0]}{port_suffix}")
    if len(addrs) > 1:
        print(f"  Other adapters : {', '.join(a + port_suffix for a in addrs[1:])}")
    print(f"  PIN            : {State.pin}")
    print(f"  Saving to      : {OUT_DIR}")
    print()
    print("  On the phone: Dashboard > Send to laptop > Find laptop (or type the address),")
    print("  enter the PIN, then tap Send.")
    print("  If Windows asks, allow Python on Private networks. Press Ctrl+C to stop.")
    print()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    # Old Windows consoles can't print every character; never crash over it.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    os.chdir(Path(__file__).resolve().parent)
    main()
