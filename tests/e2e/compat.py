"""保存データの互換性。過去の版を同じ場所（同じ保存領域）で実際に動かして作品を作り、いまの版で開く。リポジトリの中で実行する。"""
import asyncio, functools, http.server, io, json, os, subprocess, sys, tarfile, tempfile, threading
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); T = tempfile.mkdtemp(); res = []
def ok(n, c, note=''): res.append(bool(c)); print('OK' if c else 'NG', n, '' if c else f'→ {str(note)[:400]}')
OLD = [('0.2.1', '1954a99~2', 'worldbuildingStudio-dev'), ('0.3.0', '1954a99~1', 'worldbuildingStudio'), ('0.3.1', '1954a99', 'worldbuildingStudio')]
for v, r, _ in OLD: os.makedirs(f'{T}/{v}'); tarfile.open(fileobj=io.BytesIO(subprocess.check_output(['git', '-C', ROOT, 'archive', r]))).extractall(f'{T}/{v}', filter='data')
os.symlink(ROOT, f'{T}/now')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=T)); threading.Thread(target=srv.serve_forever, daemon=True).start(); B = f'http://localhost:{srv.server_port}/'
DB = """n=>new Promise(r=>{const q=indexedDB.open(n);q.onsuccess=()=>{const d=q.result,g=d.transaction('worlds').objectStore('worlds').getAll();g.onsuccess=()=>{d.close();r(JSON.stringify(g.result.map(w=>({id:w.id,settings:w.settings,entities:w.entities,marks:w.marks,era:w.setup.era,modes:w.setup.modes}))))}}})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome', args=['--no-sandbox'])
        for v, _, db in OLD:
            c = await b.new_context(viewport={'width': 390, 'height': 844}); g = await c.new_page(); g.set_default_timeout(6000); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
            ver = json.load(open(f'{T}/{v}/package.json'))['version']; ok(f'{v} の実物で試す', ver == v, ver)
            await g.goto(B + v + '/'); await g.wait_for_selector('.atlas'); await g.locator('[data-a=opensample]').click(); await g.wait_for_timeout(700)
            await g.evaluate("location.hash='c-food'"); await g.locator('.f[data-k="food.staple@~"] .fh').click(); await g.locator('.f[data-k="food.staple@~"] [data-b=free]').fill(v + 'で書いた主食'); await g.wait_for_timeout(1000); old = await g.evaluate(DB, db)
            await g.goto(B + 'now/#sheet'); await g.wait_for_selector('.sheet'); t = await g.locator('.sheet').inner_text(); ok(f'{v} の作品が、いまの版で開く', '霧の三国' in t and v + 'で書いた主食' in t and not errs, (t[:200], errs))
            await g.wait_for_timeout(700); new = await g.evaluate(DB, 'worldbuildingStudio'); a, n = json.loads(old), json.loads(new); cur = [w for w in a if w['settings']]; ok(f'{v} の設定・登録が一つも変わっていない', cur and all(any(w == x for x in n) for w in cur), (len(a), len(n)))
            if db.endswith('-dev'): ok(f'{v} の元の保存領域に触れていない', await g.evaluate(DB, db) == old)
            else:
                await g.goto(B + v + '/#sheet'); await g.wait_for_selector('.sheet'); ok(f'{v} に戻しても開ける', v + 'で書いた主食' in await g.locator('.sheet').inner_text())
            await c.close()
        await b.close()
    print(f'{sum(res)}/{len(res)}'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
