import sys,tempfile,os,json,time,psutil,traceback
from pathlib import Path
tmp=tempfile.TemporaryDirectory(prefix='eqtex-user-')
os.environ.update(XDG_DATA_HOME=tmp.name,XDG_CACHE_HOME=tmp.name,XDG_CONFIG_HOME=tmp.name)
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
import app,interchange
from gi.repository import GLib,Gtk
root=Path(__file__).resolve().parent
name='palette_fixes'
start=time.monotonic()
report={'suite':name,'events':[],'samples':[],'passed':False}
label=''
def log(m):
 report['events'].append(m)
def measure(n):
 ps=[psutil.Process()]+psutil.Process().children(recursive=True)
 mem=sum(p.memory_info().rss for p in ps if p.is_running())/2**20
 sample=[n,round(time.monotonic()-start,2),round(mem,1)]
 report['samples'].append(sample);print(sample,flush=True)
 if psutil.virtual_memory().available<1000*2**20 or mem>1750:
  log('Stopped for memory');Gtk.main_quit()
class Test(app.Editor):
 def message(self,manager,result):
  global label
  m=json.loads(result.get_js_value().to_string());op=m['op']
  if op=='state':return super().message(manager,result)
  if op=='tick':measure(m['n'])
  elif op=='label':label=m['label']
  elif op=='data':log(m['v'])
  elif op in ('office','copy','image','export','save','open'):
   record={'action':op,'label':label,'type':m.get('kind',m.get('format'))}
   record['markerLeak']=any(w in str(m) for w in ('25A1','□','data-empty-field','selectionMark','fieldMark'))
   try:
    if op=='office':
     math,xml=app.office_formats(m['math']);record.update(math=math[:350],xml=xml[:350])
    elif op in ('image','export'):
     if m['kind'] if op=='export' else False:
      path=Path(tmp.name)/('test.'+m['kind'])
      app.export_svg(m['svg'],m['kind'],str(path),m['scale']);record['bytes']=path.stat().st_size
     else:
      pix=app.export_svg(m['svg'],'png',scale=1);record.update(visible=bool(any(pix.get_pixels()[3::4])),size=[pix.get_width(),pix.get_height()])
    else:record['text']=m.get('text','')[:300]
   except Exception as exc:record['error']=str(exc)
   log(record)
  elif op in ('done','fail'):
   report.update(m);report['passed']=op=='done';measure('end');GLib.timeout_add(350,Gtk.main_quit)
e=Test();e.window.set_title('EqTeX 1.0.0 — isolated '+name)
e.web.connect('web-process-terminated',lambda w,r:(log(str(r)),Gtk.main_quit()))
def begin():
 if not e.restored:return True
 e.js("if(window.appReady&&!window.loadingTest){window.loadingTest=true;"+(root/'common.js').read_text()+(root/(name+'.js')).read_text()+"}catch(err){native('fail',{error:String(err),stack:err.stack})}})()}")
 return not report['passed']
GLib.timeout_add(700,begin);GLib.timeout_add_seconds(395,Gtk.main_quit);Gtk.main()
if e.draft.exists():report['finalDraft']=json.loads(e.draft.read_text())['code'][:120]
(Path(tmp.name)/(name+'.json')).write_text(json.dumps(report,indent=2,ensure_ascii=False))
print({k:v for k,v in report.items() if k not in ('events','samples')})
assert report['passed'] and not report['failures']
if name=='slots':
 assert report['total']>0 and report['total']==report['found']==report['clicked']
else:
 assert report['n']>0 and not report['failed']
 assert all(isinstance(e,dict) and not e.get('error') and not e.get('markerLeak') for e in report['events'])
