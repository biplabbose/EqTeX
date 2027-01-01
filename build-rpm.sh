#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p dist
top=$(mktemp -d)
trap 'rm -rf "$top"' EXIT
mkdir -p "$top/SOURCES/payload"
sh stage.sh "$top/SOURCES/payload"
rpmbuild -bb --define "_tmppath $top" --define "_dbpath $top/db" --define "_topdir $top" --define '_buildhost localhost' \
  --define '_rpmformat 4' --define '_binary_payload w6.gzdio' \
  --define '_source_filedigest_algorithm 8' --define '_binary_filedigest_algorithm 8' \
  --define '__os_install_post %{nil}' eqtex.spec
cp "$top/RPMS/noarch/eqtex-1.0.0-1.noarch.rpm" dist/eqtex_1.0.0.rpm
