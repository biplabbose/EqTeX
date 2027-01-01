"""Local Office Math conversion and editable SVG serialization."""
import base64
import io
import json
import shutil
import subprocess
import zipfile
import xml.etree.ElementTree as ET

SVG = 'http://www.w3.org/2000/svg'
MATH = 'http://www.w3.org/1998/Math/MathML'
OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/math'
ET.register_namespace('m', OFFICE)
ET.register_namespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')


def editable_svg(source):
    """Move transforms and inherited paint onto individual vector objects."""
    root = ET.fromstring(source)
    inherited = {'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap',
                 'stroke-dasharray', 'color', 'fill-rule', 'font-family', 'font-size',
                 'font-style', 'font-weight', 'text-anchor'}
    objects = []

    def visit(node, attrs, transform):
        props = {k: v for k, v in node.attrib.items() if not k.startswith('data-')}
        transform = (transform + ' ' + props.pop('transform', '')).strip()
        # Groups with effects (e.g. a clip or opacity) must stay intact.
        if node.tag == '{%s}g' % SVG and props.keys() <= inherited:
            for child in node:
                visit(child, {**attrs, **props}, transform)
            return
        node.attrib = {**attrs, **props}
        if transform:
            node.set('transform', transform)
        objects.append(node)

    for child in root:
        visit(child, {}, '')
    root[:] = objects
    root.attrib.pop('aria-hidden', None)
    root.attrib.pop('role', None)
    ET.register_namespace('', SVG)
    return ET.tostring(root, encoding='unicode')


M = '{' + OFFICE + '}'
X = '{' + MATH + '}'
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
SIDES = [('top', 'hideTop'), ('bottom', 'hideBot'), ('left', 'hideLeft'), ('right', 'hideRight')]
STRIKES = [('horizontalstrike', 'strikeH'), ('verticalstrike', 'strikeV'),
           ('updiagonalstrike', 'strikeBLTR'), ('downdiagonalstrike', 'strikeTLBR')]
LONG_ARROWS = dict(zip('⟵⟶⟷⟸⟹⟺⟼', '←→↔⇐⇒⇔↦'))


def _border(content, notation):
    marks = set(notation.split())
    if marks - {'box'} - {key for key, _ in SIDES + STRIKES}:
        raise ValueError('Unsupported Office enclosure. Copy as image to preserve it.')
    box = ET.Element(M+'borderBox')
    props = ET.SubElement(box, M+'borderBoxPr')
    for side, attr in SIDES:
        if 'box' not in marks and side not in marks:
            ET.SubElement(props, M+attr, {M+'val': '1'})
    for strike, attr in STRIKES:
        if strike in marks:
            ET.SubElement(props, M+attr, {M+'val': '1'})
    ET.SubElement(box, M+'e').extend(content)
    return [box]


def _paint(formula, attributes):
    import gi
    gi.require_version('Gdk','3.0')
    from gi.repository import Gdk
    for key, tag in [('mathcolor','color'), ('mathbackground','shd')]:
        if key not in attributes:
            continue
        rgb = Gdk.RGBA()
        if not rgb.parse(attributes[key]):
            raise ValueError('Unknown Office colour. Try Copy as image.')
        value = '%02X%02X%02X' % tuple(round(c*255) for c in (rgb.red,rgb.green,rgb.blue))
        for run in formula.iter(M+'r'):
            props = run.find(W+'rPr')
            if props is None:
                props = ET.Element(W+'rPr')
                run.insert(int(run.find(M+'rPr') is not None),props)
            if props.find(W+tag) is None:
                if tag=='color':
                    props.insert(0,ET.Element(W+tag,{W+'val':value}))
                else:
                    ET.SubElement(props,W+tag,{W+'val':'clear',W+'fill':value})


def _repair_operators(source, result):
    # Pandoc may normalise long arrows and use the operator's default limit layout.
    locations = {}
    for node in source.iter():
        if node.tag not in (X+'munder',X+'munderover',X+'msub',X+'msubsup') or not len(node):
            continue
        base = node[0]
        while len(base)==1 and base.tag in (X+'mrow',X+'mstyle'):
            base = base[0]
        if base.tag==X+'mo':
            locations.setdefault(base.text,[]).append('undOvr' if node.tag in (X+'munder',X+'munderover') else 'subSup')
    for props in result.iter(M+'naryPr'):
        ch = props.find(M+'chr')
        if ch is None: continue
        positions = locations.get(ch.get(M+'val'))
        if positions:
            loc = props.find(M+'limLoc')
            if loc is None:
                loc = ET.Element(M+'limLoc')
                props.insert(1,loc)
            loc.set(M+'val',positions.pop(0))
    # For set and logic operators Pandoc emits nested limits instead of nary.
    # Keep the original runs and move only the scripts requested at the side.
    for low in list(result.iter(M+'limLow')):
        base = low.find(M+'e')
        if base is None or len(base)!=1:
            continue
        upper = base.find(M+'limUpp')
        core = upper.find(M+'e') if upper is not None else base
        if core is None or len(core)!=1:
            continue
        symbol = core.findtext(M+'r/'+M+'t')
        if symbol not in ('⋂','⋃','⋁','⋀','⨆') or not locations.get(symbol):
            continue
        if locations[symbol].pop(0)!='subSup':
            continue
        sub = low.find(M+'lim')
        sup = upper.find(M+'lim') if upper is not None else None
        if sub is None or (upper is not None and sup is None):
            raise ValueError('Cannot preserve side limits. Try Copy as image.')
        low.clear()
        low.tag = M+('sSubSup' if sup is not None else 'sSub')
        low.append(core)
        sub.tag = M+'sub'
        low.append(sub)
        if sup is not None:
            sup.tag = M+'sup'
            low.append(sup)
    # Restore slanted inequalities normalised by Pandoc, including merged runs.
    forms={'⩽':'≤','⩾':'≥','≤':'≤','≥':'≥'}
    original=[el.text for el in source.iter(X+'mo') if el.text in forms]
    texts=[el for el in result.iter(M+'t') if el.text]
    actual=[c for el in texts for c in el.text if c in forms]
    if [forms[c] for c in original]==[forms[c] for c in actual]:
        symbols=iter(original)
        for el in texts:
            el.text=''.join(next(symbols) if c in forms else c for c in el.text)
    arrows = [el.text for el in source.iter(X+'mo') if el.text in LONG_ARROWS or el.text in LONG_ARROWS.values()]
    runs = [el for el in result.iter(M+'t') if el.text in LONG_ARROWS or el.text in LONG_ARROWS.values()]
    if len(arrows)==len(runs):
        for original,run in zip(arrows,runs):
            if LONG_ARROWS.get(original)==run.text: run.text=original


def _left_scripts(root):
    """Mark palette prescripts for conversion while retaining MathML for paste."""
    left=set()
    for parent in list(root.iter()):
        # Only merge siblings of a row, never slots of a fraction or a table.
        if parent.tag not in (X+'math', X+'mrow', X+'mstyle', X+'mtd'):
            continue
        for i in reversed(range(len(parent))):
            node=parent[i]
            if (node.tag==X+'mmultiscripts' and len(node)==4
                    and node[1].tag==X+'mprescripts'
                    and node[0].tag!=X+'none'):
                sub,sup=node[2:]
                if sub.tag==sup.tag==X+'none':
                    continue
                node.tag=X+('msup' if sub.tag==X+'none' else 'msub' if sup.tag==X+'none' else 'msubsup')
                node[1:]=[x for x in (sub,sup) if x.tag!=X+'none']
                left.add(node)
            elif (node.tag in (X+'msup',X+'msub') and len(node)==2
                    and node[0].tag==X+'mrow' and not len(node[0]) and i+1<len(parent)):
                # Accept both negative spacing and adjacent grouped bases.
                j=i+1
                gap=parent[j]
                if (gap.tag==X+'mstyle' and len(gap)==1 and gap[0].tag==X+'mspace'
                        and gap[0].get('width')=='-0.167em'):
                    j+=1
                if j<len(parent) and parent[j].tag in (X+'mrow',X+'mi',X+'mn'):
                    node[0]=parent[j]
                    del parent[i+1:j+1]
                    left.add(node)
    return left


def _prescript(eq):
    if len(eq)!=1 or eq[0].tag not in (M+'sSub', M+'sSup', M+'sSubSup'):
        raise ValueError('Could not convert the left script to Office Math.')
    node=ET.Element(M+'sPre')
    for role in ('sub','sup','e'):
        part=eq[0].find(M+role)
        node.append(part if part is not None else ET.Element(M+role))
    return [node]


def _columns(part,eq):
    # Pandoc can default both sides of an aligned expression to centre.
    tables=list(part.iter(X+'mtable'))
    matrices=list(eq.iter(M+'m'))
    if len(tables)!=len(matrices):
        return
    for table,matrix in zip(tables,matrices):
        align=table.get('columnalign','').split()
        if not align:
            continue
        pos=0
        for col in matrix.findall(M+'mPr/'+M+'mcs/'+M+'mc/'+M+'mcPr'):
            jc=col.find(M+'mcJc')
            value=align[min(pos,len(align)-1)]
            if jc is not None and value in ('left','right','center'):
                jc.set(M+'val',value)
            count=col.find(M+'count')
            pos+=int(count.get(M+'val','1')) if count is not None else 1


def _size(eq,attrs):
    # Office stores explicit text sizes in half points. Never set the
    # document's default size from the preview zoom.
    value=attrs.get('mathsize','')
    if not value.endswith('em'):
        return
    size=str(max(2,min(1638,round(float(value[:-2])*24))))
    for run in eq.iter(M+'r'):
        props=run.find(W+'rPr')
        if props is None:
            props=ET.Element(W+'rPr')
            run.insert(int(run.find(M+'rPr') is not None),props)
        if props.find(W+'sz') is None:
            at=next((i for i,c in enumerate(props) if c.tag==W+'shd'),len(props))
            props.insert(at,ET.Element(W+'sz',{W+'val':size}))


def office_formats(math):
    """Use one Pandoc invocation, then restore decorations in their original scope."""
    import secrets
    root=ET.fromstring(math)
    if root.tag!=X+'math':
        raise ValueError('Expected a MathML equation')
    for el in root.iter():
        if not el.tag.startswith(X) or el.tag==X+'mglyph':
            raise ValueError('Unsupported content in Office equation')
        for attr in list(el.attrib):
            if attr.split('}')[-1] in ('href','src','style') or attr.startswith('data-'):
                del el.attrib[attr]
    ET.register_namespace('',MATH)
    math=ET.tostring(root,encoding='unicode')
    prefix='EqTeX'+secrets.token_hex(8)
    parts=[]
    left=_left_scripts(root)
    # Replace decorated subexpressions with unique runs. Convert their contents
    # separately, deepest first, so nested structures remain editable.
    def split(parent):
        for child in list(parent):
            if child.tag==X+'mstyle' and not len(child) and not child.text:
                parent.remove(child)
        for i,child in enumerate(parent):
            split(child)
            if child not in left and child.tag!=X+'menclose' and not ('mathcolor' in child.attrib or 'mathbackground' in child.attrib or child.get('mathsize','').endswith('em')):
                continue
            token=prefix+str(len(parts))
            fragment=ET.Element(X+'math',{'display':'block'})
            notation='prescript' if child in left else None
            if child.tag==X+'menclose':
                notation=child.get('notation','longdiv')
                fragment.extend(child)
            else:
                fragment.append(child)
            parts.append((fragment,token,notation,child.attrib))
            placeholder=ET.Element(X+'mtext')
            placeholder.text=token
            parent[i]=placeholder
    split(root)
    parts.append((root,None,None,root.attrib))
    html=''.join('<p>'+ET.tostring(part,encoding='unicode')+'</p>' for part,*_ in parts)
    docx=subprocess.run(['pandoc','-f','html','-t','docx'],input=html.encode(),
                        capture_output=True,timeout=12,check=True)
    with zipfile.ZipFile(io.BytesIO(docx.stdout)) as doc:
        tree=ET.fromstring(doc.read('word/document.xml'))
    equations=tree.findall('.//'+M+'oMath')
    if len(equations)!=len(parts) or any(not len(eq) for eq in equations):
        raise ValueError('Cannot preserve Office notation. Try Copy as image.')
    pending={}
    for (part,token,notation,attrs),eq in zip(parts,equations):
        _repair_operators(part,eq)
        _columns(part,eq)
        if pending:
            for parent in list(eq.iter()):
                for idx in reversed(range(len(parent))):
                    run=parent[idx]
                    if run.tag==M+'r':
                        key=run.findtext(M+'t')
                        if key in pending: parent[idx:idx+1]=pending.pop(key)
        _paint(eq,attrs)
        _size(eq,attrs)
        if notation=='prescript': pending[token]=_prescript(eq)
        elif token: pending[token]=_border(eq,notation) if notation else list(eq)
    if pending:
        raise ValueError('Cannot preserve Office formatting. Try Copy as image.')
    return math,ET.tostring(equations[-1],encoding='unicode').strip()


# One hidden STA process per WSL session. Only JSON data travels on stdin.
WIN_COPY = r"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
while ($null -ne ($line = [Console]::In.ReadLine())) {
    $resources = @()
    try {
        $data = ConvertFrom-Json -InputObject $line
        $cb = New-Object System.Windows.Forms.DataObject
        if ($data.png) {
            $bytes = [Convert]::FromBase64String($data.png)
            $stream = [IO.MemoryStream]::new($bytes)
            $image = [Drawing.Image]::FromStream($stream)
            $bitmap = [Drawing.Bitmap]::new($image.Width,$image.Height,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
            $graphics = [Drawing.Graphics]::FromImage($bitmap)
            $resources = @($graphics,$bitmap,$image,$stream)
            $graphics.Clear([Drawing.Color]::White)
            $graphics.DrawImageUnscaled($image,0,0)
            $graphics.Flush()
            $graphics.Dispose()
            $stream.Position = 0
            $cb.SetData('PNG',$false,$stream)
            $cb.SetImage($bitmap)
            $expected = 'Bitmap'
        } else {
            $cb.SetText([string]$data.math)
            $utf16 = [Text.Encoding]::Unicode.GetBytes($data.math + [char]0)
            foreach ($format in @('MathML','MathML Presentation')) {
                $ms = [IO.MemoryStream]::new($utf16)
                $resources += $ms
                $cb.SetData($format,$false,$ms)
            }
            if ($data.omml) {
                $ms = [IO.MemoryStream]::new([Text.Encoding]::UTF8.GetBytes($data.omml + [char]0))
                $resources += $ms
                $cb.SetData('application/omml+xml',$false,$ms)
            }
            $expected = 'MathML'
        }
        [System.Windows.Forms.Clipboard]::SetDataObject($cb,$true,15,100)
        if (![System.Windows.Forms.Clipboard]::ContainsData($expected)) { throw 'Missing format' }
        [Console]::Out.WriteLine('OK')
    } catch {
        [Console]::Out.WriteLine('ERROR')
    } finally {
        foreach ($item in $resources) { $item.Dispose() }
        [Console]::Out.Flush()
    }
}
"""


class WindowsClipboard:
    def __init__(self):
        self.process = None

    def start(self):
        if self.process and self.process.poll() is None:
            return True
        exe = shutil.which('powershell.exe')
        if not exe:
            return False
        try:
            self.process = subprocess.Popen(
                [exe, '-NoLogo', '-NoProfile', '-NonInteractive', '-STA',
                 '-WindowStyle', 'Hidden', '-Command', WIN_COPY],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                bufsize=0)
            return True
        except OSError:
            return False

    def close(self):
        p,self.process=self.process,None
        if p:
            p.stdin.close()
            try:
                p.wait(timeout=0.4)
            except subprocess.TimeoutExpired:
                p.kill()
                p.wait()
            p.stdout.close()

    def send(self, payload):
        import os, select, time
        if not self.start():
            return False
        # ASCII avoids the legacy Windows console code page. Bound both pipe
        # directions so that a stalled interop connection cannot hang the app.
        pending=memoryview(json.dumps(payload,ensure_ascii=True).encode('ascii')+b'\n')
        end=time.monotonic()+8
        p=self.process
        try:
            while pending:
                if not select.select([], [p.stdin], [], max(0,end-time.monotonic()))[1]:
                    raise TimeoutError()
                pending=pending[os.write(p.stdin.fileno(),pending[:4096]):]
            if select.select([p.stdout], [], [], max(0,end-time.monotonic()))[0]:
                reply=os.read(p.stdout.fileno(),64).strip()
                if reply==b'OK':
                    return True
        except OSError:
            pass
        self.close()
        return False


bridge=WindowsClipboard()


def windows_copy(math=None,omml=None,png=None):
    if png is not None:
        return bridge.send({'png':base64.b64encode(png).decode('ascii')})
    return bridge.send({'math':math,'omml':omml})
