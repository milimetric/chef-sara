# Deploying chef-sara.com

One small DigitalOcean droplet runs everything: Caddy (HTTPS) → Node (the app,
on 127.0.0.1:3000) → PostgreSQL 18 (local socket). Scripts are in `deploy/`.

| What | Where on the droplet |
|---|---|
| App code (current / previous) | `/srv/chef-sara/app`, `/srv/chef-sara/prev` |
| Secrets | `/etc/chef-sara/env` (root:chef_sara, 640) |
| Nightly dumps (30 days) | `/var/backups/chef-sara/` |
| Services | `chef-sara`, `chef-sara-backup.timer`, `caddy` |
| Users | `deploy` (you, ssh + sudo), `chef_sara` (runs the app, owns the db) |

Order matters a little: DNS before the first HTTPS request (step 4), and the
Google redirect URI before signing in (step 5).

## 1. SSH key on your YubiKey (your computer)

The private key lives on the YubiKey (FIDO2, OpenSSH 8.2+); logging in needs
the key plugged in, a touch, and its PIN.

    ykman fido access change-pin        # once, if the YubiKey has no FIDO PIN yet (or use Yubico Authenticator)
    ssh-keygen -t ed25519-sk -O resident -O verify-required \
        -O application=ssh:chef-sara -C "chef-sara yubikey" -f ~/.ssh/id_chef_sara_sk
    cat ~/.ssh/id_chef_sara_sk.pub      # starts with sk-ssh-ed25519@openssh.com

- If it says the key type isn't supported, your YubiKey firmware is older than
  5.2.3: use `-t ecdsa-sk` instead.
- `-O resident` stores the key on the YubiKey, so on a new computer
  `cd ~/.ssh && ssh-keygen -K` gets it back (PIN + touch).
- **Make a backup key**: a second YubiKey (repeat the command with it, as
  `~/.ssh/id_chef_sara_sk2`), or a plain `ssh-keygen -t ed25519` key kept offline.
  Add both public keys in step 2. With root and password logins off, a lost
  YubiKey and no backup means rebuilding the droplet from a database dump.

## 2. Create the droplet (DigitalOcean)

Create → Droplets:
- **Debian 13 x64** (Ubuntu 24.04 also works), Basic, Regular, **$6/mo (1 GB / 25 GB)** is plenty.
- Region near you (e.g. NYC).
- Authentication: **SSH Key** → New SSH Key → paste the key(s) from step 1.
  If DigitalOcean rejects the `sk-` key, add a plain ed25519 key here instead,
  then before step 3 append the YubiKey line to the droplet's
  `/root/.ssh/authorized_keys` (setup copies that file to `deploy`), and later
  delete the plain key's line from `/home/deploy/.ssh/authorized_keys`.
- Optional: enable Monitoring. Optional ($1.20/mo-ish): weekly droplet Backups,
  a second safety net besides the database dumps.
- Hostname: `chef-sara`.

Note the droplet's IPv4 address. Then add to `~/.ssh/config` on your computer:

    Host chef-sara
        HostName <droplet ip>
        User deploy
        IdentityFile ~/.ssh/id_chef_sara_sk
        IdentitiesOnly yes
        # talk to the YubiKey directly: an agent can't ask for the PIN
        # ("agent refused operation")
        IdentityAgent none
        # one touch per 10 minutes instead of one per ssh/scp in the scripts
        ControlMaster auto
        ControlPath ~/.ssh/cm-%r@%h:%p
        ControlPersist 10m

For the root steps below (before `deploy` exists) pass the same options by hand
(`$K` below). Each new connection asks for the PIN, then blinks the YubiKey: touch it.

The scripts use `chef-sara` as the ssh host (override with `SERVER=...`).

## 3. Set up the server (one command)

From this repo folder:

    K="-o IdentityAgent=none -o IdentitiesOnly=yes -i $HOME/.ssh/id_chef_sara_sk"
    scp $K -r deploy root@<droplet ip>:/root/
    ssh -t $K root@<droplet ip> bash /root/deploy/setup-server.sh

It installs Node 24, PostgreSQL 18, Caddy, a firewall (ssh/80/443 only),
automatic security updates and 1 GB of swap; creates the `deploy` and
`chef_sara` users and the `chef_sara` database (UTC); installs the app service,
nightly backup timer and Caddy config; and turns off root and password ssh
logins. It is safe to rerun (e.g. after changing a file in `deploy/`).

Near the end it asks you to choose a password for `deploy` (sudo asks for it;
ssh never does). If you missed it, run `passwd deploy` while still root. When it
finishes, **in a new terminal** confirm `ssh chef-sara` works before closing the root session.
After this, log in as `deploy` (root ssh is off).

## 4. DNS (GoDaddy)

GoDaddy → My Products → chef-sara.com → **DNS** (Manage DNS):
- Edit the **A** record with name **@** → value: the droplet IP, TTL 600 (or ½ hour).
  (GoDaddy's default @ record points at its parking page; replace it.)
- Keep (or add) **CNAME** `www` → `@`.
- If there's a **Forwarding** rule for the domain, delete it.
- Optional: if you enabled IPv6 on the droplet, add an **AAAA** `@` → its IPv6.

Check it took (minutes, sometimes an hour):

    dig +short chef-sara.com        # should print the droplet IP

Caddy fetches the HTTPS certificate on its own once this resolves (it retries
until then; `ssh chef-sara journalctl -u caddy -f` to watch).

## 5. Google sign-in

Google Cloud Console → APIs & Services → **Credentials** → your OAuth client
(the same one as localhost is fine) → **Authorized redirect URIs** → add

    https://chef-sara.com/auth/callback

On the **OAuth consent screen**: either add every invited person as a test user,
or **Publish app** (only the basic `openid`/`email` scopes are used, so no
Google review is needed).

Then put the secrets on the droplet:

    ssh chef-sara
    sudoedit /etc/chef-sara/env      # fill in GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET

Format (template: `deploy/env.example`): plain `KEY=value` lines, no quotes,
no `export`. Never paste the secret anywhere else (chat, git, `VITE_` vars).

## 6. Deploy the app

From this repo folder (uploads what's here, committed or not):

    deploy/deploy.sh

It builds in a fresh folder on the droplet, swaps it in and restarts. Run it
again for every update.

## 7. Load the database

Seed production from your local database (recipes, photos, users; not sessions):

    deploy/push-db.sh

It asks before replacing anything. Now open https://chef-sara.com and sign in.

## Backups

- The droplet dumps the database every night at 09:00 UTC into
  `/var/backups/chef-sara/` and keeps 30 days.
- Those vanish with the droplet, so copy them to this computer now and then:

      deploy/pull-backups.sh          # into ./backups (gitignored)

  To automate, e.g. `crontab -e` on your computer:
  `0 12 * * 0 cd ~/personal-projects/chef-sara && deploy/pull-backups.sh >/dev/null`
- Take one right now: `ssh -t chef-sara sudo systemctl start chef-sara-backup`
  (asks deploy's password), then `deploy/pull-backups.sh`.

## Restore / rebuild from scratch

New droplet: steps 2, 3, 4 (new IP), 5 (env file), 6, then

    deploy/push-db.sh backups/chef_sara-YYYY-MM-DD.dump

Same command restores an old dump onto the existing droplet.
To pull prod data down to your local database instead:

    pg_restore --clean --if-exists --no-owner -d chef_sara backups/chef_sara-YYYY-MM-DD.dump

## Day to day

    ssh chef-sara systemctl status chef-sara       # running?
    ssh chef-sara journalctl -u chef-sara -n 100   # app logs (-f to follow)
    ssh -t chef-sara sudo -u chef_sara psql chef_sara   # prod database
    ssh chef-sara systemctl list-timers chef-sara-backup.timer

Roll back a bad deploy:

    ssh chef-sara 'cd /srv/chef-sara && mv app bad && mv prev app && sudo systemctl restart chef-sara'

Invite someone without the UI:

    ssh chef-sara sudo -u chef_sara psql chef_sara -c "insert into app_user (email) values ('friend@gmail.com')"

After changing `deploy/Caddyfile` (asks deploy's password):

    scp deploy/Caddyfile chef-sara:/tmp/Caddyfile
    ssh -t chef-sara 'sudo caddy validate --adapter caddyfile --config /tmp/Caddyfile && sudo install -m 644 /tmp/Caddyfile /etc/caddy/Caddyfile && sudo systemctl reload caddy'

Automatic updates cover Ubuntu/Debian's own security fixes, not Node, Caddy or
PostgreSQL from their own repositories. Weekly, run

    scripts/update-server.sh

It upgrades everything, restarts the app, checks the site answers and says if
the droplet needs a reboot (`ssh -t chef-sara sudo reboot`).
