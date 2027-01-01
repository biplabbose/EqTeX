import sys,os,tempfile,json
from pathlib import Path
tmp=tempfile.TemporaryDirectory(prefix='eqtex-isolated-')
os.environ.update(XDG_DATA_HOME=tmp.name,XDG_CONFIG_HOME=tmp.name,XDG_CACHE_HOME=tmp.name)
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
import app
from gi.repository import Gdk,GLib,Gtk
todo=[('control',r'\frac{x}{a+b}','b'),('user-x',r'\iint\nolimits_{x} {z}=\left( \forall \gamma  \right)','x'),('user-z',r'\iint\nolimits_{x} {z}=\left( \forall \gamma  \right)','z'),('wrong-field',r'\sqrt[\frac{1}{2}]{\frac{3}{4}}','3'),('wrong-power',r'x_{\frac{c}{d}}^{\frac{a}{b}}','a'),('integral-upper',r'\int_0^1 x^2\,dx','1'),('integral-lower',r'\int_0^1 x^2\,dx','0'),('script-upper',r'x_1^2','2')]
results=[]
class Test(app.Editor):
 def message(self,m,r):
  msg=json.loads(r.get_js_value().to_string())
  if msg['op']=='point':
   results.append(dict(case=todo[0],**msg))
   GLib.timeout_add(100,press)
  if msg['op']=='selection':
   results[-1].update(msg);print(results[-1],flush=True)
   self.web.get_snapshot(app.WebKit2.SnapshotRegion.VISIBLE,app.WebKit2.SnapshotOptions.NONE,None,snap)
def move(kind):
 w=editor.web;point=results[-1];evt=Gdk.Event.new(kind)
 evt.window=w.get_window();evt.send_event=True;evt.time=(GLib.get_monotonic_time()//1000)%2**32
 evt.x=point['x'];evt.y=point['y'];evt.set_device(w.get_display().get_default_seat().get_pointer())
 if kind!=Gdk.EventType.MOTION_NOTIFY:evt.button=1
 if kind==Gdk.EventType.BUTTON_RELEASE:evt.state=Gdk.ModifierType.BUTTON1_MASK
 w.event(evt)
def press():
 move(Gdk.EventType.MOTION_NOTIFY)
 GLib.timeout_add(100,down)
def down():
 move(Gdk.EventType.BUTTON_PRESS);GLib.timeout_add(80,up)
def up():
 move(Gdk.EventType.BUTTON_RELEASE)
 GLib.timeout_add(220,inspect)
def inspect():
 editor.js("setTimeout(()=>{const selected=code.value.slice(code.selectionStart,code.selectionEnd);const focus=document.activeElement.id;const pos=[code.selectionStart,code.selectionEnd];const before=code.value;if(focus==='code'&&selected)document.execCommand('insertText',false,'Q');native('selection',{trace:window.trace,selected,focus,pos,after:code.value})},120)")
def snap(w,r):
 name,_,_=todo.pop(0)
 w.get_snapshot_finish(r).write_to_png(str(Path(tmp.name)/(name+'.png')))
 if todo:GLib.timeout_add(160,start)
 else:Gtk.main_quit()
editor=Test()
def start():
 if not editor.restored:return True
 name,src,term=todo[0]
 editor.js("""(async()=>{
 $('size').value=48;setCode(%s);code.setSelectionRange(0,0);await render();
 const img=previewPane.firstElementChild;await img.decode();
 window.trace=[];code.onselect=()=>trace.push(['range',code.selectionStart,code.selectionEnd]);
 
 for(const type of ['mousedown','mouseup','click'])img.addEventListener(type,e=>window.trace.push([e.type,e.clientX,e.clientY,code.selectionStart,code.selectionEnd]));
 const svg=document.importNode(new DOMParser().parseFromString(svgText,'image/svg+xml').documentElement,true);
 svg.style.cssText='position:fixed;left:0;top:0;visibility:hidden';
 document.body.append(svg);
 const box=svg.getBoundingClientRect(),b=img.getBoundingClientRect();
 const el=[...svg.querySelectorAll('g[data-mml-node="mi"],g[data-mml-node="mn"]')].find(g=>[...g.querySelectorAll('[data-c]')].map(p=>String.fromCodePoint(parseInt(p.dataset.c,16))).join('').normalize('NFKC')===%s);
 const r=el.getBoundingClientRect();svg.remove();
 native('point',{x:b.x+r.x+r.width/2-box.x,y:b.y+r.y+r.height/2-box.y});
 })()"""%(json.dumps(src),json.dumps(term)))
 return False
GLib.timeout_add(1600,start);GLib.timeout_add_seconds(30,Gtk.main_quit);Gtk.main()
assert [r['selected'] for r in results]==['a+b','x','z','3','a','1','0','2']
assert not todo
for r in results:
 src=r['case'][1]
 i=src.index('{a}')+1 if r['case'][0]=='wrong-power' else src.index(r['selected'])
 assert r['after']==src[:i]+'Q'+src[i+len(r['selected']):]
