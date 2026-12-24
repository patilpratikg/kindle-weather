# A pretend Kindle: replaces the device's commands with functions, and runs dash.sh on a
# simulated clock, so hours of refreshes take a second or two.
# Needs: T (temp dir), START and STOP ("HH:MM", STOP may be past 24:00), SCENARIO (shell code).
mins() { h="${1%%:*}"; m="${1##*:}"; echo $(( ${h#0} * 60 + ${m#0} )); }
CLOCK=$(( $(mins "$START") * 60 ))
END=$(( $(mins "$STOP") * 60 ))
EVENTS="$T/events"

# These run thousands of times. They avoid $(...) and pipes: starting a process is slow on Windows.
event() { printf '%02d:%02d %s\n' $((CLOCK / 3600 % 24)) $((CLOCK / 60 % 60)) "$*" >> "$EVENTS"; }

date() {
  day=$((23 + CLOCK / 86400)) hh=$((CLOCK / 3600 % 24)) mm=$((CLOCK / 60 % 60)) ss=$((CLOCK % 60))
  case "$1" in
    +%s) echo "$CLOCK" ;;
    '+%H %M %S') printf '%02d %02d %02d\n' $hh $mm $ss ;;
    +%Y-%m-%d) echo "2026-12-$day" ;;
    *) printf '2026-12-%s %02d:%02d:%02d\n' $day $hh $mm $ss ;;
  esac
}
pass_time() { CLOCK=$((CLOCK + $1)); [ "$CLOCK" -ge "$END" ] && exit 0; return 0; }
sleep() { pass_time "$1"; }
rtcwake() { while [ "$1" != -s ]; do shift; done; pass_time "$2"; }

# What the outside world does. A scenario overrides any of these.
wifi_works() { true; }
dispatch_code() { echo 204; }
drawing_works() { true; }
site_cert_ok() { true; }     # the picture site's certificate can be verified
site_works() { true; }       # page.txt can be read
download_works() { true; }   # dashboard.png can be fetched

lipc_get_prop() {
  case "$2" in
    cmState) wifi_works && echo CONNECTED || echo NA ;;
    battLevel) echo 80 ;;
  esac
}
lipc_set_prop() { :; }
# Function names can't contain "-", aliases can.
alias lipc-get-prop=lipc_get_prop lipc-set-prop=lipc_set_prop
stop() { :; }
start() { :; }
eips() { event "eips $*"; }

curl() {
  o=; url=; body=; unchecked=
  while [ $# -gt 0 ]; do
    case "$1" in
      -o) o="$2"; shift ;;
      -d) body="$2"; shift ;;
      -m|-w|-X|-H) shift ;;
      -*k*) unchecked=1 ;;
      http*) url="$1" ;;
    esac
    shift
  done
  case "$url" in
    *github.io*) [ -n "$unchecked" ] || site_cert_ok || return 60 ;;
  esac
  case "$url" in
    *dispatches)
      [ -n "$unchecked" ] && event "TOKEN SENT UNCHECKED"
      code="$(dispatch_code)"
      slot="${body##*\"slot\":\"}"; slot="${slot%%\"*}"
      event "ask $slot $code"
      [ "$code" = 204 ] && drawing_works && echo "main for ${slot%T*} ${slot#*T}" > "$T/server"
      printf '%s' "$code" ;;
    *page.txt*) site_works && cat "$T/server" ;;
    *theme.txt*) echo dark ;;
    *dashboard.png*) download_works && cat "$T/server" > "$o" ;;
  esac
}

eval "$SCENARIO"

echo "main for 2026-12-23 12:30" > "$T/server"
WEATHERDASH_DIR="$T/dash"
WEATHERDASH_TMP="$T/tmp"
POWER_STATE=/dev/null   # never suspend the computer running the tests
set -- loop
. "$DASH"
