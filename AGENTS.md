# AGENTS.md

## Verification Gate
Every change must pass the verification gate before completion:
```bash
python -m pytest -q tests && node --check static/app.js && sh -n ops/roasted-backup installer/build.sh installer/setup-head.sh deploy/build.sh deploy/rehearse.sh deploy/roasted.initd
```

## Vendored Files
Do not edit vendored files under:
- `static/leaflet/*`
- `static/fonts/*`

## Contribution Guidelines
- Update `README.md` when user-facing workflows or endpoints change.
- Add or update tests under `tests/` for any new behavior or bug fix.
- Public repository hygiene: never add secrets, tokens, or personal addresses/domains.
- Private fields (`price`, `currency`, `notes`, `lat`, `lng`, `added_by`, `geo_tried` on bags; `lat`, `lng`, `geo_tried` on roasters) must never appear in public `/api/*` responses.

## Deployment
- `deploy/` is what [ha-deploy](https://github.com/SDNick484/ha-deploy)'s release mode needs to deploy every green merge to `main` (its `docs/contract.md` is the format):
  - `app.toml`: the manifest (service user, packages, data directories, build command, init script).
  - `build.sh`: the unprivileged build of one release. It copies `app.py`, `static`, and `ops` into `$HADEPLOY_OUT`. There is no venv, and it must not write `COMMIT`.
  - `roasted.initd`: the OpenRC script, used by the installer and by the deployer. It runs from `/opt/roasted/current` when that exists and from `/opt/roasted` otherwise.
  - `rehearse.sh`: the CI `release` job. It runs a real adopt, deploy, and rollback in an Alpine container, and tests the committed `HEAD`.
- The manifest is public: no addresses, hostnames, or secrets in it. Host-specific values belong in the deploy host's registry.
- A new file or directory the app needs at run time must be added to `deploy/build.sh` and to `installer/build.sh`. A new Alpine package must be added to `apk_packages` in `deploy/app.toml` and to the `apk add` in `installer/setup-head.sh`.
- `/healthz` must keep reporting `commit` (the first line of `COMMIT` beside `app.py`), with no login: the deployer rolls back a release that does not report its own commit.

## PR Conventions
- Open PRs against `main`.
- Include `Closes #<N>` on the first line of the PR description.
