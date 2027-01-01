# EqTeX 1.0.0

EqTeX is a graphical LaTeX equation editor for Linux. Build equations with symbols and templates, type LaTeX directly, or click the rendered preview to edit the corresponding source. Rendering works offline using the bundled MathJax engine.

## Install

Download the appropriate installer from **Releases**. Open a terminal in the download folder.

**Ubuntu and Debian**

```sh
sudo apt install ./eqtex_1.0.0.deb
```

**Fedora**

```sh
sudo dnf install ./eqtex_1.0.0.rpm
```

The package manager may need an internet connection to install dependencies. The RPM uses Fedora package names. It has been inspected and tested at the file level on Ubuntu. Installation on Fedora still needs verification.

Open **EqTeX** from the applications menu or run `eqtex`.

## Try a fraction

1. Open the palette whose icon shows a fraction. Click the first template.
2. Type `x`, press **Tab**, then type `y`. The source now contains `\frac{x}{y}`.
3. Click the denominator in the preview. Type `2` to replace it.
4. Save a `.tex` file to edit the equation later.

See the [user guide](HELP.md) or choose **More options → Help** in the app.

## Tools

- Search the palettes by name or command with **Ctrl+K**. Type `\fr` and press **Tab** to insert a fraction.
- Press **Enter** to start another equation line. Align rows to the left, centre, right or by their first relation.
- Copy LaTeX, MathML, Office Math or an image. The receiving application determines how pasted equations are interpreted.
- Save PNG, SVG and PDF files. Adjust equation size, raster resolution, colours and transparency.

## LaTeX documents

EqTeX saves equation fragments. Place the fragment inside a maths environment in your document. For additional commands, put [eqtex.sty](eqtex.sty) beside the document and add `\usepackage{eqtex}` to its preamble. A full LaTeX distribution is optional and is not needed to run EqTeX.

## Build from source

The application uses Python 3, PyGObject, Cairo, GTK 3, WebKitGTK 4.1, librsvg, DejaVu fonts and Pandoc. With the runtime dependencies installed, run `python3 app.py` from the project directory.

| Package | Build tool | Command |
| --- | --- | --- |
| Debian | dpkg-deb | `sh build-deb.sh` |
| Fedora | rpmbuild | `sh build-rpm.sh` |

Both scripts place the installer in `dist/`. Run `python3 tests/check_release.py` in a desktop session with the runtime dependencies and psutil installed to check the main interface. Run `python3 tests/check_office.py` to check Office Math conversion.

## Development disclosure

EqTeX was created through **vibe coding with OpenAI Codex**. Codex generated and revised code and helped test the application in response to human instructions and feedback.

## Licence

EqTeX is distributed under the [MIT License](LICENSE). The bundled MathJax engine is distributed under the [Apache License 2.0](MATHJAX-LICENSE).
