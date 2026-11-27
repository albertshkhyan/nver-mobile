#!/usr/bin/env bash
# Nvér E2E on the iOS simulator against the real API, with a video of every flow for QA.
#
#   yarn e2e:ios                     every flow in e2e/flows (order: e2e/suite.yaml), except the
#                                    ones that create gift requests
#   yarn e2e:ios:create              the gift request creation flows (11–14); sends real requests
#   yarn e2e:ios --tags smoke        only the flows tagged smoke
#   yarn e2e:ios --flow 05-home      one flow
#
# Each run goes to e2e/artifacts/<run>/ (git-ignored):
#   index.html     the report: each flow, passed or failed, its video and screenshots, failed API calls
#   metro.log      the app's own log with timestamps: [api], [screen], [crash] lines (see e2e/README.md)
#   device.log     the simulator's system log for Expo Go
#   report.xml     JUnit, for CI
#   maestro/<flow>/ the flow's video (startRecording/), screenshots (takeScreenshot/), the screen at a
#                  failure (screenshots/), its steps (commands.json) and the screen hierarchy
#
# Settings (environment, all optional): E2E_IOS_DEVICE (default "iPhone 17 Pro Fresh"),
# E2E_PORT (default 8090), E2E_API_URL (default the test server). The E2E customer comes from
# E2E_USER_EMAIL / E2E_USER_PASSWORD in .env.local (or EXPO_PUBLIC_REAL_USER_1_EMAIL / _PASSWORD).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DEVICE_NAME="${E2E_IOS_DEVICE:-iPhone 17 Pro Fresh}"
PORT="${E2E_PORT:-8090}"
export E2E_API_URL="${E2E_API_URL:-https://nver-api.theshiftr.com}"
MAESTRO="${MAESTRO:-$(command -v maestro || echo "$HOME/.maestro/bin/maestro")}"
RUN_ID="$(date +%Y%m%d-%H%M%S)"
RUN_DIR="$ROOT/e2e/artifacts/$RUN_ID"
FLOWS=("$ROOT/e2e/flows")
# The default run leaves out the flows that create gift requests on the test server.
MAESTRO_FILTER=(--exclude-tags creates-data)
CONFIG=(--config "$ROOT/e2e/suite.yaml")

while [[ $# -gt 0 ]]; do
  case "$1" in
    # One named flow runs as asked, also one tagged creates-data.
    --flow) FLOWS=("$ROOT/e2e/flows/${2%.yaml}.yaml"); CONFIG=(); MAESTRO_FILTER=(); shift 2 ;;
    --tags) MAESTRO_FILTER=(--include-tags "$2"); CONFIG=(); shift 2 ;;
    *) echo "Unknown option $1 (use --flow <name> or --tags <tag>)"; exit 2 ;;
  esac
done

say() { printf '\033[1m▸ %s\033[0m\n' "$*"; }
die() { printf '\033[31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

# A value from .env.local, without its quotes. Never printed.
from_env_local() { [[ -f .env.local ]] && sed -n "s/^$1=//p" .env.local | tail -1 | sed -e "s/^[\"']//" -e "s/[\"']\$//" || true; }

# --- Checks -----------------------------------------------------------------------------------
[[ -x "$MAESTRO" ]] || die "Maestro not found. Install it: curl -fsSL https://get.maestro.mobile.dev | bash"
command -v xcrun >/dev/null || die "Xcode command-line tools not found."

export E2E_EMAIL="${E2E_EMAIL:-$(from_env_local E2E_USER_EMAIL)}"
export E2E_PASSWORD="${E2E_PASSWORD:-$(from_env_local E2E_USER_PASSWORD)}"
[[ -n "$E2E_EMAIL" ]] || export E2E_EMAIL="$(from_env_local EXPO_PUBLIC_REAL_USER_1_EMAIL)"
[[ -n "$E2E_PASSWORD" ]] || export E2E_PASSWORD="$(from_env_local EXPO_PUBLIC_REAL_USER_1_PASSWORD)"
[[ -n "$E2E_EMAIL" && -n "$E2E_PASSWORD" ]] || die "No E2E customer: set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.local (e2e/README.md)."

# In development Expo builds the EXPO_PUBLIC_* values of .env.local (and .env.development.local)
# into the app even over the shell, so those files must not point the app elsewhere.
for f in .env.development.local .env.local; do
  [[ -f "$f" ]] || continue
  mock="$(sed -n 's/^EXPO_PUBLIC_API_MOCK=//p' "$f" | tail -1 | tr -d "\"' ")"
  url="$(sed -n 's/^EXPO_PUBLIC_API_URL=//p' "$f" | tail -1 | tr -d "\"' ")"
  [[ "$mock" == "1" ]] && die "$f has EXPO_PUBLIC_API_MOCK=1: the E2E app would answer from the mock. Set it to 0 (or comment it out) for the run."
  [[ -n "$url" && "${url%/}" != "${E2E_API_URL%/}" ]] && die "$f has EXPO_PUBLIC_API_URL=$url, not $E2E_API_URL. Make them the same (or comment it out) for the run."
done

if lsof -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  die "Port $PORT is in use. Stop that process or pick another port: E2E_PORT=8091 yarn e2e:ios"
fi

UDID="$(xcrun simctl list devices available -j | python3 -c '
import json, sys
name = sys.argv[1]
for runtime, devices in json.load(sys.stdin)["devices"].items():
    for d in devices:
        if d["name"] == name:
            print(d["udid"]); raise SystemExit
' "$DEVICE_NAME")"
[[ -n "$UDID" ]] || die "No simulator named \"$DEVICE_NAME\". Create one in Xcode or set E2E_IOS_DEVICE."

say "API: $E2E_API_URL"
curl -fsS --max-time 15 "$E2E_API_URL/health/live" >/dev/null || die "The API does not answer at $E2E_API_URL/health/live."

say "Reading the E2E customer's data from the API"
FACTS="$(python3 -I "$ROOT/e2e/scripts/account.py" facts)" || die "Could not read the E2E customer from the API (see the line above)."
eval "$FACTS"
export E2E_NAME E2E_FIRST_NAME E2E_RUNNING_COUNT E2E_REVIEW_COUNT E2E_FIRST_REVIEW_NAME
echo "  name: $E2E_FIRST_NAME …, running gift requests: $E2E_RUNNING_COUNT, home reviews: $E2E_REVIEW_COUNT"

mkdir -p "$RUN_DIR/maestro"
METRO_PID=""; LOG_PID=""
cleanup() {
  [[ -n "$LOG_PID" ]] && kill "$LOG_PID" 2>/dev/null || true
  [[ -n "$METRO_PID" ]] && { pkill -P "$METRO_PID" 2>/dev/null || true; kill "$METRO_PID" 2>/dev/null || true; }
  python3 -I "$ROOT/e2e/scripts/account.py" restore-name || true
}
trap cleanup EXIT

# --- Simulator --------------------------------------------------------------------------------
say "Simulator: $DEVICE_NAME ($UDID)"
xcrun simctl bootstatus "$UDID" -b >/dev/null
open -b com.apple.iphonesimulator --args -CurrentDeviceUDID "$UDID" >/dev/null 2>&1 || true

# --- Metro: the app with the real API, its log with timestamps --------------------------------
say "Metro on port $PORT (real API, mock off)"
(
  CI=1 EXPO_PUBLIC_API_URL="$E2E_API_URL" EXPO_PUBLIC_API_MOCK=0 EXPO_PUBLIC_API_MOCK_IN_RELEASE=0 \
    npx expo start --port "$PORT" --clear 2>&1 |
    python3 -u -c 'import sys, time
for line in sys.stdin: sys.stdout.write(time.strftime("%H:%M:%S ") + line)'
) >"$RUN_DIR/metro.log" &
METRO_PID=$!
for _ in $(seq 1 60); do
  curl -s "localhost:$PORT/status" 2>/dev/null | grep -q running && break
  sleep 2
done
curl -s "localhost:$PORT/status" | grep -q running || die "Metro did not start. See $RUN_DIR/metro.log"

xcrun simctl spawn "$UDID" log stream --style compact --predicate 'process == "Expo Go"' >"$RUN_DIR/device.log" 2>&1 &
LOG_PID=$!

# --- Flows ------------------------------------------------------------------------------------
say "Simulator setup: the E2E photos in the library, AutoFill Passwords off"
# 12-create-all-answers picks the three newest photos of the library. They are added once per
# simulator (a marker under e2e/artifacts), so repeated runs do not fill the library with copies.
MEDIA_MARK="$ROOT/e2e/artifacts/.media-added-$UDID"
if [[ ! -f "$MEDIA_MARK" ]]; then
  xcrun simctl addmedia "$UDID" "$ROOT"/e2e/media/e2e-photo-*.jpg && touch "$MEDIA_MARK"
fi
(cd "$RUN_DIR/maestro" && "$MAESTRO" --device "$UDID" test "$ROOT/e2e/setup/simulator-autofill-off.yaml" >"$RUN_DIR/setup.log" 2>&1) ||
  die "Simulator setup failed. See $RUN_DIR/setup.log"

say "Running the flows — videos and screenshots go to $RUN_DIR/maestro/<flow>/"
set +e
(
  cd "$RUN_DIR/maestro" &&
    "$MAESTRO" --device "$UDID" test "${FLOWS[@]}" ${MAESTRO_FILTER[@]+"${MAESTRO_FILTER[@]}"} \
      ${CONFIG[@]+"${CONFIG[@]}"} \
      -e E2E_PORT="$PORT" -e E2E_EMAIL="$E2E_EMAIL" -e E2E_PASSWORD="$E2E_PASSWORD" -e E2E_API_URL="$E2E_API_URL" \
      -e E2E_NAME="$E2E_NAME" -e E2E_FIRST_NAME="$E2E_FIRST_NAME" -e E2E_RUN_ID="$RUN_ID" \
      -e E2E_RUNNING_COUNT="$E2E_RUNNING_COUNT" -e E2E_REVIEW_COUNT="$E2E_REVIEW_COUNT" \
      -e E2E_FIRST_REVIEW_NAME="$E2E_FIRST_REVIEW_NAME" \
      --format junit --output "$RUN_DIR/report.xml" \
      --debug-output "$RUN_DIR/maestro" --flatten-debug-output
) 2>&1 | tee "$RUN_DIR/maestro.log"
STATUS=${PIPESTATUS[0]}
set -e

# Maestro writes what it typed into its step logs: blank the test password out of the evidence.
python3 -I - "$RUN_DIR" <<'PY'
import os, sys
secret = os.environ["E2E_PASSWORD"]
for folder, _, names in os.walk(sys.argv[1]):
    for name in names:
        if name.endswith((".json", ".log", ".xml", ".txt", ".md", ".html")):
            path = os.path.join(folder, name)
            with open(path, errors="ignore") as f:
                text = f.read()
            if secret in text:
                with open(path, "w") as f:
                    f.write(text.replace(secret, "[redacted]"))
PY

grep -q "requestId=" "$RUN_DIR/metro.log" ||
  echo "⚠ No [api] line with a requestId in metro.log: the app may not have talked to the real API."

python3 -I "$ROOT/e2e/scripts/report.py" "$RUN_DIR" "$E2E_API_URL" "$DEVICE_NAME"
say "Report: $RUN_DIR/index.html"
[[ -s "$RUN_DIR/report.xml" ]] || { echo "No flow ran. See $RUN_DIR/maestro.log"; exit 1; }
exit "$STATUS"
