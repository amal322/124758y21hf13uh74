"""Compile a standalone empty view and the live authenticated client from the same UI."""
import base64
import json
import re
from pathlib import Path
from .appearance import themed, table
from .schema import form_config
from .common import DEFAULTS

def money_page(offline=False):
    root=Path(__file__).resolve().parents[2]/'frontend'
    def read(path): return (root/path).read_text('utf-8')
    # Iframes have their own font set. Embed the same four offline subsets
    # as the parent so variable weights, Cyrillic and Latin agree on all OSes.
    def font(m):
        return base64.b64encode((root/'assets'/m.group(1)).read_bytes()).decode('ascii')
    fonts=re.sub(r'\{\{base64:assets/([a-z-]+\.woff2)\}\}',font,read('css/fonts.css'))
    config=dict(offline=offline,icons=json.loads(read('data/icons.json')),logo=json.loads(read('data/logo.json'))['mark'])
    if offline:
        config['forms']=form_config('amal')
        config['settings']={k:v for k,v in DEFAULTS.items() if k not in ('siteRate','advanceRate','rate','maxCredit','transportBudget')}
    js='const C='+json.dumps(config,ensure_ascii=False).replace('</','<\\/')+';\n'+read('locale.js').replace('/*LANG_TABLE*/[]',table(root,True))+read('executive.js')+read('money/app.js')
    return ('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Деньги · EGOX</title><style>'+fonts+themed(read('money/app.css'))+read('appearance.css')+read('executive.css')+read('typography.css')+'</style></head>'
            '<body><div id="app"></div><dialog id="modal"></dialog><div id="notice" role="status" hidden></div>'
            '<div id="print"></div><script>"use strict";'+js+'</script></body></html>').encode()
