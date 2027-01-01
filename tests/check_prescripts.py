"""Check native OMML for grouped palette operands and single-letter examples."""
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from interchange import M, MATH, office_formats

for operand in ('<mi>X</mi>','<mrow><mi>X</mi></mrow>'):
    for kind,sub,sup in [('msup','','a'),('msub','a',''),('mmultiscripts','a','b')]:
        if kind=='mmultiscripts':
            body=f'<mmultiscripts>{operand}<mprescripts/><mi>a</mi><mi>b</mi></mmultiscripts>'
        else:
            body=(f'<{kind}><mrow/><mi>a</mi></{kind}>'
                  f'<mstyle scriptlevel="0"><mspace width="-0.167em"/></mstyle>{operand}')
        math,xml=office_formats(f'<math xmlns="{MATH}">{body}</math>')
        assert kind in math
        node=ET.fromstring(xml).find(M+'sPre')
        assert node is not None
        for role,value in [('e','X'),('sub',sub),('sup',sup)]:
            assert ''.join(node.find(M+role).itertext())==value
print('All six Office prescript cases passed.')
