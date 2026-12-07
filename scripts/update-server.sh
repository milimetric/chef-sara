#!/usr/bin/env bash
# Weekly droplet upkeep, run from your computer: install all package updates
# (including Node, Caddy and PostgreSQL, which automatic updates skip), restart
# the app on the new Node, and say whether the droplet wants a reboot.
#   scripts/update-server.sh          (SERVER defaults to the ssh alias "chef-sara")
# Asks for deploy's sudo password once.
set -euo pipefail
SERVER=${SERVER:-chef-sara}

ssh -t "$SERVER" 'set -e
    sudo apt-get update
    sudo DEBIAN_FRONTEND=noninteractive apt-get -y upgrade
    sudo apt-get -y autoremove
    sudo systemctl restart chef-sara
    sleep 2
    echo
    echo "app: $(systemctl is-active chef-sara), node $(node --version), $(caddy version | cut -d" " -f1) caddy, $(psql --version | cut -d" " -f3) postgres"
    if [ -f /var/run/reboot-required ]; then
        echo "A reboot is needed (kernel or system libraries): ssh -t chef-sara sudo reboot"
        cat /var/run/reboot-required.pkgs 2>/dev/null | sed "s/^/    /"
    else
        echo "No reboot needed."
    fi'

curl -fsS -o /dev/null https://chef-sara.com/ && echo "https://chef-sara.com answers." || echo "https://chef-sara.com is NOT answering: ssh $SERVER journalctl -u chef-sara -n 50"
