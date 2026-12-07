#!/usr/bin/env bash
# One-time setup of a fresh Debian 13 (or Ubuntu 24.04) droplet for chef-sara. Run as root,
# from a copy of this deploy/ folder (see DEPLOY.md):
#   scp -r deploy root@<ip>:/root/ && ssh -t root@<ip> bash /root/deploy/setup-server.sh
# Safe to run again.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
export DEBIAN_FRONTEND=noninteractive

echo '== packages'
timedatectl set-timezone Etc/UTC
apt-get update
apt-get -y upgrade
apt-get install -y sudo curl ca-certificates gnupg ufw unattended-upgrades rsync \
    debian-keyring debian-archive-keyring apt-transport-https

# security updates install themselves (explicit: Debian doesn't always turn this on)
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'APT'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT

echo '== swap (so npm/vite builds fit in 1 GB of RAM)'
if [ ! -f /swapfile ]; then
    fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo '== Node 24'
if ! node --version 2>/dev/null | grep -q '^v24'; then
    curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
    apt-get install -y nodejs
fi

echo '== PostgreSQL 18 (same major version as development)'
apt-get install -y postgresql-common
[ -f /etc/apt/sources.list.d/pgdg.sources ] || [ -f /etc/apt/sources.list.d/pgdg.list ] ||
    /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt-get install -y postgresql-18

echo '== Caddy (web server, automatic HTTPS)'
if [ ! -f /etc/apt/sources.list.d/caddy-stable.list ]; then
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
    apt-get update
fi
apt-get install -y caddy

echo '== users: deploy (you, over ssh) and chef_sara (runs the app, owns the database)'
id deploy >/dev/null 2>&1 || adduser --disabled-password --gecos '' deploy
usermod -aG sudo deploy
id chef_sara >/dev/null 2>&1 || adduser --system --group --no-create-home --home /srv/chef-sara chef_sara
usermod -aG chef_sara deploy
if [ ! -s /root/.ssh/authorized_keys ]; then
    echo 'No /root/.ssh/authorized_keys: create the droplet with your SSH key first.' >&2; exit 1
fi
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
install -m 600 -o deploy -g deploy /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
# what the deploy scripts need without a password; everything else asks for deploy's password
cat > /etc/sudoers.d/chef-sara <<'SUDO'
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart chef-sara, /usr/bin/systemctl stop chef-sara, /usr/bin/systemctl start chef-sara, /usr/bin/systemctl status chef-sara
deploy ALL=(chef_sara) NOPASSWD: /usr/bin/pg_restore, /usr/bin/psql, /usr/bin/pg_dump
SUDO
chmod 440 /etc/sudoers.d/chef-sara
visudo -cf /etc/sudoers.d/chef-sara

echo '== database'
sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'chef_sara'" | grep -q 1 ||
    sudo -u postgres createuser chef_sara
sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'chef_sara'" | grep -q 1 ||
    sudo -u postgres createdb -O chef_sara chef_sara
sudo -u postgres psql -qc "ALTER DATABASE chef_sara SET timezone TO 'UTC'"

echo '== app folders and secrets file'
install -d -m 755 -o deploy -g deploy /srv/chef-sara
install -d -m 750 -o chef_sara -g chef_sara /var/backups/chef-sara
install -d -m 750 -o root -g chef_sara /etc/chef-sara
if [ ! -f /etc/chef-sara/env ]; then
    install -m 640 -o root -g chef_sara "$here/env.example" /etc/chef-sara/env
    echo '   -> fill in /etc/chef-sara/env (Google client id and secret)'
fi

echo '== services: app, nightly backup, Caddy'
install -m 755 "$here/backup.sh" /usr/local/bin/chef-sara-backup
install -m 644 "$here/chef-sara.service" "$here/chef-sara-backup.service" "$here/chef-sara-backup.timer" /etc/systemd/system/
install -m 644 "$here/Caddyfile" /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable chef-sara chef-sara-backup.timer
systemctl start chef-sara-backup.timer
systemctl reload caddy || systemctl restart caddy

echo '== firewall'
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443
ufw --force enable

echo '== a password for deploy (sudo asks for it; ssh never does)'
if [ "$(passwd -S deploy | awk '{print $2}')" = P ]; then
    echo '   already set'
elif [ -t 0 ]; then
    until passwd deploy; do :; done
else
    echo '   no terminal (run this with ssh -t): set it now, as root, with: passwd deploy' >&2
fi

echo '== ssh: keys only, no root login'
cat > /etc/ssh/sshd_config.d/10-chef-sara.conf <<'SSH'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
SSH
sshd -t
systemctl reload ssh

cat <<'DONE'

Done. Before closing this root session, check from your computer, in a new terminal:
        ssh deploy@<ip>          (must work: root login is now off)
Then continue with DEPLOY.md (secrets, deploy the app, load the database).
DONE
