#!/bin/sh
# Roasted (coffee log) installer for Alpine Linux (OpenRC) — CT 210, next to Cookbooks / Dinner Log / wish list.
# Re-runnable: upgrades the app in place; never touches existing data, and only *adds*
# missing settings to existing config files.
#
# On a host where ha-deploy's release mode deploys the app (/opt/roasted/current exists) it leaves
# the app, the init script, and the running service alone, and only adds missing settings and the
# nightly backup job.
#
#   sh setup-roasted.sh               install / upgrade
#   ROASTED_PORT=8768 sh setup-roasted.sh
#   sh setup-roasted.sh --uninstall   remove app + service (keeps /var/lib/roasted and backups)
set -eu
APP_DIR=/opt/roasted
DATA_DIR=/var/lib/roasted
CONF=/etc/conf.d/roasted
OPS_CONF=/etc/conf.d/ct210-ops
SVC_USER=roasted
PORT="${ROASTED_PORT:-8768}"

if [ "$(id -u)" != 0 ]; then echo "Run as root"; exit 1; fi
command -v apk >/dev/null || { echo "This installer is for Alpine (apk)."; exit 1; }

if [ "${1:-}" = "--uninstall" ]; then
  rc-service roasted stop 2>/dev/null || true
  rc-update del roasted default 2>/dev/null || true
  rm -f /etc/init.d/roasted /etc/periodic/daily/roasted-backup
  rm -rf "$APP_DIR"
  echo "Removed app, service and backup job. Data kept in $DATA_DIR, config in $CONF, backups in /var/backups/ct210."
  exit 0
fi

# Under ha-deploy's release mode (deploy/app.toml) the code is /opt/roasted/releases/<sha>, with
# /opt/roasted/current pointing at the running one. This installer then leaves /opt/roasted, the
# init script, and the running service alone: it only adds missing settings and the backup job.
RELEASE=0
if [ -e "$APP_DIR/current" ] || [ -L "$APP_DIR/current" ]; then RELEASE=1; fi

# an existing install keeps its port
[ -f "$CONF" ] && PORT=$(sed -n 's/^PORT=//p' "$CONF" | head -n1) && PORT=${PORT:-8768}

echo "==> Installing packages"
apk add --no-cache python3 py3-flask py3-gunicorn py3-pillow py3-jwt py3-cryptography sqlite >/dev/null

if [ "$RELEASE" = 0 ]; then
  [ -x /etc/init.d/roasted ] && rc-service roasted stop >/dev/null 2>&1 || true
  if netstat -ltn 2>/dev/null | awk '{print $4}' | grep -q ":$PORT\$"; then
    echo "Port $PORT is already in use by something else. Re-run with ROASTED_PORT=<free port>."; exit 1
  fi
fi

echo "==> Creating user and folders"
# BusyBox adduser -S puts a new user in "nogroup" unless told otherwise, so make the app's own group first.
grep -q "^$SVC_USER:" /etc/group || addgroup -S "$SVC_USER"
if ! id "$SVC_USER" >/dev/null 2>&1; then
  adduser -S -D -H -h "$DATA_DIR" -s /sbin/nologin -G "$SVC_USER" "$SVC_USER"
elif ! id -nG "$SVC_USER" | tr ' ' '\n' | grep -qx "$SVC_USER"; then
  addgroup "$SVC_USER" "$SVC_USER"   # user from an older install: add it to its group
fi
mkdir -p "$APP_DIR" "$DATA_DIR/photos" /var/backups/ct210

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
sed -n '/^__PAYLOAD_BELOW__$/,$p' "$0" | tail -n +2 | base64 -d | tar xz -C "$TMP"
if [ "$RELEASE" = 1 ]; then
  echo "==> $APP_DIR/current exists: the app is deployed by ha-deploy, so $APP_DIR is left as it is"
  PAYLOAD="$TMP/roasted"   # only the backup job is installed from it
else
  echo "==> Unpacking app"
  rm -rf "$APP_DIR.new" && mv "$TMP/roasted" "$APP_DIR.new"
  rm -rf "$APP_DIR.old"; [ -d "$APP_DIR" ] && mv "$APP_DIR" "$APP_DIR.old"
  mv "$APP_DIR.new" "$APP_DIR"; rm -rf "$APP_DIR.old"
  chown -R root:root "$APP_DIR"
  chmod 755 "$APP_DIR"
  PAYLOAD="$APP_DIR"
fi
chown -R "$SVC_USER:$SVC_USER" "$DATA_DIR"
chmod 750 "$DATA_DIR"

# ---------------------------------------------------------------- config
add_setting() {  # add_setting FILE KEY VALUE COMMENT — only if KEY isn't there yet
  grep -q "^$2=" "$1" 2>/dev/null && return 0
  printf '\n# %s\n%s=%s\n' "$4" "$2" "$3" >> "$1"
  ADDED="${ADDED:-} $2"
}
from_cookbooks() { sed -n "s/^$1=//p" /etc/conf.d/cookbooks 2>/dev/null | head -n1; }

if [ ! -f "$CONF" ]; then
  echo "==> Writing $CONF"
  cat > "$CONF" <<EOF
# Roasted (coffee log) configuration — after editing: rc-service roasted restart
PORT=$PORT
DATA_DIR=$DATA_DIR
EOF
fi
add_setting "$CONF" CF_TEAM_DOMAIN "$(from_cookbooks CF_TEAM_DOMAIN)" "Cloudflare Access team domain, e.g. yourteam.cloudflareaccess.com"
add_setting "$CONF" CF_AUD "" "AUD tag of the Roasted Access application (path: admin)"
add_setting "$CONF" ADMIN_EMAILS "$(from_cookbooks ADMIN_EMAILS)" "Only these emails may edit (comma separated); empty = anyone the Access policy lets in"
add_setting "$CONF" LAN_EDIT 1 "1 = direct LAN requests (not through Cloudflare) may edit"
add_setting "$CONF" LAN_HOSTS "" "Host names that may edit on the LAN, comma separated, e.g. roasted.lan; the server's IP address always may"
add_setting "$CONF" ALLOWED_ORIGINS "" "Other origins allowed to send edits, comma separated, e.g. https://app.example.com; normally empty"
add_setting "$CONF" PUBLIC_VIEW 1 "1 = anyone can browse coffees/reviews at / (no prices, notes or GPS); 0 = everything behind /admin"
add_setting "$CONF" ANTHROPIC_API_KEY "$(from_cookbooks ANTHROPIC_API_KEY)" "Claude API key for reading bag labels from photos (console.anthropic.com)"
add_setting "$CONF" ANTHROPIC_MODEL claude-sonnet-5-5 "Model used for label reading"
add_setting "$CONF" DEFAULT_GRINDER '"Baratza Encore (M2 burrs)"' "Pre-filled grinder on new reviews"
add_setting "$CONF" DEFAULT_CURRENCY USD "Currency for new bags (change per bag when buying abroad)"
add_setting "$CONF" MCP_TOKEN "$(head -c 24 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=')" \
  "Secret for private MCP tools: send it to /mcp as the header Authorization: Bearer <MCP_TOKEN>"
add_setting "$CONF" MCP_PUBLIC 1 "1 = /mcp without a token serves public read-only tools"
chmod 640 "$CONF"; chown root:"$SVC_USER" "$CONF"

# health checks: add Roasted to the CT 210 list (app-health reads HEALTH_CHECKS from ct210-ops)
if [ -f "$OPS_CONF" ] && ! grep -q '^HEALTH_CHECKS=' "$OPS_CONF"; then
  cat >> "$OPS_CONF" <<EOF

# Apps checked every 15 min (name|url|service); added by setup-roasted.sh
HEALTH_CHECKS="Cookbooks|http://127.0.0.1:8767/healthz|cookbooks
Dinner Log|http://127.0.0.1:8765/|dinner-log
Wish list|http://127.0.0.1:8766/healthz|wishlist
Roasted|http://127.0.0.1:$PORT/healthz|roasted"
EOF
  HC=added
elif [ -f "$OPS_CONF" ] && ! grep -q '|roasted' "$OPS_CONF"; then
  HC=manual
fi

# ---------------------------------------------------------------- service
# The tracked init script (deploy/roasted.initd). Under release mode ha-deploy installs it from
# the release, so it is not replaced here.
[ "$RELEASE" = 1 ] || install -m 755 "$APP_DIR/deploy/roasted.initd" /etc/init.d/roasted

# ---------------------------------------------------------------- backups
echo "==> Installing nightly backup"
mkdir -p /etc/periodic/daily
install -m 755 "$PAYLOAD/ops/roasted-backup" /etc/periodic/daily/roasted-backup
rc-update add crond default >/dev/null 2>&1 || true
rc-service crond start >/dev/null 2>&1 || true

rc-update add roasted default >/dev/null 2>&1 || true
if [ "$RELEASE" = 1 ]; then
  echo "==> Not restarting: the service keeps running the release ha-deploy put in $APP_DIR/current"
else
  echo "==> Starting service"
  rc-service roasted start
fi
i=0
until wget -qO- "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1; do
  i=$((i+1)); [ $i -gt 25 ] && { echo "Service didn't come up; see /var/log/roasted.log"; tail -n 20 /var/log/roasted.log; exit 1; }
  sleep 1
done

echo "==> Taking a first backup"
/etc/periodic/daily/roasted-backup || echo "    (backup reported a problem; see /var/log/ct210-ops.log)"

IP=$(ip -4 -o addr show scope global | awk '{print $4}' | cut -d/ -f1 | head -n1)
echo
[ "$RELEASE" = 1 ] && echo "Roasted is deployed by ha-deploy ($APP_DIR/current -> $(readlink "$APP_DIR/current")): this run only added missing settings and the backup job. Upgrades come from merges to main."
echo "Roasted is running:  http://$IP:$PORT/        (editing on the LAN: http://$IP:$PORT/admin)"
echo "Health: $(wget -qO- http://127.0.0.1:$PORT/healthz)"
[ -n "${ADDED:-}" ] && echo "New settings added:${ADDED}"
grep -q '^ANTHROPIC_API_KEY=$' "$CONF" && echo "  - Label reading is off until you set ANTHROPIC_API_KEY in $CONF"
grep -q '^CF_AUD=$' "$CONF" && echo "  - Set CF_AUD in $CONF after creating the Access app for coffee.nickandrade.com/admin"
[ "${HC:-}" = added ] && echo "  - Added Roasted to HEALTH_CHECKS in $OPS_CONF"
[ "${HC:-}" = manual ] && echo "  - $OPS_CONF already has a custom HEALTH_CHECKS: add  Roasted|http://127.0.0.1:$PORT/healthz|roasted"
[ -f "$OPS_CONF" ] || echo "  - No $OPS_CONF (Cookbooks' ops jobs): backups still run nightly into /var/backups/ct210"
echo "  - Tunnel: coffee.nickandrade.com -> http://$IP:$PORT"
echo "  - Private MCP tools: /mcp on the public hostname, with the header Authorization: Bearer <MCP_TOKEN from $CONF>"
echo "Config: $CONF   Data: $DATA_DIR   Logs: /var/log/roasted.log, /var/log/ct210-ops.log"
exit 0
