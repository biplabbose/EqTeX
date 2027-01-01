# EqTeX 1.0.0

EqTeX is a graphical LaTeX equation editor. Build equations with ready-made templates and mathematical symbols. Edit the LaTeX code directly or click part of the equation in the preview to select its source. EqTeX renders equations offline using MathJax.

Copy equations as LaTeX, MathML, Office Math (OMML) or images for use in documents and presentations. Save editable LaTeX files or export equations as PNG, SVG or PDF files.

## Install

Currently, EqTeX is available only for Linux. On Windows, you can run EqTeX through the Windows Subsystem for Linux (WSL).

Download the installer for your Linux distribution from **Releases**. Open a terminal in the download folder and run the appropriate command below.

**Ubuntu and Debian**

```sh
sudo apt install ./eqtex_1.0.0.deb
```

**Fedora**

```sh
sudo dnf install ./eqtex_1.0.0.rpm
```

The package manager may need an internet connection to install dependencies. The RPM package was checked on Ubuntu. Installation on Fedora has not yet been tested.

Open **EqTeX** from the applications menu or run `eqtex`.

## Try a fraction

Hover over a button to see its name or function.

1. Start with an empty **LaTeX source** area. If an equation is already open, save it if needed, then click **Clear equation**.
2. Click the **Fractions** button (a above b with a bar between them). Click the first template.
3. EqTeX inserts `\frac{}{}` in the source. Each pair of braces marks an empty position, or *placeholder*. The preview shows a grey square above the fraction bar and another below it.
4. The cursor is in the first placeholder. Type `x`, press **Tab** to move to the denominator, then type `y`. The source now reads `\frac{x}{y}`, and the preview shows $\frac{x}{y}$.
5. Click the `y` in the preview. EqTeX selects the corresponding `y` in the source. Type `2` to replace it.
6. Click **Save .tex file** on the top toolbar to save the equation for later editing.

See the [user guide](HELP.md) or choose **More options → Help** in the app.

## Tools

- Search the palettes by name or command with **Ctrl+K**. In **LaTeX source**, type `\fr` and press **Tab** to insert a fraction.
- Press **Enter** to start another equation line. Align rows to the left, centre, right or by their first relation.
- Copy LaTeX, MathML, Office Math or an image. The receiving application determines how pasted equations are interpreted.
- Save PNG, SVG and PDF files. Adjust equation size, raster resolution, colours and transparency.

## Using equations in other applications

**Microsoft Word**

If you run EqTeX through Windows Subsystem for Linux (WSL), click **Copy as OMML**. Wait for the Windows clipboard confirmation, then press `Ctrl+V` in Word. Alternatively, click **Copy LaTeX** in EqTeX. In Word, choose **Insert → Equation**, select **LaTeX** as the input format, paste the code and choose **Convert → Professional**.

**Microsoft PowerPoint**

When using EqTeX through WSL, click **Copy as OMML** and wait for the Windows clipboard confirmation. Press `Ctrl+V` on the slide to paste an editable equation. If the formatting changes, try **Copy as image**.

**ONLYOFFICE**

Click **Copy LaTeX** in EqTeX. In ONLYOFFICE Document Editor, choose **Insert → Equation**, select **LaTeX** in **Equation Settings** and paste the code. If the code remains visible, select **Professional**.

**Markdown**

Click **Copy LaTeX**. In a Markdown editor that supports dollar-sign maths delimiters, paste the code between single dollar signs (`$...$`) for an inline equation or double dollar signs (`$$...$$`) for an equation on its own line.

**HTML**

Click **Copy MathML** and paste the markup into the HTML source inside the `<body>` element. Open the page in a browser that supports MathML to see the equation.

**LaTeX**

Click **Copy LaTeX** and paste the code inside `\(...\)` for an inline equation or `\[...\]` for an equation on its own line. For numbered equations, use the `equation` environment. Some templates require additional LaTeX packages.

**Images**

Click **Copy as image** and paste the picture into a document or presentation. You can also save the equation as a PNG, SVG or PDF file. Keep a separate `.tex` file if you want to edit the equation later in EqTeX.

## Build from source

The application uses Python 3.8 or later, PyGObject, Cairo, GTK 3, WebKitGTK 4.1, librsvg, DejaVu fonts and Pandoc. With the runtime dependencies installed, run `python3 app.py` from the project directory.

| Package | Build tool | Command |
| --- | --- | --- |
| Debian | dpkg-deb | `sh build-deb.sh` |
| Fedora | rpmbuild | `sh build-rpm.sh` |

Both scripts place the installer in `dist/`. Run `python3 tests/check_release.py` in a desktop session with the runtime dependencies and psutil installed to check the main interface. Run `python3 tests/check_office.py` to check Office Math conversion.

## Development disclosure

EqTeX was created through **vibe coding with OpenAI Codex**. Codex generated and revised code and helped test the application in response to human instructions and feedback.

## Licence

EqTeX is distributed under the [MIT License](LICENSE). The bundled MathJax engine is distributed under the [Apache License 2.0](MATHJAX-LICENSE).
