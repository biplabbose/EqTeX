# EqTeX Help

EqTeX creates an equation from instructions called *LaTeX source code*. Click symbols and templates to insert the code, or type it yourself. The lower part of the window shows the formatted equation. You can click an item in this preview to find and edit its code.

**Hover over a button to see its name or function.** 


### 1. Parts of the EqTeX window

- **Top toolbar** — The row of buttons beside the EqTeX logo lets you open or save a `.tex` file, undo or redo an edit, and clear the equation. The magnifying glass opens **Search palettes**. The three dots open **More options**, where you’ll find **About EqTeX** and **Help**.
- **Palettes** — A palette is a group of related symbols or templates. Click a button below the toolbar to open one. Hover over an item to inspect it. **Click the item to insert its LaTeX code at the cursor in the LaTeX source area.** Click outside the palette or press `Esc` to close it.
- **LaTeX source** — The upper area, below the palettes, contains the editable code. The blinking cursor shows where you’ll type. If any code is highlighted, typing replaces it.
- **Equation preview** — The lower area shows the rendered equation and updates as you edit the code.
- **Between the two areas** — The buttons remove equation line breaks or copy LaTeX, MathML or Office Math. **Equation size** changes the size of the preview and exported graphics. Drag the small horizontal handle to resize the two areas. Double-click it to reset their heights.
- **Below the preview** — The status line reports errors and copy results. The bottom controls let you copy a picture, save a PNG, PDF or SVG file, and set image scale and transparency.

### 2. Creating an equation

A **symbol** inserts one mathematical item. For example, open the **Greek letters** palette (α) and click $\beta$. EqTeX inserts `\beta` in the source and displays $\beta$ in the preview.

A **template** inserts the structure of an expression, such as a fraction or a square root. The letters on its button illustrate the layout. You fill in the empty positions, called **placeholders** represented by `{}` in the source.

#### Example — a fraction with a square root in the denominator

To create $\frac{x}{\sqrt{y}}$, start with an empty source area.

1. Click the **Fractions** button (a above b, separated by a bar). Click the first template, **Stacked fraction — automatic size**. EqTeX inserts `\frac{}{}`. In the preview, a grey square appears above the fraction bar and another below it.
2. The cursor is inside the first pair of braces. Type `x`. The source now reads `\frac{x}{}`.
3. Press `Tab` to move the cursor to the denominator, inside the second pair of braces.
4. Click the **Roots** button (√a), then click **Square root** template. The source becomes `\frac{x}{\sqrt{}}`.
5. Type `y` inside the empty braces. The completed source is `\frac{x}{\sqrt{y}}`.

Press `Tab` to move to the next empty placeholder or out of a completed group. Press `Shift+Tab` to return to an earlier empty placeholder. You can also click a grey square in the preview to place the cursor in the corresponding empty position in the source.

#### Equations on several lines

Type `x=2`, press `Enter`, then type `x+3=5`. The preview shows two equation lines. 

The four alignment buttons are beside the **LaTeX source** heading. From left to right they are **Align left**, **Align centre**, **Align right** and **Align by relation**. Click the fourth button to line up the two equals signs. It uses the first recognised relation in each row, such as =, ≤ or ≠, outside nested expressions.

To join equation lines, click **Remove line breaks** below the source area.

### 3. Editing from the preview

Move the pointer over the equation in the preview. Click a highlighted item to select its code in **LaTeX source**. Check what is selected before typing. A click can select a single letter, a command or a whole expression.

- **Replace a letter.** In $x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}$, click the `c` under the square root. EqTeX selects `c` in the source. Type `p` to replace it.
- **Fill an empty position.** Click the grey square below a fraction bar. The cursor moves inside the denominator braces in the source. Type the denominator there.
- **Select a larger expression.** Click the `b` in `b^2`, then press `Ctrl+↑` to expand the selection. Press it again to select a larger enclosing expression. Each press of `Ctrl+↓` reverses one expansion.
- **Select a whole fraction.** Click its fraction bar. Check the selected code before pressing `Delete`.

If you cannot select the part you want, edit its code directly in **LaTeX source**. 

### 4. Copying, pasting and saving

The copy and save buttons act on the **whole equation**, even when only part of the source is selected. Check the preview for empty grey squares before copying. The squares do not appear in exported pictures.

**Below the source area**

- **Copy LaTeX** copies editable code. In a LaTeX document, paste it inside a maths environment. In a maths-enabled Markdown editor, use the delimiters it supports, such as `$x^2$` for an inline equation. In a word processor that accepts LaTeX, insert an equation, select LaTeX input if required, then paste and convert the code. Pasting into ordinary text may display the code itself.
- **Copy MathML** copies mathematical markup. Paste it into the HTML source of a web page or into an editor that accepts MathML.
- **Copy as OMML** prepares an editable Office equation using Office Math Markup Language. When using EqTeX through WSL, wait for the Windows clipboard confirmation, then paste into Word or PowerPoint. Check the result, especially alignment and sizes. Office may change the formatting.

**Below the preview**

- **Copy as image** copies a picture. Paste it into a document or slide when you want to preserve the appearance. You cannot edit the picture as an equation.
- **Save as PNG**, **Save as SVG** and **Save as PDF** create separate files. Choose PNG for a bitmap image, SVG for scalable graphics or PDF for printing. Choose a file name and location, then click **Save**.

**On the top toolbar**

Use **Save .tex file** to keep the editable equation code. Use **Open .tex file** to reopen it in EqTeX. The file contains the equation source, without a complete LaTeX document around it.

### 5. Finding a symbol or template

Place the cursor where you want to insert the item. Click the magnifying glass (**Search palettes**) or press `Ctrl+K`. Type part of a name, such as `cube root`, or a LaTeX command. Click a result to insert its code. Fill in any placeholders.

### 6. Completing a LaTeX command

In **LaTeX source**, type `\fr`. When the suggestions appear, press `Tab` to accept `\frac{}{}`. You can also click a suggestion or use `↑` and `↓` to highlight one and press `Tab` to insert it. Press `Esc` to dismiss the list.

### 7. Size, colours and backgrounds

- **Equation size** starts at 28 pixels each time EqTeX opens. It changes the preview and graphics. It does not set the font size of an editable equation pasted into a document.
- **Size** is a palette. Select part of the source and choose a size to add a LaTeX size command to that part.
- **Image scale** affects PNG files and copied pictures. At 2×, both the width and height in pixels double. Select **Transparent** to remove the white canvas.
- **Colors** changes the colour of the selected expression. Select its code, click the artist’s palette button and choose a colour.
- **Backgrounds** adds a background to the selected expression. Select its code, click the diagonally divided square and choose a template. In `\bbox[yellow]{x+1}`, change `yellow` to `green` to make the background green.
