#!/usr/bin/python3
"""EqTeX: local GTK/WebKit equation editor."""
import json, os, sys, tempfile, fcntl
from pathlib import Path
import gi
for name,version in [('Gtk','3.0'),('WebKit2','4.1'),('Rsvg','2.0')]: gi.require_version(name,version)
from gi.repository import Gtk, Gdk, WebKit2, GLib, Rsvg
import cairo
from interchange import editable_svg, office_formats, windows_copy, bridge
gi.require_foreign("cairo")
# Match the desktop-file ID on Wayland and the window class on X11.
GLib.set_prgname('eqtex')
GLib.set_application_name('EqTeX')
Gtk.Window.set_default_icon_name('eqtex')
BASE=Path(__file__).resolve().parent
DATA=Path(os.environ.get('XDG_DATA_HOME',str(Path.home()/'.local/share')))/'eqtex'

def check_size(handle,kind,scale):
    ok,w,h=handle.get_intrinsic_size_in_pixels()
    if not ok or not 0<w<=20000 or not 0<h<=20000: raise ValueError('Equation exceeds 20,000 pixels. Reduce Equation size or split the equation.')
    if kind not in ('pdf','svg') and w*h*scale*scale>24000000: raise ValueError('Image too large; reduce equation size or image scale')
    return w,h

def export_svg(svg, kind, destination=None, scale=2):
    handle=Rsvg.Handle.new_from_data(svg.encode())
    w,h=check_size(handle,kind,scale)
    if kind=='svg':Path(destination).write_text(editable_svg(svg),encoding='utf-8');return
    factor=0.75 if kind=='pdf' else scale
    surface=cairo.PDFSurface(str(destination),w*factor,h*factor) if kind=='pdf' else cairo.ImageSurface(cairo.FORMAT_ARGB32,int(w*factor+0.5),int(h*factor+0.5))
    ctx=cairo.Context(surface);ctx.scale(factor,factor)
    if 'data-background="white"' in svg:
        ctx.set_source_rgb(1,1,1)
        ctx.paint()
    rect=Rsvg.Rectangle();rect.x=0;rect.y=0;rect.width=w;rect.height=h
    handle.render_document(ctx,rect)
    if kind=='pdf':ctx.show_page();surface.finish();return
    if destination:surface.write_to_png(str(destination))
    return Gdk.pixbuf_get_from_surface(surface,0,0,surface.get_width(),surface.get_height())

def reserve_draft():
    # Lock a stable file, not the JSON inode that is replaced on every save.
    DATA.mkdir(parents=True,exist_ok=True)
    slot=1
    while True:
        name='state' if slot==1 else 'state-'+str(slot)
        lock=(DATA/(name+'.lock')).open('a')
        try:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            return DATA/(name+'.json'),lock
        except BlockingIOError:
            lock.close()
            slot+=1


class Editor:
 def __init__(self):
    self.restored=False
    self.draft,self.draft_lock=reserve_draft()
    try:self.state=json.loads(self.draft.read_text())
    except (OSError,ValueError):self.state={}
    self.window=Gtk.Window(title='EqTeX - LaTeX editor for equations')
    self.wsl=bool(os.environ.get('WSL_DISTRO_NAME') or 'microsoft' in os.uname().release.lower())
    if self.wsl:
      self.setup_wsl()
      bridge.start()
      self.window.connect('destroy',lambda *_:bridge.close())
    display=self.window.get_display()
    monitor=display.get_primary_monitor() or display.get_monitor(0)
    area=monitor.get_workarea()
    # Wayland may report the whole screen, including the panel and dock.
    # Reserve room for window decorations and any unreported desktop bars.
    height=min(area.height-64,monitor.get_geometry().height-168)
    self.window.set_default_size(min(1120,max(1,area.width-48)),min(860,max(1,height)))
    if height<650:
      self.window.maximize()
    self.window.set_wmclass('eqtex', 'EqTeX')
    self.window.set_icon_name('eqtex')
    # Also supply pixels for desktops without an updated icon-theme cache.
    self.window.set_icon_from_file(str(BASE/'assets/eqtex.svg'))
    self.window.connect('destroy',lambda *_:self.draft_lock.close())
    self.window.connect('destroy',Gtk.main_quit)
    manager=WebKit2.UserContentManager();manager.register_script_message_handler('native');manager.connect('script-message-received::native',self.message)
    self.web=WebKit2.WebView.new_with_user_content_manager(manager)
    # Avoid WebKit graphics teardown crashes on exit. Scope this to our view.
    settings=self.web.get_settings()
    settings.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
    settings.set_enable_write_console_messages_to_stdout(True)
    self.web.connect('decide-policy',self.policy)
    self.web.connect('load-changed',self.loaded)
    self.window.add(self.web);self.web.load_uri((BASE/'assets/index.html').as_uri());self.window.show_all()
 def setup_wsl(self):
    bar=Gtk.HeaderBar(title=self.window.get_title(),show_close_button=False)
    self.window.set_titlebar(bar)
    def control(icon,label,action):
      b=Gtk.Button.new_from_icon_name(icon,Gtk.IconSize.BUTTON)
      b.get_accessible().set_name(label)
      b.connect('clicked',lambda _:action())
      bar.pack_end(b)
      return b
    control('window-close-symbolic','Close',self.window.close)
    toggle=control('window-maximize-symbolic','Maximize',
      lambda:self.window.unmaximize() if self.window.is_maximized() else self.window.maximize())
    def changed(window,event):
      maximized=bool(event.new_window_state & Gdk.WindowState.MAXIMIZED)
      toggle.set_image(Gtk.Image.new_from_icon_name(
        'window-restore-symbolic' if maximized else 'window-maximize-symbolic',Gtk.IconSize.BUTTON))
      toggle.get_accessible().set_name('Restore' if maximized else 'Maximize')
    self.window.connect('window-state-event',changed)
    control('window-minimize-symbolic','Minimize',self.window.iconify)

 def compact_save(self,title,ext):
    dlg=Gtk.Dialog(title=title,transient_for=self.window,modal=True,destroy_with_parent=True)
    dlg.add_buttons('Cancel',Gtk.ResponseType.CANCEL,'Save',Gtk.ResponseType.OK)
    dlg.set_default_response(Gtk.ResponseType.OK)
    dlg.set_resizable(False)
    panel=dlg.get_content_area()
    panel.set_border_width(12);panel.set_spacing(6)
    name=Gtk.Entry(text='equation.'+ext,activates_default=True,width_chars=30)
    folder=Gtk.FileChooserButton(title='Choose folder',action=Gtk.FileChooserAction.SELECT_FOLDER)
    folder.set_width_chars(24)
    folder.set_filename(str(getattr(self,'save_folder',Path.home())))
    for label,widget in [('File name',name),('Folder',folder)]:
      panel.pack_start(Gtk.Label(label=label,xalign=0),False,False,0)
      panel.pack_start(widget,False,False,0)
    error=Gtk.Label(xalign=0)
    panel.pack_start(error,False,False,0)
    dlg.show_all();name.grab_focus();name.select_region(0,8)
    try:
      while dlg.run()==Gtk.ResponseType.OK:
        filename=name.get_text().strip()
        directory=folder.get_filename()
        if not directory or filename in ('','.','..') or '/' in filename or chr(92) in filename:
          error.set_text('Choose a folder and enter a file name.');continue
        self.save_folder=Path(directory)
        target=self.save_folder/filename
        if not filename.lower().endswith('.'+ext):
          target=target.with_name(filename+'.'+ext)
        if target.is_dir():
          error.set_text('This name is a folder. Choose another name.');continue
        if target.exists() and not self.confirm_replace(target,dlg):continue
        return str(target)
    finally:dlg.destroy()
    return None

 def copy_office(self,math):
    math,omml=office_formats(math)
    if self.wsl:
      if windows_copy(math,omml):return 'Copied for Word · Windows clipboard'
      # WSLg can relay Unicode text even if native Windows interop is disabled.
      cb=Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD);cb.set_text(math,-1);cb.store()
      return 'Windows bridge unavailable · copied MathML text instead'
    # A GTK selection can offer the same equation in multiple representations.
    if not hasattr(self,'office_owner'):
      self.office_owner=Gtk.Invisible()
      self.office_owner.realize()
      self.office_owner.connect('selection-get',self.office_selection)
      for i,fmt in enumerate(['application/omml+xml','application/mathml+xml','text/html',
                              'UTF8_STRING','text/plain;charset=utf-8','text/plain']):
        Gtk.selection_add_target(self.office_owner,Gdk.SELECTION_CLIPBOARD,Gdk.Atom.intern(fmt,False),i)
    self.office_data=(omml.encode(),math.encode())
    if not Gtk.selection_owner_set(self.office_owner,Gdk.SELECTION_CLIPBOARD,Gdk.CURRENT_TIME):
      raise RuntimeError('Clipboard unavailable. Try Copy MathML.')
    return 'Copied Office Math and MathML'

 def office_selection(self,widget,selection,info,time):
    selection.set(selection.get_target(),8,self.office_data[0 if info==0 else 1])

 def policy(self,web,decision,kind):
    if kind==WebKit2.PolicyDecisionType.NAVIGATION_ACTION:
     if not decision.get_navigation_action().get_request().get_uri().startswith(BASE.as_uri()+'/'):
      decision.ignore();return True
    return False
 def js(self,code):self.web.run_javascript(code,None,None,None)
 def loaded(self,web,event):
    if event==WebKit2.LoadEvent.FINISHED:
     self.restored=True
     self.js('restore('+json.dumps(self.state)+')')
 def choose(self,title,ext,save=True):
    if save and self.wsl:return self.compact_save(title,ext)
    dlg=Gtk.FileChooserDialog(title=title,parent=self.window,action=Gtk.FileChooserAction.SAVE if save else Gtk.FileChooserAction.OPEN)
    dlg.add_buttons('Cancel',Gtk.ResponseType.CANCEL,'Save' if save else 'Open',Gtk.ResponseType.OK)
    if save:dlg.set_current_name('equation.'+ext);dlg.set_do_overwrite_confirmation(True)
    f=Gtk.FileFilter();f.set_name(ext.upper());f.add_pattern('*.'+ext);dlg.add_filter(f)
    # GTK restores the last chooser dimensions even on a smaller display.
    display=self.window.get_display()
    monitor=display.get_monitor_at_window(self.window.get_window()) or display.get_monitor(0)
    area=monitor.get_workarea()
    bounds=(max(320,area.width-48),max(240,area.height-148))
    def fit(widget,*args):
      w,h=widget.get_size()
      if w>bounds[0] or h>bounds[1]:
        widget.resize(min(w,bounds[0]),min(h,bounds[1]))
      return False
    dlg.set_default_size(min(920,bounds[0]),min(590,bounds[1]))
    dlg.connect('map',fit)
    dlg.connect('size-allocate',fit)
    path=dlg.get_filename() if dlg.run()==Gtk.ResponseType.OK else None;dlg.destroy();return path
 def save_path(self,path,ext):
    if not path or path.lower().endswith('.'+ext):return path
    target=path+'.'+ext
    # GTK only checks the typed name, not the appended extension.
    if Path(target).exists() and not self.confirm_replace(target,self.window):return None
    return target
 def confirm_replace(self,target,parent):
      confirm=Gtk.MessageDialog(transient_for=parent,modal=True,message_type=Gtk.MessageType.QUESTION,
        buttons=Gtk.ButtonsType.CANCEL,text='Replace '+Path(target).name+'?')
      confirm.format_secondary_text('The existing file will be overwritten.')
      confirm.add_button('Replace',Gtk.ResponseType.ACCEPT)
      accepted=confirm.run()==Gtk.ResponseType.ACCEPT
      confirm.destroy()
      return accepted
 def message(self,manager,result):
    try:
     msg=json.loads(result.get_js_value().to_string());op=msg['op']
     if op=='state':
      if not self.restored:return
      if self.draft_lock.closed:return
      tmp=self.draft.with_suffix('.tmp')
      tmp.write_text(json.dumps(msg['data']))
      tmp.replace(self.draft)
      return
     def feedback(message):
      warning=msg.get('warning','')
      self.js('status('+json.dumps(message+(' · '+warning if warning else ''))+')')
     if op=='export' and msg.get('kind') in ('png','svg','pdf'):
      check_size(Rsvg.Handle.new_from_data(msg['svg'].encode()),msg['kind'],msg.get('scale',2))
     if op=='office':
      feedback(self.copy_office(msg['math']));return
     if op=='copy' and self.wsl and msg.get('format')=='mathml':
      if not windows_copy(msg['text']):
       raise RuntimeError('Windows clipboard unavailable. Check WSL interop and copy again.')
      feedback('MathML copied · Windows clipboard');return
     if op=='copy':
      cb=Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD);cb.set_text(msg['text'],-1);cb.store()
     elif op=='image':
      pix=export_svg(msg['svg'],'png',scale=msg.get('scale',2))
      if self.wsl:
       ok,png=pix.save_to_bufferv('png',[],[])
       if not ok or not windows_copy(png=png):
        raise RuntimeError('Windows image copy failed. Save PNG and insert it in Office.')
       feedback('Image copied · Windows clipboard');return
      cb=Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD);cb.set_image(pix);cb.store()
     elif op=='export':
      kind=msg['kind'];path=self.save_path(self.choose('Export equation',kind),kind)
      if not path:return
      export_svg(msg['svg'],kind,path,msg.get('scale',2))
     elif op=='save':
      path=self.save_path(self.choose('Save LaTeX','tex'),'tex')
      if not path:return
      Path(path).write_text(msg['text'])
     elif op=='open':
      path=self.choose('Open LaTeX','tex',False)
      if not path:return
      self.js('setCode('+json.dumps(Path(path).read_text())+')');return
     else:raise ValueError('Unknown operation')
     feedback('Copied to clipboard' if op in ('copy','image') else 'Done')
    except Exception as e:
     if isinstance(e,UnicodeDecodeError):message='Cannot open this file. Choose a UTF-8 text file containing equation code.'
     elif isinstance(e,IsADirectoryError):message='This name is a folder. Choose a different file name.'
     elif isinstance(e,PermissionError):message='Permission denied. Choose a file or folder you can access.'
     elif isinstance(e,FileNotFoundError):message='File or folder not found. Choose an existing location.'
     elif isinstance(e,OSError):message='File operation failed. Check the location and available disk space.'
     else:message=str(e)
     self.js('status('+json.dumps(message)+',true)')
if __name__=='__main__':
 Editor();Gtk.main()
