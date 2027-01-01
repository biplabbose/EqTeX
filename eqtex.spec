Name:           eqtex
Version:        1.0.0
Release:        1
Summary:        Graphical offline LaTeX equation editor
License:        MIT AND Apache-2.0
BuildArch:      noarch
Requires:       python3 >= 3.8
Requires:       python3-gobject
Requires:       python3-cairo
Requires:       gtk3
Requires:       webkit2gtk4.1
Requires:       librsvg2
Requires:       dejavu-sans-fonts
Requires:       /usr/bin/pandoc
AutoReqProv:    no
%global debug_package %{nil}

%description
EqTeX provides symbol palettes, editable LaTeX source, an interactive
MathJax preview, Office Math conversion and PNG, SVG and PDF export.

%install
cp -a "%{_sourcedir}/payload/usr" "%{buildroot}/"

%files
%defattr(-,root,root,-)
/usr/bin/eqtex
/usr/bin/eqtex-editor
/usr/share/eqtex
/usr/share/doc/eqtex
/usr/share/applications/eqtex.desktop
/usr/share/icons/hicolor/scalable/apps/eqtex.svg
