#!/bin/sh
# Nightly database dump (installed as /usr/local/bin/chef-sara-backup, run by
# chef-sara-backup.timer as chef_sara). Keeps 30 days. Sessions are left out.
set -eu
dir=/var/backups/chef-sara
file="$dir/chef_sara-$(date -u +%Y-%m-%d).dump"
pg_dump -Fc --exclude-table-data=session chef_sara > "$file.tmp"
mv "$file.tmp" "$file"
find "$dir" -name 'chef_sara-*.dump' -mtime +30 -delete
