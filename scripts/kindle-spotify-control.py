#!/usr/bin/env python3
"""Control Kindle Spotify through an SSH tunnel on 127.0.0.1:24880."""
import argparse
from http.client import HTTPConnection
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["health", "status", "now", "log", "sink-log", "supervisor-log", "mixer-log", "metrics", "audio-status", "audio-focus", "audio-volume", "reconnect-speaker", "tone", "native-tone", "sink-mode", "play", "pause", "next", "previous", "restart", "shutdown", "volume", "playlist"])
    parser.add_argument("value", nargs="?")
    parser.add_argument("--tail", type=int, default=60)
    args = parser.parse_args()
    host = "127.0.0.1"
    path = "/" + args.command
    if args.command in {"sink-mode", "native-tone"}:
        allowed = {"clocked", "unclocked", "kinamp", "kinamp-clocked"} if args.command == "sink-mode" else {"clocked", "unclocked"}
        if args.value not in allowed:
            parser.error(args.command + " requires clocked or unclocked")
        path += "/" + args.value
    if args.command in {"volume", "audio-volume"}:
        if args.value is None or not args.value.isdecimal() or not 0 <= int(args.value) <= 100:
            parser.error("volume requires a number from 0 to 100")
        path += "/" + str(int(args.value))
    if args.command == "playlist":
        if args.value is None or len(args.value) != 22 or not args.value.isascii() or not args.value.isalnum():
            parser.error("playlist requires its 22-character Spotify ID")
        path += "/" + args.value
    token = (ROOT / ".spotify/kindle-direct-token").read_text().strip()
    method = "GET" if args.command in {"health", "status", "now", "log", "sink-log", "supervisor-log", "mixer-log", "metrics", "audio-status"} else "POST"
    # The SSH tunnel terminates on loopback. Never use proxies or follow redirects.
    connection = HTTPConnection(host, 24880, timeout=10)
    try:
        connection.request(method, path, headers={"X-Dashboard-Toggle-Token": token})
        response = connection.getresponse()
        body = response.read(65536).decode(errors="replace").replace(token, "[PRIVATE TOKEN]")
    finally:
        connection.close()
    key_file = ROOT / ".spotify/soloist.key"
    if key_file.exists():
        key = key_file.read_text().strip()
        if key:
            body = body.replace(key, "[PRIVATE KEY]")
    if args.command in {"log", "sink-log", "supervisor-log", "mixer-log"}:
        body = "\n".join(body.splitlines()[-max(1, args.tail):])
    print("Kindle:", host)
    print(body.strip())
    return 0 if 200 <= response.status < 300 else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
