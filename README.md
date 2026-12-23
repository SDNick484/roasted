# Roasted

My coffee log: the beans I buy, often a pound from an independent roaster on a trip, and how each one brewed. It's like Untappd, but for my own bags. Flask + SQLite, one small service on my app host next to Cookbooks, Dinner Log and the wish list, styled with my Café Green design system.

- **Public** `https://coffee.example.com/` shows the feed, coffees, roasters and stats. Prices, private notes and GPS points are left out.
- **Editing** at `https://coffee.example.com/admin` sits behind Cloudflare Access. From there you add bags, review them, and use the map.

## How it's organized
| | What it is | Example |
|---|---|---|
| **Roaster** | the company | Heart Coffee Roasters, Portland |
| **Coffee** | one of their offerings | Ethiopia Guji Hambela, natural |
| **Bag** | one purchase | Sep 12 2026, Heart East Burnside, roasted Sep 8, 12 oz, $24, photos |
| **Review** | **one per brew method per bag** | V60: 8.5, Encore @ 15, 20 g : 320 g, "blueberry, jasmine" |

Brewing the same bag with the same method again means **editing** that review: change the grind, the rating or the notes. Reviews also record days off roast automatically, which feeds the *Days off roast* stat.

Buying the same coffee again (**＋ Bought it again** on the coffee's page) adds a new bag to it. The coffee page then compares methods across every bag.

## Install / upgrade
Build the one-file installer from this repo, then run it in the app host's Alpine container (`<CT_ID>` is its Proxmox ID):
```sh
sh installer/build.sh                 # -> dist/setup-roasted.sh
pct push <CT_ID> dist/setup-roasted.sh /root/setup-roasted.sh
pct exec <CT_ID> -- sh /root/setup-roasted.sh
```
The script is safe to run again. It replaces the app in `/opt/roasted` but keeps `/var/lib/roasted` (the database and photos) and `/etc/conf.d/roasted`. The service is `roasted` (`rc-service roasted restart`), logging to `/var/log/roasted.log`. `sh setup-roasted.sh --uninstall` removes the app and service and keeps the data.

`GET /healthz` needs no login and answers `{"ok": true, "bags": N, "commit": "<sha>"}`. `commit` is the commit the installer was built from (a clean git checkout), or the deployed release; otherwise it is `null`.

On first install it copies `ANTHROPIC_API_KEY` and `CF_TEAM_DOMAIN` from `/etc/conf.d/cookbooks` when they exist there.

Port **8768**. The others are Dinner Log 8765, wish list 8766 and Cookbooks 8767. To use another port, run `ROASTED_PORT=… sh setup-roasted.sh` the first time.

## Deployed on every merge (optional)
`deploy/app.toml` is the manifest for [ha-deploy](https://github.com/SDNick484/ha-deploy)'s release mode, which deploys every merge to `main` whose checks passed, and puts the previous release back if the new one does not come up reporting its commit on `/healthz`. It builds each commit as an unprivileged user with `deploy/build.sh` (`app.py`, `static`, and `ops`, with no venv: the app runs on Alpine's gunicorn and Python packages), installs it as `/opt/roasted/releases/<sha>`, and points `/opt/roasted/current` at it. The init script (`deploy/roasted.initd`) runs from `current` when it exists and from `/opt/roasted` otherwise, so a host moves from the installer to release mode without a reinstall. `/var/lib/roasted` and `/etc/conf.d/roasted` are never touched by a deploy, except that the data is snapshotted first and restored if the release has to be rolled back.

On the deploy host, as root, after the installer has been run at some point (it creates the user, the settings, and the service). The project's line in ha-deploy's registry, with your own checkout path:
```
roasted name="Roasted" mode=release repo=SDNick484/roasted src=/srv/apps/roasted dest=/opt/roasted service=roasted user=roasted health=http://127.0.0.1:8768/healthz checks="test,release"
```
Then, once:
```sh
vim /etc/ha-deploy/projects.conf      # the line above
su -s /bin/sh deploy -c 'ha-deploy check'
rc-service ha-deploy reload
su -s /bin/sh deploy -c 'git -C /srv/apps/roasted pull --ff-only'
su -s /bin/sh deploy -c 'ha-deploy adopt roasted --sha "$(git -C /srv/apps/roasted rev-parse HEAD)"'
```
`adopt` builds the first release, replaces `/etc/init.d/roasted` with the tracked script (it saves the old one first), switches, restarts, and checks `/healthz`. From then on every green merge is deployed without the installer.

The nightly backup job (`/etc/periodic/daily/roasted-backup`) runs as root, so it is not part of a release: it is still installed by the installer and is **not** updated by a deploy. After a change to `ops/roasted-backup`, run the installer again. On an adopted host the installer leaves `/opt/roasted`, the init script, and the running service alone, and only adds missing settings and the backup job.

The plain install's files stay in `/opt/roasted` beside `releases` and `current`. Once the app has run from `current` for a while, remove them (everything except those two), and restart to see that nothing needed them:
```sh
find /opt/roasted -mindepth 1 -maxdepth 1 ! -name releases ! -name current -exec rm -rf {} +
rc-service roasted restart
wget -qO- http://127.0.0.1:8768/healthz
```
The CI `release` job (`deploy/rehearse.sh`) runs all of this with the real deployer in an `alpine:3.24` container: the installer, the adoption, a deploy of a second commit, a deploy of a commit that cannot start (which must end with the previous release running again), the cleanup, and the installer once more.

## Cloudflare (same setup as Cookbooks)
1. **Tunnel → Public hostname**: `coffee.example.com` → `http://<container IP>:8768`, on the same tunnel as the other apps.
2. **Access → Applications → Add → Self-hosted**:
   - Domain `coffee.example.com`, **path `admin`**.
   - Policy: your email, using One-time PIN.
   - Copy the **AUD tag**.
3. Set `CF_AUD` (and `CF_TEAM_DOMAIN` if it wasn't copied) in `/etc/conf.d/roasted`, then run `rc-service roasted restart`.

The app also verifies the Access JWT itself. Requests that don't come through Cloudflare, i.e. directly on the LAN, can edit while `LAN_EDIT=1` if the address is the server's IP address, `localhost`, or a name listed in `LAN_HOSTS`.

Edits are accepted only from the app's own pages: one sent by a page on another site gets a 403. `ALLOWED_ORIGINS` lists any other origin that may send them, and is normally empty.

If you'd rather keep the whole thing private, set `PUBLIC_VIEW=0`. `/` then redirects to `/admin`, and photos and the public API need a sign-in.

## The Coffees page
**Coffees** lists every bag: open ones first (grouped Open, Sealed, and Finished), with each brew plotted by method on one shared 0 to 10 scale. A bag with no brews yet offers **First brew** (the public view says "No brews yet").

Search covers the coffee, roaster, origin, region, process, producer, varietal, place, trip, tasting notes, and review notes, and ignores accents. In the editor it also covers a bag's private notes. Filter by status, brew method, origin, and process (on a phone, the last three are behind **Filters**). Sort with the menu or the column headings: open bags first, recently bought, highest rated, coffee name, or roaster name. With a method chosen, **Highest rated** ranks by that method and the other marks fade.

A link such as `#/coffees?origin=Ethiopia` (also `process`, `method`, and `q`) opens the page with that filter. Search, filters, sort, and scroll position are kept while you open a bag and come back. A coffee's page, with all its bags, is reached from any of them.

## Adding a bag (on the phone)
1. **＋ Bag → Take photo** for each side of the bag (front, then back), or **Choose photos** to pick several from the gallery. They're separate buttons because Android hides the camera when a picker allows several files.
2. **Read the label** sends the photos to Claude. It fills in the roaster, coffee name, origin, region, producer, varietal, process, roast level, the tasting notes on the bag, the roast date and the size. It also matches roasters and coffees you already have, so "SIGHTGLASS" becomes your existing *Sightglass Coffee*. Check anything it flags as uncertain, especially roast dates like 03/04.
3. **Use my location** fills in the GPS point, then looks up the shop, city and country on OpenStreetMap. If you've bought within ~300 m of here before, it reuses that shop name. Location needs HTTPS, so use the public hostname rather than the LAN IP.
4. Add the trip name (e.g. *Portland, Oct 2026*) so the trip's coffees can be browsed together, plus the price. Then **Save bag**.

Without GPS, the city you type is looked up when you save (OpenStreetMap Nominatim, then Photon, which tolerates small typos), so the bag still lands on the map. A bag whose city can't be found, or that was **Bought online**, shows at the roaster's city instead (a hollow marker), and its page says so. Places that were never looked up, e.g. while a lookup service was down, are retried a few at a time when the map opens.

## Reviewing
To jump straight into logging or updating a brew, tap **＋ Brew** (`#/brew`) in the side rail (the top bar on a phone, above the bottom tab bar), on the *On the shelf* header, or on any bag's detail page. Pick the bag (on the shelf or finished) and the brew method. Methods you have not reviewed on that bag come first, most used at the top, each with its last recipe in short. Each bag has one review per method, so choosing a method you already reviewed opens that review. To use a method that is not listed, type its name under **Another method**.

A bag's page lists its brews highest rated first on one 0 to 10 scale (unrated last), with each recipe in the same columns underneath, and **Edit** on each. Below them, tap a method chip (**＋ Drip**, **＋ Cold brew**, **＋ Nitro cold brew**, **＋ French press**, **＋ Pour over**, **＋ Percolator**…) for a method you haven't reviewed yet, the most used first, or **＋ Other…** to choose in the form. The one status change that fits (**Opened today**, **Finished it**, or **Not finished after all**) can be undone from the message that follows. Tap the photo to see them all, add more, remove one, or make one the cover. The recipe fields follow the method: cold brew, nitro and French press ask for steep time, the percolator for perk time, espresso for yield and shot time. For a method you've used before, the recipe (grinder, grind, dose, water, temp, time) is pre-filled from the last time you brewed it, using the same coffee's recipe first if there is one. Ratings are 0–10 in halves.

The pre-filled recipe never overwrites a field you have already changed. To rate a brew, move the mark along the scale, tap the scale, or use the half-point buttons. The bag's other brews are shown under it for comparison. **Clear rating** goes back to not rated, which is not the same as 0. Saving without a rating takes a second tap on **Save review**.

Unsaved edits are kept as a draft when you leave the form or switch its method or bag, and the form offers to restore or discard them the next time you open that review. Between two methods you have not reviewed yet, what you typed moves along instead. Drafts live only in the open tab, so the browser warns you before you close or reload it. To move a review to a different method, choose the new method in the form, then tap **Change … to …**, and save.

If a bag was ground at the café or shop, choose **In Store** as the grinder—the grind setting is automatically cleared. In Store only carries over to later brews of the same coffee; a different coffee brewed with the same method goes back to that method's preset (or the smart default below) instead of inheriting it.

**Equipment presets** pre-fill each method's first review, with smart grinder defaults (`Eureka Mignon Zero 55mm` @ `4` for espresso, `Baratza Encore (M2 burrs)` for coffee). Edit them under **More → Brew methods**:

| Method | Grinder | Setting | Brewer | Technique |
|---|---|---|---|---|
| Drip | Baratza Encore (M2) | 21 | Breville Precision Brewer | Gold Cup mode |
| Cold brew / Nitro cold brew | Baratza Encore (M2) | 37 | | |
| Espresso | Eureka Mignon Zero 55mm | 4 | Breville Infuser | |
| French press / Pour over / Percolator | Baratza Encore (M2) | | | |

`Baratza Encore (M2 burrs)`, `Eureka Mignon Zero 55mm`, and `In Store` are always offered in the grinder list. Any espresso-like method (the name contains espresso, ristretto, or lungo) with no preset or earlier review defaults to the Eureka at `4`; any other method defaults to `DEFAULT_GRINDER` (the Encore unless you set it otherwise).

After a method's first review, its last review takes over from the preset.

`GET /admin/api/shelf` returns the bags still on the shelf. Add `?include_finished=1` to also get the 30 most recently finished bags as `finished_bags`, which the **＋ Brew** bag picker uses. This is an editor endpoint only, but finished bags themselves are not hidden: public `/api/*` responses such as a coffee's page and the bag list include them.

`GET /api/bags` (public) and `GET /admin/api/bags` (editor) return every bag, open, sealed, and finished, as `{"bags": [...], "total": N}`, newest purchase first. Each bag has its status, dates (with `roast_age_today`, which is null once finished), where it was bought, the first photo's file name, its `coffee` and `roaster`, and its `reviews` (method, rating, date, flavors, and notes), highest rating first and unrated last. There are no filter or sort parameters. Prices, GPS points, and the bag's private notes are left out of the public list; the editor list adds only the bag's `notes`.

Brewing a sealed bag marks it opened. **Finished it** takes the bag off the shelf.

Edit the list of methods under **More**.

## Stats
- Ratings by method, process, origin, roast level, and days off roast when brewed.
- Where I've bought coffee, top coffees and roasters, and the tasting notes I keep writing.
- In admin only: grind settings that worked and spend per currency (per lb).

## Duplicates
Label reading can create near-duplicates such as "Heart Roasters" and "Heart Coffee Roasters".
- **Roaster → Edit → Merge into…** moves its coffees over, combining coffees with the same name.
- **Coffee → Edit → Merge into…** moves the bags and reviews.

Both fill in blanks on the one you keep.

## MCP (use the log from Claude)
- `https://coffee.example.com/mcp` is public and read-only: `search_coffees`, `get_coffee`, `recent_reviews`, `list_roasters` and `coffee_stats`.
- With the header `Authorization: Bearer <MCP_TOKEN>` it adds:
  - `on_the_shelf`
  - spend and grind stats
  - `log_review`, e.g. *"log a 7.5 for the Kiriga on the AeroPress, grind 11, a bit sour"*
  - `finish_bag`
- `/mcp/<MCP_TOKEN>` is for a client that can't send a header. It adds only `on_the_shelf` and the stats: a URL ends up in logs, history and pasted links, so it can't change anything. The app keeps the token out of its own log.
- The token is generated on install and lives in `/etc/conf.d/roasted`. To replace it, set a new value there, run `rc-service roasted restart`, and update your clients.
- `/mcp` must stay **outside** the Access app, which only protects `/admin`.

## Backups and alerts
- `/etc/periodic/daily/roasted-backup` writes a consistent SQLite snapshot to `/var/backups/ct210/<date>/roasted-roasted.db.gz`, next to the other apps' snapshots. It uses the same `KEEP_DAYS`, `BACKUP_TARGET` and log as `ct210-backup` (`/etc/conf.d/ct210-ops`).
- With `BACKUP_TARGET` set, photos are copied to `<target>/files/roasted/photos/`.
- The installer adds Roasted to `HEALTH_CHECKS` in `/etc/conf.d/ct210-ops`, so the 15-minute health check alerts Home Assistant if it goes down.
- The service runs under `supervise-daemon`, so a crash restarts it.

Restore by hand:
```sh
rc-service roasted stop
gunzip -c /var/backups/ct210/<date>/roasted-roasted.db.gz > /var/lib/roasted/roasted.db
chown roasted /var/lib/roasted/roasted.db
rc-service roasted start
```
**More → Download** gives a CSV (one row per review) or everything as JSON.

## Development
```sh
python3 app.py                      # http://localhost:8768/admin, data in ./data
python3 -m pytest -q tests
```
## Look and feel
Styled with my **Café Green** design system:
- A British racing green header band, then green-accent pill buttons on a cream canvas.
- Figtree type throughout, and line icons rather than emoji.
- Ratings are tinted greener as they rise; 9 and up earns the gold reserved for milestones.

The token names in `static/style.css` match the system's `tokens.json`, so they're easy to keep in sync.

## Credits
- [Leaflet](https://leafletjs.com) 1.9.4 (BSD-2-Clause), bundled in `static/leaflet`, with © OpenStreetMap tiles. Place lookups use OpenStreetMap Nominatim.
- [Figtree](https://github.com/erikdkennedy/figtree) (SIL Open Font License 1.1), bundled in `static/fonts`.
