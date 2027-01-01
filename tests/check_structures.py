#!/usr/bin/python3
"""Run desktop palette regression checks in an isolated temporary profile."""
import json
import os
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
TEST_DATA = tempfile.TemporaryDirectory(prefix='eqtex-test-')
os.environ['XDG_DATA_HOME'] = TEST_DATA.name
sys.path.insert(0, str(ROOT))
import app
from gi.repository import Gtk, GLib

editor = app.Editor()
editor.web.get_user_content_manager().disconnect_by_func(editor.message)
passed = False

def received(manager, result):
    global passed
    message = json.loads(result.get_js_value().to_string())
    if message.get('op') != 'testResult':
        return
    print(json.dumps({k: v for k, v in message.items() if k != 'svg'}, indent=2))
    passed = all(message['checks'].values()) and not message['failures']
    try:
        for kind in ('png', 'pdf'):
            target = Path(TEST_DATA.name) / ('equation.' + kind)
            app.export_svg(message['svg'], kind, target)
            assert target.stat().st_size > 0
    except Exception as error:
        print('Export failed:', error)
        passed = False
    Gtk.main_quit()

def check():
    if editor.restored:
        script = (ROOT / 'tests/structures.js').read_text()
        editor.js('if(window.appReady){' + script + '}')
    return True

editor.web.get_user_content_manager().connect('script-message-received::native', received)
GLib.timeout_add(1000, check)
GLib.timeout_add_seconds(40, lambda: (Gtk.main_quit(), False)[1])
Gtk.main()
TEST_DATA.cleanup()
sys.exit(0 if passed else 1)
