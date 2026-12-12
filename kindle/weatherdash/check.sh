#!/bin/sh
# One-off check before the Kindle starts asking GitHub to draw pictures:
#   1. Can curl reach api.github.com WITH certificate checks? (The request carries a token,
#      so it must never fall back to skipping them.)
#   2. If weatherdash/token.txt exists: can that token see and start this repo's workflow?
# Results go on screen, to check.txt and to dash.log. The token itself is never printed.

DIR="$(cd "$(dirname "$0")" && pwd)"
. "$DIR/config.sh"
OUT="$DIR/check.txt"
API="https://api.github.com/repos/${GITHUB_REPO:-patilpratikg/kindle-weather}/actions/workflows/${GITHUB_WORKFLOW:-render.yml}"
: > "$OUT"

say() {
  echo "$*" >> "$OUT"
  echo "$(date '+%Y-%m-%d %H:%M:%S') check: $*" >> "$DIR/dash.log"
  eips 1 "$ROW" "$(echo "$*" | cut -c1-36)" >/dev/null 2>&1
  ROW=$((ROW + 2))
}

eips -c >/dev/null 2>&1
ROW=2
say "GitHub check"

lipc-set-prop com.lab126.cmd wirelessEnable 1 2>/dev/null
i=0
while [ $i -lt 45 ] && [ "$(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)" != CONNECTED ]; do
  sleep 1; i=$((i + 1))
done
[ $i -lt 45 ] && say "wifi: ok" || say "wifi: NOT connected"

say "curl: $(curl --version 2>/dev/null | head -n1 | cut -d' ' -f1-2)"

# 1. Secure connection (no token involved)
code="$(curl -sS -m 20 -o /dev/null -w '%{http_code}' https://api.github.com/ 2>/tmp/check.err)"
rc=$?
if [ $rc -eq 0 ]; then
  say "secure https: ok ($code)"
else
  say "secure https: FAILED rc=$rc"
  say "  $(head -c 120 /tmp/check.err | tr '\n' ' ')"
fi

# 2. Token
if [ ! -s "$DIR/token.txt" ]; then
  say "token.txt: not found"
else
  TOKEN="$(tr -d ' \r\n\t' < "$DIR/token.txt")"
  say "token.txt: found (${#TOKEN} chars)"
  code="$(curl -sS -m 20 -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer $TOKEN" -H 'Accept: application/vnd.github+json' \
    "$API" 2>/dev/null)"
  case "$code" in
    200) say "token can see workflow: ok" ;;
    401) say "token: REJECTED (401) - wrong/expired" ;;
    403|404) say "token: no access ($code) - check repo/permission" ;;
    *) say "token test: unexpected ($code)" ;;
  esac
  # Starts one real drawing run (harmless): proves the token may start the workflow.
  code="$(curl -sS -m 20 -o /dev/null -w '%{http_code}' -X POST \
    -H "Authorization: Bearer $TOKEN" -H 'Accept: application/vnd.github+json' \
    -d '{"ref":"main"}' "$API/dispatches" 2>/dev/null)"
  case "$code" in
    204) say "token can start drawing: ok" ;;
    *) say "start drawing: FAILED ($code)" ;;
  esac
  TOKEN=
fi

lipc-set-prop com.lab126.cmd wirelessEnable 0 2>/dev/null
say "done - plug in to share results"
sleep 20
