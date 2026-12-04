#!/bin/sh
# Build dist/setup-roasted.sh: the installer header + this app as a base64 tarball after __PAYLOAD_BELOW__.
set -eu
cd "$(dirname "$0")/.."
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
mkdir -p dist "$STAGE/roasted"
cp -r app.py README.md ops static tests "$STAGE/roasted/"
mkdir "$STAGE/roasted/deploy"
cp deploy/roasted.initd "$STAGE/roasted/deploy/"   # the installer installs it as /etc/init.d/roasted
find "$STAGE" \( -name __pycache__ -o -name .pytest_cache \) -prune -exec rm -rf {} +
# COMMIT is what /healthz reports as "commit": the SHA, then owner/name, the same two lines
# ha-deploy writes into a release. Only a clean git checkout of this repo gets one: a build
# with local changes is not that commit.
if [ -e .git ] && SHA=$(git rev-parse --verify -q 'HEAD^{commit}' 2>/dev/null) &&
   [ -z "$(git status --porcelain 2>/dev/null)" ]; then
  printf '%s\n%s\n' "$SHA" "${ROASTED_REPO:-SDNick484/roasted}" > "$STAGE/roasted/COMMIT"
else
  echo "Not a clean git checkout: the payload has no COMMIT, so /healthz will report \"commit\": null."
fi
# GNU tar records root as the owner whoever builds; busybox tar has no such option, and the
# installer makes root the owner of what it unpacks anyway.
if tar --version 2>/dev/null | grep -q 'GNU tar'; then OWNER="--owner=0 --group=0"; else OWNER=""; fi
OUT=dist/setup-roasted.sh
{
  cat installer/setup-head.sh
  echo "__PAYLOAD_BELOW__"
  # shellcheck disable=SC2086  # OWNER is two options or none
  tar $OWNER -C "$STAGE" -czf - roasted | base64
} > "$OUT"
chmod +x "$OUT"
sh -n "$OUT"
echo "Built $OUT ($(wc -c < "$OUT" | tr -d ' ') bytes)"
