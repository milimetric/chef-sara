#!/usr/bin/env bash
# Replace the droplet's database with a dump: seeds production from your local
# database, or restores a backup after rebuilding the droplet.
#   deploy/push-db.sh                         dump the local chef_sara and push it
#   deploy/push-db.sh backups/chef_sara-2027-01-31.dump   push a saved dump
# Everything in the production database is replaced (sign-in sessions too).
set -euo pipefail
SERVER=${SERVER:-chef-sara}
dump=${1:-}
if [ -z "$dump" ]; then
    dump=$(mktemp --suffix=.dump)
    trap 'rm -f "$dump"' EXIT
    pg_dump -Fc --exclude-table-data=session chef_sara > "$dump"
fi
read -rp "Replace the database on $SERVER with $dump? [y/N] " ok
[ "$ok" = y ] || exit 1
scp "$dump" "$SERVER:/tmp/chef_sara-restore.dump"
ssh "$SERVER" 'set -e
    chmod 644 /tmp/chef_sara-restore.dump
    sudo systemctl stop chef-sara
    sudo -u chef_sara pg_restore --clean --if-exists --no-owner --no-privileges -d chef_sara /tmp/chef_sara-restore.dump
    rm /tmp/chef_sara-restore.dump
    sudo systemctl start chef-sara
    echo "recipes now: $(sudo -u chef_sara psql chef_sara -tAc "SELECT count(*) FROM recipe")"'
