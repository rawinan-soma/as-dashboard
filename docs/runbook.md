# Operator runbook

This runbook is for the operator (ผู้ดูแลเซิร์ฟเวอร์), who installs and runs the arsenic map dashboard on the Proxmox server during the pilot. It covers the first install, the first admin, deploys and upgrades, the nightly backup, the restore test, the weekly check, the security review and the deletion at the end of the pilot (TD-17 to TD-19, NFR-03 to NFR-09). Record each restore test and the deletion in [Records](#records) at the end.

The operator does every Proxmox and Cloudflare step by hand. Nothing in this repository logs in to the server, and GitHub holds no key to it (NFR-09).

## Names used here

Every name below is an example. Use your own.

| Example | Stands for |
|---|---|
| `https://as.example.org` | The app's public address on your domain, served through the tunnel |
| LXC `210` | The production LXC |
| LXC `290` | A temporary LXC for a restore test |
| `192.0.2.10` | The production LXC's LAN address |
| `192.0.2.90` | The temporary LXC's LAN address |
| `backup-store` | The Proxmox storage that holds the nightly snapshots |
| `admin@example.org` | The first admin's email |
| `/opt/as-dashboard` | The project folder in the LXC |

Commands marked **LXC** run as root in `/opt/as-dashboard` inside the LXC. Commands marked **host** run as root on the Proxmox host.

> ⚠️ **Not verified anywhere yet (#30).** The Compose project has only run on the developer's machine. Nobody has yet run it with a real Cloudflare tunnel and token, or brought it up with `docker compose up` on another machine. The first install below is that first run, so do every check it lists. The Proxmox commands (`pct`, `vzdump`, `pvesm`) were not run while this runbook was written; check them against your Proxmox version.

## 1. First install

### 1.1 Create the LXC

**host.** Create an unprivileged LXC with nesting and keyctl, which Docker needs (TD-17). For example, from a Debian template:

```sh
pct create 210 local:vztmpl/<debian template>.tar.zst --hostname as-dashboard \
  --unprivileged 1 --features nesting=1,keyctl=1 \
  --cores 2 --memory 2048 --rootfs local-lvm:20 \
  --net0 name=eth0,bridge=vmbr0,ip=192.0.2.10/24,gw=192.0.2.1 --onboot 1
pct start 210
```

**LXC.** Set the time zone, so cron runs the backup at 02:00 Thai time, and install Docker Engine with its Compose plugin from Docker's own apt repository (Docker's install guide for Debian), and cron:

```sh
timedatectl set-timezone Asia/Bangkok
apt-get install -y cron
docker compose version
```

### 1.2 Copy the project files

The LXC needs these files from the repository, taken at the same commit as the image you will run: `compose.yaml`, `compose.restore-test.yaml`, `docker/db-init/`, `ops/`, `.env.example` and this runbook, for reading: record results in the repository copy (see [Records](#records)). Nothing is built on the server. Put them in `/opt/as-dashboard`.

### 1.3 Write `.env`

**LXC.**

```sh
cd /opt/as-dashboard
cp .env.example .env
chmod 600 .env
openssl rand -hex 32   # once for OWNER_DATABASE_PASSWORD, again for APP_DATABASE_PASSWORD
```

Fill in the production section of `.env`:

- `OWNER_DATABASE_PASSWORD` and `APP_DATABASE_PASSWORD`: two different values from `openssl rand -hex 32`.
- `ORIGIN`: the real https address, `https://as.example.org`, with no path and no trailing slash. The server accepts form posts only from this origin, and the first-admin command builds its link from it (#29, #30). A wrong value breaks every sign-in.
- `CLOUDFLARE_TUNNEL_TOKEN`: the tunnel's token from 1.5.
- `ACCESS_CONTACT_NAME`, `ACCESS_CONTACT_PHONE`, `ACCESS_CONTACT_EMAIL`: who the sign-in page tells people to ask for an account, or blank.

`.env` holds every secret, so it stays mode 600 (NFR-04, OQ-30). Check with `stat -c '%a %U' .env`, which must print `600 root`.

### 1.4 Write the image tag

`compose.yaml` names the app image once, in `x-app-image`, as `ghcr.io/<owner>/as-dashboard:sha-0000000`. `sha-0000000` is a placeholder that matches no image (TD-18, #31). Replace it with a published tag, `sha-` and the first 7 characters of a commit on `main` whose CI run passed.

CI publishes an image only for a push to `main`. GHCR makes a new package private. After the first publish, the repository owner opens the `as-dashboard` package on GitHub, then Package settings, Change visibility, Public. Until then `docker compose pull` fails without a login (#31).

### 1.5 Create the tunnel

In Cloudflare Zero Trust, create a tunnel of type cloudflared and copy its token into `CLOUDFLARE_TUNNEL_TOKEN`. Add a public hostname to it: `as.example.org`, service type HTTP, URL `app:3000`, so the tunnel sends traffic to `http://app:3000`, the app's service name on the Compose network (#31). No port is opened on the router or on the LXC (NFR-03).

In the Cloudflare dashboard for the domain, open Network and read the **Pseudo IPv4** setting. Record it in [Records](#records) (#46):

- **Off** (Cloudflare's default) or **Add header**: an IPv6 visitor's real IPv6 address reaches the app in `CF-Connecting-IP`. The sign-in throttle counts every address of one IPv6 /64 network as one IP (TD-08), as designed.
- **Overwrite headers**: Cloudflare replaces an IPv6 visitor's address in `CF-Connecting-IP` with a made-up IPv4 address. The /64 counting then never applies, and each made-up address counts as its own IPv4 address.

Keep it at Off or Add header. This is from Cloudflare's documentation and was not checked on a real tunnel.

### 1.6 Start the app

**LXC.**

```sh
docker compose pull
docker compose up -d
docker compose ps -a
```

`ps -a` must show `db` and `app` healthy, `migrate` exited with code 0, and `cloudflared` healthy. Then check:

- `docker compose exec app printenv ADDRESS_HEADER` prints `cf-connecting-ip`. `compose.yaml` sets it; never remove it. Without it, the app sees every visitor as the tunnel's own address, so 20 wrong passwords from anyone block everyone for 15 minutes (#28, #30).
- `https://as.example.org/login` shows the sign-in page.

### 1.7 Install the nightly backup

**LXC.** Run the backup once by hand, then install the cron job:

```sh
/opt/as-dashboard/ops/backup.sh
echo '0 2 * * * root /opt/as-dashboard/ops/backup.sh >>/var/log/as-dashboard-backup.log 2>&1' >/etc/cron.d/as-dashboard-backup
```

`ops/backup.sh` runs `pg_dump` inside the `db` container and writes `/dumps/as_dashboard-<UTC time>.dump` to the `dumps` volume. The dump holds every table, the original import files among them (TD-12). It keeps the newest 7 dumps. Each run logs a `start` line, the dump's size, and a `done` line. A failed run has no `done` line.

### 1.8 Schedule the nightly snapshot

**host.** In Datacenter, Backup, add a job for LXC `210`: at 03:00, mode Snapshot, storage `backup-store`, retention keep-last 7 (TD-19, NFR-08). The 03:00 snapshot then holds the 02:00 dump. Check that the host's time zone is Asia/Bangkok too (`timedatectl`), or shift the time. The snapshots are not encrypted, and only root on the host can reach `backup-store` (R6, OQ-33).

## 2. Create the first admin

**LXC.** The image has no pnpm, so run the command with plain `node` in the app container (#29):

```sh
docker compose exec app node src/lib/server/db/cli/create-admin.ts admin@example.org
```

It creates that email as an admin and prints a setup link on stdout, built from `ORIGIN`. The link works for 72 hours, once (FR-06). Give it to the admin privately; the admin sets a password through it and signs in. Run the same command again for the same email to get a new link; the old one stops working. Once an admin exists, the command refuses any other email: further users are added from the Users page (FR-09).

## 3. Before real data goes in

Real data goes in only after the first restore test passes (NFR-06). Until then, import only made-up files. Run [the restore test](#5-restore-test), record its date in [Records](#records), and do [the review checks](#7-review-checks-nfr-03-and-nfr-04).

## 4. Deploy and upgrade

To run a new version (TD-05, TD-18, NFR-09):

1. Look at what changed between the running commit and the new one. If the new commit changes `compose.yaml`, `compose.restore-test.yaml`, `docker/` or `ops/`, copy those files again and write the image tag again. Keep your `.env`.
2. **LXC.** Take a dump by hand, then copy it out of the volume:

   ```sh
   ops/backup.sh
   docker compose cp db:/dumps/<the file it named> /root/
   ```

3. In `compose.yaml`, replace the old tag in `x-app-image` with the new `sha-` tag.
4. **LXC.** Pull and start:

   ```sh
   docker compose pull
   docker compose up -d
   docker compose ps -a
   ```

   `migrate` applies any new migration first, and the app starts only if it exits with 0. Check `db`, `app` and `cloudflared` are healthy and the sign-in page loads.

If `migrate` fails, the app does not start. Read `docker compose logs migrate`.

Going back to the old version, after a failed `migrate` or later, loses every import and user change made since the dump from step 2. If the app still runs, first download the files imported since then from the Import page. Then restore that dump:

```sh
docker compose down
docker volume rm as-dashboard_db     # deletes the live database; the dump in /root is the copy
# write the old tag back in compose.yaml
ops/restore.sh /root/<the dump>
docker compose up -d
```

`ops/restore.sh` restores only into a new, empty database and refuses one that holds tables, with exit code 3.

> ⚠️ **Do not go back by writing only the old tag.** The old version then runs on the new version's database, because no migration is undone. It starts and looks healthy, but it may not understand what the new version stored. For example, migration `0006` adds ระบบประปา (#57), `0007` adds น้ำดื่ม (#64) and `0008` adds ผลิตผลทางการเกษตร (#65). After the first import of such a type, a version from before its migration answers 500 on the Import and audit pages, and its map leaves those places out. The data is still there: write the new tag again, and `docker compose up -d` brings the pages back (#60).

The developer's machine runs this upgrade and the way back, with made-up data, through the verify skill's `upgrade-check.sh`.

After a major change, such as a new PostgreSQL major version in `compose.yaml`, run the restore test again (NFR-08).

## 5. Restore test

The restore test proves that a nightly snapshot, and the dump inside it, bring the app back (NFR-08). Run it before real data goes in, and again after each major change. It uses a temporary LXC with a new ID, `290`, restored from the newest snapshot of `210`.

The restored LXC is a copy of production, with the production tunnel token. If its `cloudflared` reaches Cloudflare, it joins the production tunnel and receives real visitors. So start it with its network down, and remove the token before the network comes up.

1. **host.** Restore the newest snapshot as LXC `290` with a new MAC address, its network down and a new address:

   ```sh
   pvesm list backup-store --vmid 210
   pct restore 290 backup-store:backup/<newest vzdump-lxc-210 archive> --unique 1 --storage local-lvm
   pct set 290 --onboot 0 --net0 name=eth0,bridge=vmbr0,ip=192.0.2.90/24,gw=192.0.2.1,link_down=1
   pct start 290
   pct enter 290
   ```

2. **LXC 290.** Stop what started with it, and turn it into a restore test project:

   ```sh
   cd /opt/as-dashboard
   docker compose down
   ```

   In `.env`, empty `CLOUDFLARE_TUNNEL_TOKEN`, set `ORIGIN=http://localhost:3000`, and add the line `COMPOSE_FILE=compose.yaml:compose.restore-test.yaml`. From now on every `docker compose` command in this folder also reads `compose.restore-test.yaml`: `cloudflared` never starts, the app listens on the LXC's own `127.0.0.1:3000`, and it takes the visitor's address from the connection, since no request comes through Cloudflare.

3. **LXC 290.** Restore the newest nightly dump into a new database:

   ```sh
   docker compose up -d --wait db
   docker compose exec db ls -l /dumps
   docker compose cp db:/dumps/<newest dump> /root/
   docker compose down
   docker volume rm as-dashboard_db
   ops/restore.sh /root/<newest dump>
   docker compose up -d
   docker compose ps -a
   ```

   `ops/restore.sh` prints how many authorized users and original import files it restored. Compare them with production: **LXC 210** `docker compose exec db psql -U as_dashboard_owner -d as_dashboard -c 'select count(*) from authorized_users' -c 'select count(*) from imports'`. A dump is from 02:00, so a user or import added since then is not in it.

4. **host.** Bring the network up: `pct set 290 --net0 name=eth0,bridge=vmbr0,ip=192.0.2.90/24,gw=192.0.2.1,link_down=0`.
5. On your own computer, forward a port and open the app: `ssh -L 3000:127.0.0.1:3000 root@192.0.2.90`, then `http://localhost:3000`.
   - **Sign-in works:** sign in as an admin.
   - **The map shows data:** the map shows the places of the latest import.
   - **The original files are present:** on the Import page, every import in the history has its file. Download the newest and open it.
6. **host.** Remove the temporary LXC and the copies: `pct stop 290 && pct destroy 290 --purge`. Delete `/root/<dump>` on `210` if you copied one there.
7. Record the date, the snapshot and the result in [Records](#records), in the repository.

The developer's machine runs the same backup and restore, with made-up data, through the verify skill's `restore-check.sh`.

## 6. Weekly check

Once a week (NFR-08, OQ-33, OQ-35). Nothing alerts you, so this check is how a failed backup or a full disk is found.

1. **Backup log. LXC.** `tail -n 21 /var/log/as-dashboard-backup.log`: one `start`, size and `done` line per night, no error.
2. **Dumps. LXC.** `docker compose exec db ls -l /dumps`: 7 dumps, the newest from this morning, sizes not smaller than before without a reason.
3. **Snapshots. host.** `pvesm list backup-store --vmid 210`: 7 snapshots, the newest from this morning.
4. **Disk.** **LXC** `df -h /` and `docker system df`. **host** `pvesm status` for `backup-store`. Act before either passes 80% used.
5. **Health. LXC.** `docker compose ps -a`: `db`, `app` and `cloudflared` healthy.

## 7. Review checks (NFR-03 and NFR-04)

Do these after the first install, after any change to `compose.yaml`, and before real data goes in.

NFR-03, the app is reachable only through the tunnel:

- **LXC.** `docker compose ps --format '{{.Name}} {{.Ports}}'` shows no host port: no `0.0.0.0:`, no `127.0.0.1:` and no `->`. `docker compose config | grep published` prints nothing.
- From another machine on the LAN, `curl -m 5 http://192.0.2.10:3000/login` and `nc -zv -w 5 192.0.2.10 5432` both fail.

NFR-04, no real data or secret in the repository or the image:

- **LXC.** `stat -c '%a %U' .env` prints `600 root`.
- **LXC.** `docker image inspect <image in compose.yaml> --format '{{json .Config.Env}}'` lists no password, token or `DATABASE_URL`.
- **Image layers.** On a developer's machine with the repository checked out, pull the image `compose.yaml` names and scan every layer: `docker pull <image in compose.yaml>`, then `.claude/skills/verify/scripts/scan-image.sh <image in compose.yaml> <empty scratch folder>`. It unpacks each layer and fails when one holds a `.env` file, a key, a data file, a database data folder or run state; on success it prints what `/app` holds. Never pass it the production passwords: they stay on the LXC, and CI builds the image from the repository alone. The developer's `compose-checks.sh` runs the same scan on every image built from a branch.
- In the repository, `.env` is in `.gitignore`; issues, branches, fixtures and tests hold no real results, real coordinates, real emails or secrets.

Also check, from SRS §6.5: `ADDRESS_HEADER` is `cf-connecting-ip` and `ORIGIN` is the real https address (1.6).

Record each review in [Records](#records).

## 8. When sign-in misbehaves

The sign-in throttle keeps its counts in the app's memory (TD-08). A restart of the app resets every count and every block (R3):

```sh
docker compose restart app
```

Use it when sign-in attempts from one place hang or are refused far longer than 15 minutes. If one password check never finishes, for example because the database hung, that visitor's address keeps its place in the queue until the app restarts (#45).

## 9. End of the pilot, or a move

Delete all real data with these five steps, in order (NFR-07). Record each date in [Records](#records).

1. **On a move:** set up the new place, run [the restore test](#5-restore-test) there with the newest dump, and check sign-in, the map and the original files before you go on.
2. **Destroy the LXC with its volumes. host.** `pct stop 210 && pct destroy 210 --purge --destroy-unreferenced-disks 1`. Its database, original files and dumps go with it (TD-12).
3. **Delete every snapshot of the LXC. host.** Remove the backup job for `210`, then `pvesm list backup-store --vmid 210` and `pvesm free <volume>` for each line, until the list is empty. Delete any dump copied elsewhere, such as `/root` on another LXC or your own computer.
4. **Delete the tunnel and the DNS records in Cloudflare:** the tunnel, its public hostname `as.example.org`, and the DNS record for it.
5. **Record the date.**

> ⚠️ **Disks are not wiped.** Deleted files on SSD or ZFS may be recoverable. The repo owner accepted this (R7, X22).

## Records

The authoritative copy of these tables is this file in the repository, not the copy on the LXC: the LXC copy goes with the LXC at deletion step 2, and these rows are the evidence for NFR-06, NFR-07 and NFR-08. Record a row with a pull request to the repository, with dates and role names only.

### Cloudflare

| Date checked | Pseudo IPv4 setting | Checked by (role) |
|---|---|---|
| 2026-12-10 | Off | operator |

### Restore tests

| Date | Snapshot restored | Image tag | Sign-in works | Map shows data | Original files present | Result | By (role) |
|---|---|---|---|---|---|---|---|
| 2026-12-11 | vzdump-lxc-210-2026_12_11-03_00_05 (dump 20261210T190001Z) | sha-47e1cc9 | yes | yes | yes | pass | operator |

### Review checks (NFR-03 and NFR-04)

| Date | Image tag | NFR-03 result | NFR-04 result (including the layer scan) | Checked by (role) |
|---|---|---|---|---|
| 2026-12-11 | sha-47e1cc9 | pass | pass | operator |

### Deletion (NFR-07)

| Step | Date done | By (role) |
|---|---|---|
| 1. Restored and checked at the new place (on a move) | | |
| 2. LXC destroyed with its volumes | | |
| 3. Every snapshot deleted | | |
| 4. Tunnel and DNS records deleted | | |
| 5. Deletion recorded | | |
