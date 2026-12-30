"""ホーム画面用アイコンと favicon を作る。図案はこのファイルの中の図形だけで描いている（外部の素材は使っていない）。
天球儀の環・羅針盤の星・海図の島。使い方：python3 tools/icons.py（Playwright と Chrome が必要）"""
import asyncio, os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));OUT=ROOT+"/icons"
DEF='''<defs><radialGradient id="b" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#1d4a78"/><stop offset=".6" stop-color="#112f55"/><stop offset="1" stop-color="#0a1d38"/></radialGradient><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbeab4"/><stop offset=".5" stop-color="#e6c06a"/><stop offset="1" stop-color="#b98a35"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset=".5" stop-color="#fdf1c9"/><stop offset=".5" stop-color="#d9ae55"/></linearGradient><radialGradient id="o" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#7fc3cf"/><stop offset=".55" stop-color="#2f7f96"/><stop offset="1" stop-color="#123f5e"/></radialGradient></defs>'''
def star(cx,cy,a,b,c,rot=0):
    # 各辺を明暗に塗り分けた四方星
    p=[(0,-a),(b,0),(0,c),(-b,0)];k=min(a,b)*.2;q=[(k,-k),(k,k),(-k,k),(-k,-k)];o=''
    for i in range(4):
        o+=f'<path d="M0 0L{p[i][0]} {p[i][1]}L{q[i][0]} {q[i][1]}Z" fill="#c9983f"/><path d="M0 0L{p[i][0]} {p[i][1]}L{q[i-1][0]} {q[i-1][1]}Z" fill="#fff3cf"/>'
    return f'<g transform="translate({cx} {cy}) rotate({rot})">{o}</g>'
def arc(rx,ry,rot,sw,col,half,op=1):
    sweep=1 if half=='back' else 0
    return f'<path d="M{-rx} 0A{rx} {ry} 0 0 {sweep} {rx} 0" transform="translate(256 256) rotate({rot})" fill="none" stroke="{col}" stroke-width="{sw}" stroke-opacity="{op}" stroke-linecap="round"/>'
LAND='M150 232C168 188 214 196 236 176C262 152 306 160 322 188C338 214 316 232 332 254C350 280 322 316 286 308C258 302 246 330 214 320C178 308 138 272 150 232Z'
def svg(x,vb='0 0 512 512'):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{DEF}{x}</svg>'
T=-23
def main_icon(k=1.0,stars=True):
    r=160
    g=f'<circle cx="256" cy="256" r="{r}" fill="#0c2546" opacity=".6"/><clipPath id="r"><circle cx="256" cy="256" r="{r+13}"/></clipPath><clipPath id="c"><circle cx="256" cy="256" r="{r}"/></clipPath><g clip-path="url(#c)" opacity=".34"><g transform="translate(256 256) scale(1.18) translate(-240 -246)"><path d="{LAND}" fill="#4d8fae"/><path d="{LAND}" transform="translate(240 246) scale(.56) translate(-244 -246)" fill="#8cc3d2"/></g></g>'
    g+=f'<g transform="rotate({-T} 256 256)"><path d="M256 {256-r-26}V{256-r}M256 {256+r}V{256+r+26}" stroke="#d9b45c" stroke-width="15"/><circle cx="256" cy="{256-r-30}" r="14" fill="#fbe3a0"/><circle cx="256" cy="{256+r+30}" r="14" fill="#c99a45"/></g>'
    g+=arc(r,r*.36,T,17,'#c79a45','back',.8)+star(256,256,r*.8,r*.48,r*.8)+f'<circle cx="256" cy="256" r="{r}" fill="none" stroke="url(#g)" stroke-width="26"/>'+'<g clip-path="url(#r)">'+arc(r,r*.36,T,25,'#f3d58a','front')+'</g>'
    s=''.join(f'<circle cx="{x}" cy="{y}" r="{q}" fill="#fdf1c9" opacity="{p}"/>' for x,y,q,p in[(84,132,5,.8),(432,104,6,.9),(440,396,5,.7),(70,392,6,.8)]) if stars else ''
    return f'<rect width="512" height="512" fill="url(#b)"/><g transform="translate(256 256) scale({k}) translate(-256 -256)">{s}{g}</g>'
def tiny(px):# 小さい表示用。環と星だけを太く残す
    if px>=32:return f'<rect width="512" height="512" rx="104" fill="url(#b)"/>'+arc(196,74,T,34,'#c79a45','back',.7)+star(256,256,168,104,168)+'<circle cx="256" cy="256" r="196" fill="none" stroke="#ecc876" stroke-width="42"/>'+arc(196,74,T,38,'#fdebb5','front')
    return '<rect width="512" height="512" rx="90" fill="#10305a"/><circle cx="256" cy="256" r="200" fill="none" stroke="#ecc876" stroke-width="58"/><path d="M256 96L306 206L416 256L306 306L256 416L206 306L96 256L206 206Z" fill="#fdf1c9"/>'
async def m():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
        async def r(x,s,f,alpha=False):
            g=await b.new_page(viewport={'width':s,'height':s});await g.set_content(f'<style>*{{margin:0;padding:0}}svg{{display:block;width:{s}px;height:{s}px}}</style>'+svg(x));await g.screenshot(path=f,omit_background=alpha);await g.close()
        for x,s,f,a in[(main_icon(),512,'icon-512.png',0),(main_icon(),192,'icon-192.png',0),(main_icon(.86,False),512,'icon-maskable-512.png',0),(main_icon(.86,False),192,'icon-maskable-192.png',0),(main_icon(),180,'apple-touch-icon.png',0),(tiny(32),32,'favicon-32.png',1),(tiny(16),16,'favicon-16.png',1)]:await r(x,s,f'{OUT}/{f}',bool(a))
        open(f'{OUT}/icon.svg','w').write(svg(main_icon()));open(f'{OUT}/favicon.svg','w').write(svg(tiny(32)))
        await b.close()
asyncio.run(m())
