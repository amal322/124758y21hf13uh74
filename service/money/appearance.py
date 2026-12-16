"""Offline language packs and paired light colour tokens for both EGOX views."""
from __future__ import annotations
import colorsys
import json
import re

def table(root, money=False):
    files = sorted((root/'i18n').glob('*.json'))
    rows = []
    for file in sorted(files,key=lambda p:p.stem=='common'):
        if file.stem not in ('common','executive') and (file.stem=='money')!=money:
            continue
        for row in json.loads(file.read_text('utf-8')):
            if len(row) not in (3,4) or not all(isinstance(s,str) for s in row):
                raise ValueError(f'Invalid language row in {file.name}: {row!r}')
            rows.append(row)
    return json.dumps(rows,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')

# Keep the original selectors and cascade. Convert literal colours to paired tokens
# at build time so changing theme doesn't need to rebuild the application or iframe.
DECL = re.compile(r'(?<=[{;])(\s*[-\w]+)(\s*:\s*)([^{};]+)(?=[;}])')
COLOR = re.compile(r'(?<![\w-])(?:#[\da-f]{3,8}\b|rgba?\([0-9,.%\s]+\)|(?:white|black)\b)',re.I)
def mapped_color(value,kind):
    v=value.lower()
    v={'white':'#fff','black':'#000'}.get(v,v)
    if v.startswith('#'):
        h=v[1:]
        if len(h) in (3,4): h=''.join(c*2 for c in h)
        if len(h) not in (6,8):return value
        r,g,b=(int(h[i:i+2],16) for i in (0,2,4))
        a=int(h[6:],16)/255 if len(h)>6 else 1
    else:
        if '%' in v:return value
        values=list(map(float,v.strip('rgba()').split(',')))
        if len(values) not in (3,4):return value
        r,g,b=values[:3]
        a=values[3] if len(values)==4 else 1
    hue,light,sat=colorsys.rgb_to_hls(r/255,g/255,b/255)
    neutral=max(r,g,b)-min(r,g,b)<18
    def rgb(s):return tuple(bytes.fromhex(s))
    if kind=='shadow':
        if light<.45:return 'rgba(22,30,52,'+str(round(a*.22,3))+')'
        return value
    if neutral:
        if kind=='ink':
            c=rgb('191b22' if light>.87 else '373b46' if light>.68 else '606675' if light>.54 else '6e7380' if light>.36 else '303442')
        elif kind=='line':
            c=rgb('222638' if light>.6 and a<.6 else 'e5e6eb' if light<.17 else 'd8dae1' if light<.25 else 'c4c7d0')
        elif light>.7:
            c=rgb('212531')
        elif a<.8 and light<.25:
            c=rgb('181c28') if light<.02 else rgb('ffffff')
            if light<.02:a*=.55
        else:
            c=rgb('f7f8fa' if light<.062 else 'ffffff' if light<.109 else 'f5f6f9' if light<.145 else 'edeff4' if light<.182 else 'e6e8ee' if light<.24 else 'd8dbe4' if light<.37 else '9da2af')
    else:
        if kind=='ink':
            light=min(.47, .33 if .1<hue<.55 else .45)
            sat=max(.38,min(.79,sat))
        elif light<.34:
            light=.95 if kind=='surface' else .79
            sat=max(.30,min(.69,sat))
        elif light>.7 and a<.6:
            light=.40
        else:return value
        c=tuple(round(t*255) for t in colorsys.hls_to_rgb(hue,light,sat))
    return ('#%02x%02x%02x'%c if a==1 else 'rgba(%d,%d,%d,%s)'%(*c,round(a,3)))

def themed(css):
    palette={}
    def convert(m):
        prop,sep,val=m.groups()
        p=prop.strip()
        if 'url(' in val or 'mask' in p or p in ('content','filter') or not COLOR.search(val):return m[0]
        if p.endswith('shadow'):kind='shadow'
        elif p.startswith(('border','outline','scrollbar')) or p in ('--line','--an-line','--border22','--cnLine','--edge','--kl','--simRule','--stroke24','--track20'):kind='line'
        elif p.startswith('background') or p in ('--app','--main','--hover','--subtle','--active','--navHov','--navSel','--nav','--bg','--simFill','--an-bg','--paper24','--b'):kind='surface'
        elif p in ('color','fill','stroke','caret-color','text-decoration-color','--muted','--primary','--faint','--soft','--navHi','--navDim','--txt','--mid','--dim','--accent','--positive','--warn','--negative',
                  '--accent24','--an-blue','--an-green','--an-loss','--an-sub','--cnHint','--cnText','--dim22','--hint24',
                  '--kg','--mute','--sub31','--t','--tl-alert','--tl-bad','--tl-good','--tl-indigo','--tl-sub','--tl-text','--tone'):kind='ink'
        else:return m[0]
        # On saturated buttons the neutral label stays white.
        decls=css[css.rfind('{',0,m.start())+1:css.find('}',m.end())]
        if p=='color' and re.search(r'background(?:-color)?\s*:\s*(?:var\(--purple|#[4-8][\da-f]{3}[a-f][\da-f]|#c[0-9a-f]4)',decls,re.I):return m[0]
        def swap(c):
            color=c[0]
            mapped=mapped_color(color,kind)
            if mapped==color:return color
            token=palette.setdefault(mapped,'--lt'+str(len(palette)))
            return f'var({token},{color})'
        return prop+sep+COLOR.sub(swap,val)
    css=DECL.sub(convert,css)
    return css+'\n:root[data-theme="light"]{color-scheme:light;'+''.join(k+':'+v+';' for v,k in palette.items())+'}\n'
