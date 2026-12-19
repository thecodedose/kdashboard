#!/bin/sh
umask 077

CONFIG="${DASHBOARD_CONFIG:-/mnt/us/extensions/kindle-dashboard/config.sh}"
[ -f "$CONFIG" ] && . "$CONFIG"

# Pass credentials only to the native app on stdin. Keep child environments clean.
read_secret="${DASHBOARD_READ_TOKEN:-}"
device_secret="${DASHBOARD_TOGGLE_TOKEN:-}"
unset DASHBOARD_READ_TOKEN DASHBOARD_TOGGLE_TOKEN
case "${DASHBOARD_DATA_URL:-}${DASHBOARD_EVENTS_URL:-}${DASHBOARD_TOGGLE_URL:-}" in
  *'?'*) echo "Remove query parameters from dashboard URLs" >&2; exit 1 ;;
esac

# Reuse the verified direct-vacuum setup; explicit dashboard config wins.
if [ -z "${NARWAL_HOST:-}" ] && [ -f /mnt/us/extensions/narwal-probe/config.sh ]; then
  . /mnt/us/extensions/narwal-probe/config.sh
fi
export NARWAL_HOST
NARWAL_IDENTITY_FILE="${NARWAL_IDENTITY_FILE:-/mnt/us/extensions/narwal-probe/identity.txt}"
export NARWAL_IDENTITY_FILE
export DASHBOARD_MUSIC_URL
export DASHBOARD_ORDERS_URL

DASHBOARD_DATA_URL="${DASHBOARD_DATA_URL:-}"
DASHBOARD_EVENTS_URL="${DASHBOARD_EVENTS_URL:-}"
DASHBOARD_TOGGLE_URL="${DASHBOARD_TOGGLE_URL:-}"
LOG="${LOG:-/mnt/us/documents/kindle-dashboard-native.log}"
PIDFILE="${PIDFILE:-/mnt/us/documents/kindle-dashboard-native.pid}"
export SAVE_PGM
INTERVAL="${INTERVAL:-3600}"
DASHBOARD_KEEP_AWAKE="${DASHBOARD_KEEP_AWAKE:-1}"
DASHBOARD_SLEEP_WINDOW="${DASHBOARD_SLEEP_WINDOW:-off}"
DASHBOARD_TIMEZONE="${DASHBOARD_TIMEZONE:-}"
[ -n "$DASHBOARD_TIMEZONE" ] && export TZ="$DASHBOARD_TIMEZONE"
INVERT_IMAGES="${INVERT_IMAGES:-0}"
[ -n "$DASHBOARD_FORCE_INVERT_IMAGES" ] && INVERT_IMAGES="$DASHBOARD_FORCE_INVERT_IMAGES"
SCRIPT_DIR="$(dirname "$0")"
NATIVE_APP="${NATIVE_APP:-$SCRIPT_DIR/kindle-dashboard}"
RUN_APP="${RUN_APP:-/tmp/kindle-dashboard-native}"
SHOW_STATUS="${DASHBOARD_SHOW_STATUS:-0}"

say() {
  [ "$SHOW_STATUS" = "1" ] && eips 2 2 "$1" >/dev/null 2>&1 || true
}

log() {
  echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"
}

keep_awake() {
  lipc-set-prop com.lab126.powerd preventScreenSaver 1 >/dev/null 2>&1 || true
}

allow_sleep() {
  lipc-set-prop com.lab126.powerd preventScreenSaver 0 >/dev/null 2>&1 || true
}

enable_wifi() {
  lipc-set-prop com.lab126.cmd wirelessEnable 1 >/dev/null 2>&1 || true
}

stop_existing_processes() {
  if [ -s "$PIDFILE" ]; then
    pid="$(cat "$PIDFILE" 2>/dev/null)"
    [ -n "$pid" ] && kill "$pid" >/dev/null 2>&1 || true
    rm -f "$PIDFILE"
  fi
  pkill -f "$NATIVE_APP" >/dev/null 2>&1 || true
  pkill -f "$RUN_APP" >/dev/null 2>&1 || true
}

is_running() {
  if [ ! -s "$PIDFILE" ]; then
    return 1
  fi

  pid="$(cat "$PIDFILE" 2>/dev/null)"
  [ -n "$pid" ] && kill -0 "$pid" >/dev/null 2>&1
}

start_dashboard() {
  log "start action reached; native_app=$NATIVE_APP"
  stop_existing_processes

  if [ ! -x "$NATIVE_APP" ]; then
    log "missing native app: $NATIVE_APP"
    say "Native app missing"
    return 1
  fi
  if [ -z "$DASHBOARD_DATA_URL" ]; then
    log "missing DASHBOARD_DATA_URL; create /mnt/us/extensions/kindle-dashboard/config.sh"
    say "Dashboard config missing"
    return 1
  fi

  cp "$NATIVE_APP" "$RUN_APP" >> "$LOG" 2>&1
  chmod 755 "$RUN_APP" >> "$LOG" 2>&1
  if [ ! -x "$RUN_APP" ]; then
    log "native app copy not executable: $RUN_APP"
    say "Native copy failed"
    return 1
  fi

  if [ "$DASHBOARD_KEEP_AWAKE" = "1" ]; then
    keep_awake
  else
    allow_sleep
  fi
  enable_wifi
  log "starting native dashboard interval=$INTERVAL keep_awake=$DASHBOARD_KEEP_AWAKE sleep_window=$DASHBOARD_SLEEP_WINDOW timezone=${TZ:-kindle-local}"
  image_args=""
  [ "$INVERT_IMAGES" = "1" ] && image_args="--invert-images"
  # Start the optional direct Spotify player alongside the dashboard.
  if [ -f /mnt/us/extensions/kindle-spotify/start.sh ]; then
    /bin/sh /mnt/us/extensions/kindle-spotify/start.sh quiet </dev/null >/dev/null 2>&1 &
  fi
  nohup "$RUN_APP" \
    --url "$DASHBOARD_DATA_URL" \
    --events-url "$DASHBOARD_EVENTS_URL" \
    --toggle-url "$DASHBOARD_TOGGLE_URL" \
    --interval "$INTERVAL" \
    --sleep-window "$DASHBOARD_SLEEP_WINDOW" \
    $image_args >> "$LOG" 2>&1 <<CREDENTIALS &
$read_secret
$device_secret
CREDENTIALS
  echo "$!" > "$PIDFILE"
}

stop_dashboard() {
  log "stopping native dashboard"
  stop_existing_processes
  allow_sleep
  say "Dashboard stopped"
}

case "$1" in
  start)
    start_dashboard
    ;;
  once)
    keep_awake
    enable_wifi
    stop_existing_processes
    if [ ! -x "$NATIVE_APP" ]; then
      log "missing native app: $NATIVE_APP"
      say "Native app missing"
      allow_sleep
      exit 1
    fi
    if [ -z "$DASHBOARD_DATA_URL" ]; then
      log "missing DASHBOARD_DATA_URL; create /mnt/us/extensions/kindle-dashboard/config.sh"
      say "Dashboard config missing"
      allow_sleep
      exit 1
    fi
    cp "$NATIVE_APP" "$RUN_APP" >> "$LOG" 2>&1
    chmod 755 "$RUN_APP" >> "$LOG" 2>&1
    image_args=""
    [ "$INVERT_IMAGES" = "1" ] && image_args="--invert-images"
    "$RUN_APP" --url "$DASHBOARD_DATA_URL" --events-url "$DASHBOARD_EVENTS_URL" --toggle-url "$DASHBOARD_TOGGLE_URL" --sleep-window "$DASHBOARD_SLEEP_WINDOW" --once $image_args >> "$LOG" 2>&1 <<CREDENTIALS
$read_secret
$device_secret
CREDENTIALS
    status=$?
    allow_sleep
    exit "$status"
    ;;
  stop)
    stop_dashboard
    ;;
  *)
    say "Unknown dashboard action"
    log "unknown action: $1"
    exit 1
    ;;
esac
