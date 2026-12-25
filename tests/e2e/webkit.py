"""WebKit（Safariと同じ系統）での試験。Ubuntu で apt-get install webkit2gtk-driver xvfb のあと、python3 -m http.server 8123 を起動して python3 tests/e2e/webkit.py [URL]
指の操作はこのWebKitに無いため、タッチの通知は合成して渡す。iPhone実機の代わりにはならない。"""
import base64, json, os, subprocess, sys, time, urllib.error, urllib.request
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8123/'; SHOT = os.environ.get('SHOTS'); res = []
def ok(n, c, note=''): res.append(bool(c)); print('OK' if c else 'NG', n, '' if c else f'→ {note}')
env = {k: v for k, v in os.environ.items() if k.lower() not in ('http_proxy', 'https_proxy')}; env.update(DISPLAY=':77', GDK_BACKEND='x11', LIBGL_ALWAYS_SOFTWARE='1')
null = dict(stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); X = subprocess.Popen(['Xvfb', ':77', '-screen', '0', '1200x1100x24'], **null); time.sleep(1); D = subprocess.Popen(['WebKitWebDriver', '--port=4555'], env=env, **null); time.sleep(1)
net = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def rq(p, d=None, m='POST'):
    r = urllib.request.Request('http://127.0.0.1:4555' + p, method=m, data=None if m != 'POST' else json.dumps(d or {}).encode(), headers={'Content-Type': 'application/json'})
    try: return json.load(net.open(r, timeout=60))['value']
    except urllib.error.HTTPError as e: raise RuntimeError(e.read().decode()[:300])
try:
    s = rq('/session', {'capabilities': {'alwaysMatch': {'webkitgtk:browserOptions': {'binary': '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', 'args': ['--automation']}}}}); P = '/session/' + s['sessionId']; print('WebKitGTK', s['capabilities'].get('browserVersion'))
    js = lambda c, *a: rq(P + '/execute/sync', {'script': c, 'args': list(a)}); rq(P + '/window/rect', {'width': 420, 'height': 900})
    def go(h): js('location.hash=arguments[0]', h); time.sleep(.25)
    def shot(n):
        if SHOT: open(f'{SHOT}/wk_{n}.png', 'wb').write(base64.b64decode(rq(P + '/screenshot', m='GET')))
    # 指の通知（touchstart → touchend）を合成し、止められなければ click も届ける。late: 止めたのに、遅れて click が届いた場合
    TAP = """const[s,late,mid]=arguments,e=document.querySelector(s);if(mid)e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),x=r.x+Math.min(40,r.width/2),y=r.y+20,t=document.elementFromPoint(x,y),f=k=>{const v=new Event(k,{bubbles:true,cancelable:true});v.touches=k==='touchend'?[]:[{clientX:x,clientY:y}];return t.dispatchEvent(v);};
      f('touchstart');const go=f('touchend');if(go||late)(document.elementFromPoint(x,y)||t).dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:x,clientY:y,detail:1}));const n=document.querySelector(s);return[n?.getAttribute('aria-pressed'),n?Math.round(n.getBoundingClientRect().y-r.y):null]"""
    def tap(q, late=False, mid=True, wait=.2):
        if mid: js("document.querySelector(arguments[0]).scrollIntoView({block:'center'})", q); time.sleep(.22)
        r = js(TAP, q, late, False); time.sleep(wait); return r
    rq(P + '/url', {'url': U}); time.sleep(1.5); js("window.__e=[];addEventListener('error',e=>__e.push(e.message))"); shot('1')
    tap('.ways [data-v=easy]'); ok('かんたん設計が1回で開く', js("return location.hash+document.querySelectorAll('.ez').length") == '#easy10', js('return location.hash')); shot('2')
    r = [tap(q) for q in ['[data-a=setup][data-v=fantasy]', '[data-v="geography.terrain.islands"]', '[data-a=ezsp][data-v=elf]', '[data-v="foundation.tone.quiet"]']]; ok('かんたん設計：1回で選べて、押した場所が動かない', r == [['true', 0]] * 4, r); js("document.querySelector('#ezout').scrollIntoView()"); time.sleep(.2); shot('3')
    tap('[data-a=method][data-v=free]'); go('c-clothing'); tap('.f[data-k="clothing.daily@~"] .fh'); L = [f'[data-v="{v}"]' for v in js("return[...document.querySelectorAll('.f[data-k=\"clothing.daily@~\"] .op button')].map(x=>x.dataset.v)")]
    r = [tap(q) for q in L]; ok('複数選択：続けて選んでも動かない', r == [['true', 0]] * len(L), r); shot('4'); r = [tap(q) for q in L]; ok('複数選択：続けて外しても動かない', r == [['false', 0]] * len(L), r)
    r = tap(L[0], late=True); ok('遅れて click が届いても、二重に反応しない', r[0] == 'true', r); time.sleep(.8); tap(L[1], wait=.05); r = tap(L[1], mid=False); ok('素早い二度押しでも、選んだまま', r[0] == 'true', r)
    js("const i=document.querySelector('.f[data-k=\"clothing.daily@~\"] [data-b=free]');i.focus();i.value='麻の上着';i.dispatchEvent(new Event('input',{bubbles:true}))"); r = tap(L[3]); ok('自由に書いた直後の1回で選べて、動かない', r == ['true', 0] and '麻の上着' in js("return document.querySelector('.f[data-k=\"clothing.daily@~\"] .fh .v').textContent"), r)
    go('c-politics'); tap('.f[data-k="politics.government@~"] .fh'); L = [f'[data-v="{v}"]' for v in js("return[...document.querySelectorAll('.f[data-k=\"politics.government@~\"] .op button')].map(x=>x.dataset.v)")][:3]; r = [tap(q) for q in L]; a = js("return[...document.querySelectorAll('.f[data-k=\"politics.government@~\"] .op [aria-pressed=true]')].length")
    ok('単一選択：選び直せて、残るのは一つ。動かない', r == [['true', 0]] * 3 and a == 1, (r, a)); go('map'); tap('main [data-a=lottery]', late=True); ok('「おまかせで引く」が1回で開き、開いたまま', js("return document.querySelector('#dlg').open")); shot('5')
    ok('画面のエラーなし', not js('return __e'), js('return __e'))
finally:
    try: rq(P, m='DELETE')
    except Exception: pass
    D.terminate(); X.terminate()
print(f'{sum(res)}/{len(res)}'); sys.exit(0 if all(res) else 1)
