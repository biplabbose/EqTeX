#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p dist
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
sh stage.sh "$stage"
mkdir -p "$stage/DEBIAN"
cat > "$stage/DEBIAN/control" <<'EOF'
Package: eqtex
Version: 1.0.0
Section: education
Priority: optional
Architecture: all
Maintainer: EqTeX contributors <noreply@users.noreply.github.com>
Depends: python3 (>= 3.8), python3-gi, python3-cairo, python3-gi-cairo, gir1.2-gtk-3.0, gir1.2-webkit2-4.1, gir1.2-rsvg-2.0, fonts-dejavu-extra, pandoc
Description: EqTeX - LaTeX editor for equations with native image clipboard
 Local MathJax rendering, symbol palettes, derivatives and integrals,
 matrix templates, LaTeX, MathML and Office Math copying, PNG/SVG/PDF exports,
 and local draft persistence.
EOF
# Installed-Size is the unpacked payload in KiB, excluding control data.
size=$(find "$stage/usr" -printf '%y %s\n' | awk '{n += ($1=="f" || $1=="l") ? int(($2+1023)/1024) : 1} END {print n}')
printf 'Installed-Size: %s\n' "$size" >> "$stage/DEBIAN/control"
dpkg-deb -Zgzip --root-owner-group --build "$stage" dist/eqtex_1.0.0.deb
