"""Test Office XML fidelity without installing a Windows clipboard provider."""
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from interchange import office_formats,MATH,M,W

def convert(body):
    _,omml=office_formats(f'<math xmlns="{MATH}" display="block">{body}</math>')
    return ET.fromstring(omml)

eq=convert('<mtable columnalign="right left">'+
           '<mtr><mtd><mi>x</mi></mtd><mtd><mo>=</mo><mn>1</mn></mtd></mtr>'*2+
           '</mtable>')
assert [el.get(M+'val') for el in eq.iter(M+'mcJc')]==['right','left']
for size in [.5,.85,1,1.2,1.44,1.73,2.49]:
    eq=convert(f'<mi>a</mi><mo>+</mo><mstyle mathsize="{size}em"><mi>b</mi></mstyle>')
    assert [el.get(W+'val') for el in eq.iter(W+'sz')]==[str(round(24*size))]
for tag in ('msup','msub'):
    eq=convert(f'<{tag}><mrow/><mi>x</mi></{tag}><mrow><mi>C</mi></mrow>')
    assert eq.find(M+'sPre') is not None
assert convert('<mstyle mathcolor="red"/><mi>x</mi>').findtext(M+'r/'+M+'t')=='x'
print('Office conversion checks passed')
