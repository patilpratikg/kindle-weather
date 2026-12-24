#!/bin/sh
# Weather dashboard for a jailbroken Kindle.
#   Installed at /mnt/us/weatherdash and started by the scriptlets in /mnt/us/documents.
#   dash.sh test  -> pause the reader UI, show the image for $TEST_SECONDS, then bring the UI back
#   dash.sh loop  -> stop the reader UI, refresh every $INTERVAL seconds, deep-sleep in between
# To get back to the normal Kindle from loop mode: hold the power button ~40 seconds to restart.

# start.sh runs this from a copy in /tmp and passes the real folder in WEATHERDASH_DIR.
DIR="${WEATHERDASH_DIR:-$(cd "$(dirname "$0")" && pwd)}"
. "$DIR/config.sh"

LOG="$DIR/dash.log"            # on the Kindle drive, readable over USB
TMP="${WEATHERDASH_TMP:-/tmp}"  # always writable, even while plugged into a computer
TMPLOG="$TMP/weatherdash.log"
IMG="$TMP/weatherdash.png"
SAMPLE="$DIR/sample.png"
THEME_FILE="$TMP/weatherdash.theme"
WARNINGS="$TMP/weatherdash-warnings"
POWER_STATE="${POWER_STATE:-/sys/power/state}"
TEST_SECONDS="${TEST_SECONDS:-45}"

# Each line is written with a short open/close (never a file held open on /mnt/us). While the
# drive is shared over USB, /mnt/us is unavailable: lines go to /tmp and are copied back later.
log() {
  line="$(date '+%Y-%m-%d %H:%M:%S') $*"
  echo "$line" >> "$TMPLOG"
  if [ -s "$TMPLOG.pending" ] && { cat "$TMPLOG.pending" >> "$LOG"; } 2>/dev/null; then
    : > "$TMPLOG.pending"
  fi
  { echo "$line" >> "$LOG"; } 2>/dev/null || echo "$line" >> "$TMPLOG.pending"
}

# Run a command, logging its exit code and any error output.
run() {
  out="$("$@" 2>&1)"
  rc=$?
  log "  \$ $* -> rc=$rc${out:+ | $(echo "$out" | tr '\n' ' ' | cut -c1-200)}"
  return $rc
}

diagnostics() {
  log "diagnostics: firmware=$(cat /etc/prettyversion.txt 2>/dev/null | head -n1)"
  for c in eips fbink curl rtcwake setsid gasgauge-info lipc-get-prop lipc-set-prop stop start; do
    log "  $c: $(command -v "$c" 2>/dev/null || echo missing)"
  done
  log "  rtc devices: $(ls /dev/rtc* 2>/dev/null | tr '\n' ' ')"
}

ui_stop() {
  run stop lab126_gui || run /etc/init.d/framework stop
  sleep 3
}

ui_start() {
  run start lab126_gui || run /etc/init.d/framework start
}

wifi_wait() {
  i=0
  while [ $i -lt "$1" ]; do
    [ "$(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)" = "CONNECTED" ] && return 0
    sleep 1
    i=$((i + 1))
  done
  return 1
}

# Turn Wi-Fi on and wait for a connection. Right after waking, the radio sometimes needs longer:
# wait up to 60 s, and if it still isn't connected, switch it off and on and wait another 60 s.
wifi_up() {
  lipc-set-prop com.lab126.cmd wirelessEnable 1 2>/dev/null
  wifi_wait 60 && return 0
  log "wifi slow (state: $(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)); switching it off and on"
  lipc-set-prop com.lab126.cmd wirelessEnable 0 2>/dev/null
  sleep 3
  lipc-set-prop com.lab126.cmd wirelessEnable 1 2>/dev/null
  wifi_wait 60 && { log "wifi connected on second try"; return 0; }
  log "wifi did not connect (state: $(lipc-get-prop com.lab126.wifid cmState 2>/dev/null))"
  return 1
}

wifi_down() {
  lipc-set-prop com.lab126.cmd wirelessEnable 0 2>/dev/null
}

SITE="${IMAGE_URL%/*}"
# GitHub Pages caches files for up to 10 minutes; a changing "?t=" asks for the newest copy.
fresh() { echo "$1?t=$(date +%s)"; }

download() {
  # Try with certificate checks first; old firmware may have outdated CA certificates.
  # (Only public files here, no token: falling back to an unchecked connection is acceptable.)
  curl -fsS -m 40 -o "$IMG.new" "$(fresh "$IMAGE_URL")" 2>>"$TMPLOG" \
    || curl -fsSk -m 40 -o "$IMG.new" "$(fresh "$IMAGE_URL")" 2>>"$TMPLOG" \
    || { log "download failed"; return 1; }
  mv "$IMG.new" "$IMG"
  # theme.txt sits next to the image: "dark" for a black header/page, otherwise "light".
  t="$(curl -fsS -m 15 "$(fresh "$SITE/theme.txt")" 2>/dev/null || curl -fsSk -m 15 "$(fresh "$SITE/theme.txt")" 2>/dev/null)"
  case "$t" in dark*) echo dark > "$THEME_FILE" ;; *) echo light > "$THEME_FILE" ;; esac
}

# Why this refresh is failing: the name of a picture in warnings/. Only the first failure counts.
REASON=
fail() { [ -n "$REASON" ] || REASON="$1"; }

# ---------------------------------------------------------------- asking GitHub to draw
# token.txt (never in the repo) lets the Kindle start the drawing itself. A copy is kept in RAM
# so it still works while the Kindle drive is shared over USB.
TOKEN_TMP="$TMP/weatherdash.token"
DISPATCH="https://api.github.com/repos/${GITHUB_REPO:-patilpratikg/kindle-weather}/actions/workflows/${GITHUB_WORKFLOW:-render.yml}/dispatches"

have_token() {
  if [ -s "$DIR/token.txt" ]; then
    tr -d ' \r\n\t' < "$DIR/token.txt" > "$TOKEN_TMP" 2>/dev/null && chmod 600 "$TOKEN_TMP"
  fi
  [ -s "$TOKEN_TMP" ]
}

# Ask GitHub to draw the picture for slot "YYYY-MM-DDTHH:MM". The request carries the token,
# so it always uses a checked (secure) connection, with no fallback.
request_draw() {
  have_token || { log "no token.txt: can't ask GitHub to draw"; fail key-expired; return 1; }
  code="$(curl -sS -m 25 -o /dev/null -w '%{http_code}' -X POST \
    -H "Authorization: Bearer $(cat "$TOKEN_TMP")" -H 'Accept: application/vnd.github+json' \
    -d "{\"ref\":\"main\",\"inputs\":{\"slot\":\"$1\"}}" "$DISPATCH" 2>>"$TMPLOG")"
  case "$code" in
    204) log "asked GitHub to draw $1"; return 0 ;;
    401) log "GitHub REJECTED the token (401): it expired or was deleted - make a new one"; fail key-expired ;;
    403|404) log "GitHub refused the token ($code): it needs \"Actions: read and write\" on $GITHUB_REPO"; fail key-expired ;;
    *) log "asking GitHub to draw $1 failed (HTTP ${code:-none})"; fail github-down ;;
  esac
  return 1
}

# Download the picture for slot "YYYY-MM-DDTHH:MM", checking up to $2 times whether GitHub has
# finished it. page.txt says which slot the published picture is for ("main for 2026-12-12 13:00").
fetch_slot() {
  want="${1%T*} ${1#*T}"
  polls=0
  while :; do
    # (Public file, no token: same fallback to an unchecked connection as in download.)
    p="$(curl -fsS -m 15 "$(fresh "$SITE/page.txt")" 2>>"$TMPLOG" \
      || curl -fsSk -m 15 "$(fresh "$SITE/page.txt")" 2>>"$TMPLOG")"
    case "$p" in *"for $want"*) break ;; esac
    polls=$((polls + 1))
    if [ "$polls" -ge "$2" ]; then
      log "picture for $want not ready (server has: ${p:-nothing})"
      [ -n "$p" ] && fail not-ready || fail download-failed
      return 1
    fi
    sleep 20
  done
  download || { fail download-failed; return 1; }
}

# Get the picture for slot $1. If something fails (no Wi-Fi, GitHub, download), try again a few
# minutes later, up to 3 times and for about 15 minutes, so the next request still goes out on
# time. Returns 1 with REASON set if the picture never came.
refresh_slot() {
  began="$(date +%s)"
  tries=0
  while :; do
    if wifi_up; then
      # The request made before the slot may have failed: without it nobody is drawing.
      [ -n "$ASKED" ] || { request_draw "$1" && ASKED=1; }
      # Not asked: look just once, in case a push to the repo drew it.
      if fetch_slot "$1" "$([ -n "$ASKED" ] && echo "${FETCH_TRIES:-7}" || echo 1)"; then
        log "updated: $1"
        REASON=
        return 0
      fi
    else
      fail no-wifi
    fi
    tries=$((tries + 1))
    [ "$tries" -ge 3 ] || [ $(( $(date +%s) - began + 180 )) -gt "${RETRY_LIMIT:-660}" ] && break
    log "refresh failed; trying again in 3 min"
    wifi_down
    deep_sleep 180
  done
  log "MISSED $1: $REASON"
  return 1
}

# Draw the warning for REASON over the page title, on the picture already on screen.
draw_warning() {
  [ -n "$REASON" ] || return 0
  run eips -g "$WARNINGS/$REASON.png" -x "$WARNING_X" -y "$WARNING_Y" \
    || run eips 1 1 "OLD: $REASON"
}

battery() {
  # powerd is the standard source; gasgauge-info and sysfs are fallbacks on some models.
  b="$(lipc-get-prop com.lab126.powerd battLevel 2>/dev/null)"
  [ -z "$b" ] && b="$(gasgauge-info -c 2>/dev/null)"
  [ -z "$b" ] && b="$(cat /sys/class/power_supply/*/capacity 2>/dev/null | head -n1)"
  b="$(echo "$b" | tr -cd '0-9')"
  [ -n "$b" ] && [ "$b" -gt 100 ] && b=100
  echo "$b"
}

draw_battery() {
  level="$(battery)"
  log "battery reading: '${level:-none}'"
  [ -n "$level" ] || return 1
  sleep 1 # let the full-screen image refresh finish first
  # Pre-rendered badge ("87%" + bar) from battery/<level>.png; plain text if that fails.
  # (eips' built-in font has no "%" character.)
  badges="$DIR/battery"
  [ "$(cat "$THEME_FILE" 2>/dev/null)" = dark ] && [ -d "$DIR/battery-dark" ] && badges="$DIR/battery-dark"
  badge="$badges/$level.png"
  if [ -f "$badge" ] && run eips -g "$badge" -x "$BATTERY_X" -y "$BATTERY_Y"; then
    return 0
  fi
  run eips "$BATTERY_COL" "$BATTERY_ROW" "BAT $level"
}

show() {
  [ -f "$IMG" ] || { log "no image to show"; return 1; }
  run eips -c
  # Fall back to FBInk (installed by the jailbreak in /mnt/us/libkh/bin) if eips can't draw the PNG.
  run eips -f -g "$IMG" || run /mnt/us/libkh/bin/fbink -c -f -g file="$IMG"
  draw_battery
}

refresh() {
  case "$IMAGE_URL" in
    *YOUR-GITHUB-USERNAME*)
      # Not configured yet: show the bundled sample so the display path can be tested offline.
      log "IMAGE_URL not set, showing sample"
      cp "$SAMPLE" "$IMG"
      ;;
    *)
      if wifi_up && download; then
        log "updated"
      fi
      ;;
  esac
  show
}

# Minutes since midnight for "HH:MM" (strips leading zeros so "08" isn't read as octal).
hm_to_min() { h="${1%%:*}"; m="${1##*:}"; echo $(( ${h#0} * 60 + ${m#0} )); }

# Seconds to sleep so the Kindle wakes exactly on the next clock boundary (:00 or :30 with
# INTERVAL=1800). If that boundary falls in the night pause, sleep straight through to WAKE_AT.
next_sleep() {
  set -- $(date '+%H %M %S')
  now_s=$(( ${1#0} * 3600 + ${2#0} * 60 + ${3#0} ))
  night=$(( $(hm_to_min "${NIGHT_START:-22:00}") * 60 ))
  wake=$(( $(hm_to_min "${WAKE_AT:-06:00}") * 60 ))
  next=$(( (now_s / INTERVAL + 1) * INTERVAL ))
  t=$(( next % 86400 ))
  if [ "$t" -ge "$night" ] || [ "$t" -lt "$wake" ]; then
    next=$wake
    [ "$next" -le "$now_s" ] && next=$(( next + 86400 ))
  fi
  echo $(( next - now_s ))
}

# The slot "YYYY-MM-DDTHH:MM" that is $1 seconds from now (always today: requests are made
# a few minutes before a slot, and slots run 06:00-21:30).
slot_after() {
  set -- "$1" $(date '+%H %M %S')
  t=$(( (${2#0} * 3600 + ${3#0} * 60 + ${4#0} + $1) / 60 % 1440 ))
  printf '%sT%02d:%02d\n' "$(date +%Y-%m-%d)" $((t / 60)) $((t % 60))
}

deep_sleep() {
  secs="$1"
  start="$(date +%s)"
  if command -v rtcwake >/dev/null 2>&1 && [ -e "$RTC_DEV" ]; then
    rtcwake -d "$RTC_DEV" -m no -s "$secs" >/dev/null 2>&1
    { echo mem > "$POWER_STATE"; } 2>/dev/null
  fi
  # If suspend is unavailable or woke early, wait out the remainder normally.
  left=$((secs - ($(date +%s) - start)))
  [ "$left" -gt 5 ] && sleep "$left"
}

case "$1" in
  test)
    log "=== test start"
    diagnostics
    ui_stop
    refresh
    sleep "$TEST_SECONDS"
    ui_start
    log "=== test end"
    ;;
  loop)
    log "=== loop start"
    diagnostics
    ui_stop
    lipc-set-prop com.lab126.powerd preventScreenSaver 1 2>/dev/null
    LEAD="${REQUEST_LEAD:-300}"
    # Keep the token and the warning pictures in RAM: the Kindle drive is unavailable while
    # plugged into a PC.
    have_token
    mkdir -p "$WARNINGS" && cp "$DIR"/warnings/*.png "$WARNINGS/" 2>/dev/null
    # Show the latest published picture straight away, so the screen isn't blank until the
    # first scheduled refresh.
    wifi_up && download && log "start: showing the latest picture"
    show
    wifi_down
    while true; do
      secs="$(next_sleep)"
      [ "$secs" -gt "$INTERVAL" ] && log "night pause: sleeping until $(slot_after "$((secs - LEAD))" | cut -c12-)"

      # 1. Wake a few minutes early and ask GitHub to draw the picture for the coming slot.
      [ "$secs" -gt $((LEAD + 30)) ] && deep_sleep $((secs - LEAD))
      secs="$(next_sleep)"
      slot="$(slot_after "$secs")"
      slot_at=$(( $(date +%s) + secs ))
      REASON=
      ASKED=
      if wifi_up; then request_draw "$slot" && ASKED=1; else fail no-wifi; fi
      wifi_down
      # 2. Sleep until the slot, then fetch that exact picture (waiting for it if needed).
      # Slow Wi-Fi may have carried us past it already: then fetch at once.
      left=$(( slot_at - $(date +%s) )); [ "$left" -gt 0 ] && deep_sleep "$left"
      left=$(( slot_at - $(date +%s) )); [ "$left" -gt 0 ] && sleep "$left"   # woke a moment early
      refresh_slot "$slot"
      show
      draw_warning
      wifi_down
    done
    ;;
  *)
    echo "usage: $0 test|loop"
    exit 1
    ;;
esac
