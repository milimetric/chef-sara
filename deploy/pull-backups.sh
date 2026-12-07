#!/usr/bin/env bash
# Copy the droplet's nightly dumps to backups/ here (gitignored), so they
# survive losing the droplet. Run it every so often, or from cron.
set -euo pipefail
SERVER=${SERVER:-chef-sara}
cd "$(dirname "$0")/.."
mkdir -p backups
rsync -av "$SERVER:/var/backups/chef-sara/" backups/
