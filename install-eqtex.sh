#!/bin/sh
# Optional interactive front end for local Ubuntu/Debian installs.
set -eu
cd "$(dirname "$0")"
deb=./eqtex_1.0.0.deb
test -f "$deb" || { echo "Place $deb beside this script." >&2; exit 1; }
test "$(dpkg-deb -f "$deb" Package)" = eqtex || exit 1
size=$(dpkg-deb -f "$deb" Installed-Size)
printf 'EqTeX %s\n' "$(dpkg-deb -f "$deb" Version)"
awk -v size="$size" 'BEGIN {printf "Unpacked application size   %.1f MiB\n", size/1024}'
printf 'Required packages\n%s\n\n' "$(dpkg-deb -f "$deb" Depends)"
printf 'APT installation plan\n'
apt-get --simulate --no-remove install "$deb"
printf '\nInstall this local EqTeX package? [y/N] '
read -r answer || exit 0
case "$answer" in y|Y|yes|Yes|YES) ;; *) echo 'Installation cancelled.';exit 0;; esac
sudo apt --no-remove install "$deb"
