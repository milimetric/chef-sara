#!/usr/bin/env bash
# Deploy the code in this folder (committed or not) to the droplet: upload,
# install, build in a fresh folder, swap it in, restart. The previous version
# stays in /srv/chef-sara/prev for a quick rollback (see DEPLOY.md).
#   deploy/deploy.sh            (SERVER defaults to the ssh alias "chef-sara")
set -euo pipefail
SERVER=${SERVER:-chef-sara}
cd "$(dirname "$0")/.."
tar -cz package.json package-lock.json vite.config.ts tsconfig.json src public db |
    ssh "$SERVER" 'set -e
        cd /srv/chef-sara
        rm -rf next && mkdir next && tar -xz -C next
        cd next && npm ci --no-audit --no-fund && npm run build && cd ..
        rm -rf prev; [ -d app ] && mv app prev; mv next app
        sudo systemctl restart chef-sara
        sleep 2; systemctl is-active chef-sara'
echo "Deployed. Check https://chef-sara.com"
