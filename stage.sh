#!/bin/sh
set -eu
cd "$(dirname "$0")"
stage=${1:?Pass an empty staging directory}
mkdir -p "$stage/usr/share/eqtex" "$stage/usr/bin" "$stage/usr/share/applications" "$stage/usr/share/icons/hicolor/scalable/apps" "$stage/usr/share/doc/eqtex"
cp app.py interchange.py "$stage/usr/share/eqtex/"
cp -r assets "$stage/usr/share/eqtex/"
cp README.md HELP.md LICENSE MATHJAX-LICENSE eqtex.sty "$stage/usr/share/doc/eqtex/"
cat > "$stage/usr/bin/eqtex" <<'EOF'
#!/bin/sh
exec /usr/bin/python3 /usr/share/eqtex/app.py "$@"
EOF
chmod 755 "$stage/usr/bin/eqtex"
ln -s eqtex "$stage/usr/bin/eqtex-editor"
cat > "$stage/usr/share/applications/eqtex.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=EqTeX
Comment=EqTeX - LaTeX editor for equations
Exec=eqtex
Icon=eqtex
Terminal=false
Categories=Education;Math;
Keywords=LaTeX;equation;math;formula;
StartupNotify=true
StartupWMClass=EqTeX
EOF
cp assets/eqtex.svg "$stage/usr/share/icons/hicolor/scalable/apps/eqtex.svg"
find "$stage" -type d -exec chmod 755 {} +
find "$stage/usr/share" -type f -exec chmod 644 {} +
