"""画面の通し試験。使い方: python3 -m http.server 8123 を起動してから python3 tests/e2e/ui.py [URL]（Playwright が必要。CHROME で実行ファイルを指定できる）"""
import asyncio, os, sys
from playwright.async_api import async_playwright
U = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8123/')
SHOT = os.environ.get('SHOTS'); res = []
def ok(name, cond, note=''): res.append(bool(cond)); print('OK' if cond else 'NG', name, '' if cond else f'→ {note}')
async def main():
    async with async_playwright() as p:
        exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
        b = await p.chromium.launch(executable_path=exe, args=['--no-sandbox'])
        c = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        pg = await c.new_page(); pg.set_default_timeout(6000); errs = []; ext = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('request', lambda r: ext.append(r.url) if not r.url.startswith((U.split('/', 3)[0] + '//' + U.split('/')[2], 'data:', 'blob:')) else None)
        async def go(h): await pg.evaluate('h=>{location.hash=h}', h); await pg.wait_for_timeout(120)
        async def shot(n, full=False):
            if SHOT: await pg.screenshot(path=f'{SHOT}/{n}.png', full_page=full)
        def F(fid, r='~'): return pg.locator(f'.f[data-k="{fid}@{r}"]')
        async def openf(fid, r='~'):
            f = F(fid, r)
            while await f.count() == 0: await pg.get_by_role('button', name='詳しい項目も見る').first.click()
            if await f.locator('.ed').count() == 0: await f.locator('.fh').click()
            return F(fid, r)
        txt = lambda l: l.inner_text()
        saved = lambda: pg.wait_for_function("document.querySelector('#saved').textContent==='保存しました'")
        # はじめて開く → 名前とひとことだけで資料になる
        await pg.goto(U); await pg.wait_for_selector('.atlas'); await shot('01_first')
        t = await txt(pg.locator('main')); ok('最初の画面に「未設定」「未入力」や割合が出ない', not any(x in t for x in ['未設定', '未入力', '%', '残り']), t[:80])
        ok('最初に、3つの設計方法を選べる', await pg.locator('.ways button').count() == 3 and await pg.locator('.atlas').count() == 1); await pg.locator('.ways [data-v=free]').click()
        await pg.fill('#q-name', '灯の島'); await pg.fill('textarea[data-b=quick]', '灯りを売って暮らす小さな島。'); await go('sheet')
        t = await txt(pg.locator('.sheet')); ok('名前とひとことだけで、まとめが成り立つ', '灯の島' in t and '小さな島' in t and '世界の基礎' not in t, t); await shot('02_sheet_min')
        await saved(); await pg.reload(); await pg.wait_for_selector('.sheet'); ok('開き直しても残っている', '灯の島' in await txt(pg.locator('.sheet')))
        # 選ぶ・自由記入・状態
        await go('c-housing'); f = await openf('housing.light'); await f.locator('[data-v="housing.light.fire"]').click(); await f.locator('[data-b=free]').fill('鯨油の角灯')
        ok('選択と自由記入の併用', await txt(f.locator('.fh .v')) == 'ろうそく・油・薪、鯨油の角灯', await txt(f.locator('.fh .v'))); await shot('03_field')
        ok('意味とヒントが分かれて出る', await pg.locator('.f .mean').count() >= 1 and await f.locator('.hint').count() >= 5)
        ok('少なめでは、詳しい項目をたたんでおく', await F('housing.sewer').count() == 0); await go('base'); await pg.locator('[data-k2=density][data-v="2"]').click(); await go('c-housing')
        f = await openf('housing.sewer'); await f.get_by_role('button', name='存在しない').click(); ok('存在しない', await txt(F('housing.sewer').locator('.fh .v')) == '存在しない')
        await F('housing.sewer').get_by_role('button', name='この項目を消す').click(); ok('消すと跡が残らない', await txt(F('housing.sewer').locator('.fh .v')) == ''); await pg.locator('#undo').click(); ok('元に戻す', await txt(F('housing.sewer').locator('.fh .v')) == '存在しない')
        # 国を登録し、扱いの4択
        await go('entries'); await pg.locator('[data-a=addent][data-v=nation]').click(); await pg.wait_for_selector('[data-b=ename]'); await pg.wait_for_timeout(100); await pg.fill('[data-b=ename]', '北の国'); nid = (await pg.evaluate('location.hash'))[3:]
        await pg.locator('[data-a=there]').click(); await pg.wait_for_timeout(150); R = nid + '~'; f = await openf('housing.light', R)
        ok('引き継いでいることが分かる', '世界共通から' in await txt(f.locator('.fh')) and 'ろうそく' in await txt(f.locator('.fh .v'))); await shot('04_handling')
        await f.locator('input[value=blocked]').check(); f = F('housing.light', R); ok('適用しない：上位の値が消える', await txt(f.locator('.fh .v')) == '' and '適用しない' in await txt(f.locator('.fh')))
        await go('sheet'); t = await txt(pg.locator('.sheet')); ok('適用しないことが資料に載る', '北の国では' in t and '適用しない' in t)
        await go('c-housing'); await F('housing.light', R).locator('input[value=active]').check(); await F('housing.light', R).locator('[data-v="housing.light.gas"]').click(); ok('ここだけの設定', 'ここだけ' in await txt(F('housing.light', R).locator('.fh')) and await txt(F('housing.light', R).locator('.fh .v')) == 'ガス灯'); await shot('05_own', True)
        await F('housing.light', R).get_by_role('button', name='上位に付け足す').click(); ok('付け足す', await txt(F('housing.light', R).locator('.fh .v')) == 'ろうそく・油・薪、ガス灯、鯨油の角灯', await txt(F('housing.light', R).locator('.fh .v')))
        await F('housing.light', R).locator('input[value=parked]').check(); t = await txt(F('housing.light', R).locator('.fh')); ok('外しておく：控えが見え、上位は戻らない', '外してある' in t and '控え：ガス灯' in t and 'ろうそく' not in t, t)
        await go('sheet'); ok('外した設定は資料に出ない', '北の国では' not in await txt(pg.locator('.sheet')))
        await go('c-housing'); await F('housing.light', R).locator('input[value=inherit]').check(); ok('引き継ぐに戻すと上位が効く', 'ろうそく' in await txt(F('housing.light', R).locator('.fh .v')))
        # モード変更で設定が消えない
        await pg.select_option('[data-b=scope]', ''); f = await openf('housing.light'); await f.get_by_role('button', name='条件の外').count(); await F('housing.light').locator('[data-v="housing.light.magic"]').click(); await go('base'); await pg.locator('[data-v=realistic]').click(); await go('c-housing'); ok('基盤を変えても、選んだものは残る', '術の灯り' in await txt(F('housing.light').locator('.fh .v')) and 'いまの条件の外' in await txt(F('housing.light').locator('.op'))); await pg.locator('#undo').click()
        # 抽選
        await F('housing.light').locator('[data-a=clear]').click(); f = await openf('housing.light'); await f.locator('[data-v="housing.light.gas"]').click(); f = await openf('housing.bath'); ok('じっくり設計では、代表的な候補から見せる', await f.locator('[data-v="housing.bath.steam"]').count() == 0); await f.locator('[data-v="rep:housing.bath"]').click(); await F('housing.bath').locator('[data-v="housing.bath.steam"]').click(); await F('housing.bath').locator('[data-a=lock]').click()
        n0 = await pg.evaluate("document.querySelectorAll('.f .fh .v:not(:empty)').length"); await pg.locator('.row [data-a=lottery]').click(); t = await txt(pg.locator('#dlg')); ok('抽選は、使っている項目だけ。固定は理由つきで除く', await pg.locator('.li').count() == 1 and '固定している' in t, t); await shot('06_lottery')
        await pg.locator('[data-a=lottery2]').click(); ok('抽選で項目が増えない', n0 == await pg.evaluate("document.querySelectorAll('.f .fh .v:not(:empty)').length") and await txt(F('housing.bath').locator('.fh .v')) == '蒸し風呂'); await pg.locator('#toast [data-a=undo]').click(); ok('抽選を元に戻す', await txt(F('housing.light').locator('.fh .v')) == 'ガス灯')
        # プリセットの競合
        await go('base'); await pg.locator('[data-v=arcane_modern]').click(); ok('競合を先に見せ、既定は今のまま', 'ぶつかる' in await txt(pg.locator('#dlg')) and await pg.locator('#dlg input[value=keep]:checked').count() >= 1); await pg.locator('#dlg input[name="p:housing.light"][value=both]').check(); await shot('07_preset'); await pg.locator('[data-a=preset2]').click(); await go('c-housing'); ok('両方入れる', await txt(F('housing.light').locator('.fh .v')) == 'ガス灯、術の灯り')
        # 命名
        await go('e-' + nid); await pg.locator('main [data-a=names]').first.click(); await pg.wait_for_selector('.nm [data-a=usename]'); ok('命名候補に、もとの語と確認状況', '名前は創作' in await txt(pg.locator('#nmlist'))); await shot('08_names'); await pg.fill('[data-b=nm-q]', '霧'); await pg.wait_for_timeout(100); await pg.fill('[data-b=nm-q]', ''); await pg.wait_for_timeout(100)
        nm = await txt(pg.locator('.nm b').first); await pg.locator('[data-a=usename]').first.click(); ok('名前を使う', await txt(pg.locator('main h2')) == nm)
        # 見本：物価と賃金、時代
        await go('base'); await pg.locator('main [data-a=opensample]').click(); await pg.wait_for_function("document.querySelector('main h2')?.textContent==='霧の三国'"); await pg.wait_for_timeout(200); await shot('09_map'); await go('c-economy'); f = await openf('economy.prices'); t = await txt(f.locator('.derive')); ok('値段が何日分か（9霧銭 ÷ 60霧銭）', '約0.15日分' in t, t); await f.locator('.derive').scroll_into_view_if_needed(); await shot('10_prices')
        await pg.select_option('[data-b=wage]', '2'); ok('一仕事の賃金は未確認になる', '未確認' in await txt(F('economy.prices').locator('.derive'))); await pg.select_option('[data-b=wage]', '1'); ok('週給は暦で日割り', '約4.5日分' in (t := await txt(F('economy.prices').locator('.derive'))) or '日割り' in t, t)
        await go('c-magic'); await pg.select_option('[data-b=era]', 'era1'); ok('時代ごとの設定', '存在しない' in await txt(F('magic.exists', '~era1').locator('.fh'))); await go('sheet'); await shot('11_sheet', True); t = await txt(pg.locator('.sheet')); ok('資料に、ヒントの文が混ざらない', '頼めば費用' not in t and '大霧以前では' in t and '文化圏：灯読みの習わし' in t)
        # 種族の候補・つながり・削除
        await go('e-sp2'); ok('種族の候補は、押すまで設定にならない', await pg.locator('[data-a=sug]').count() > 3 and '体の大きさ' in await txt(pg.locator('.sug'))); n = await pg.locator('[data-a=sug]').count(); await pg.locator('[data-a=sug]').first.click(); ok('候補を採用', await pg.locator('[data-a=sug]').count() < n); await shot('12_species', True)
        await go('e-n2'); await pg.locator('[data-a=edel]').click(); t = await txt(pg.locator('#dlg')); ok('削除前に参照を見せる', 'ここだけの設定' in t and '付け替える' in t, t); await shot('13_delete'); await pg.locator('[data-a=edel2]').click(); await pg.locator('#toast [data-a=undo]').click(); ok('削除を元に戻す', 'ハルト自由市連合' in await txt(pg.locator('main')))
        # 検索から移動
        await go('map'); ok('海図でも、どこの話を決めているか分かる', '大霧以前だけの設定' in await txt(pg.locator('main'))); await pg.locator('[data-a=common]').click(); await pg.fill('#q', '神判'); await pg.wait_for_selector('#hits a'); await pg.locator('#hits a').first.click(); await pg.wait_for_timeout(250); ok('検索から項目へ', await F('politics.proof').locator('.ed').count() == 1)
        # 入力の直後にボタンを押しても、押し損ねない
        await go('c-foundation'); f = await openf('foundation.physics'); await f.locator('[data-b=free]').fill('月が二つある'); await F('foundation.physics').locator('[data-a=lock]').click(); ok('入力直後のボタンが効く', '固定' in await txt(F('foundation.physics').locator('.fh')))
        # 指でのタップ：1回で選べる。二重に反応しない。スクロールでは選ばない
        cdp = await c.new_cdp_session(pg)
        async def touch(sel, dy=0, hold=50):
            e = pg.locator(sel).first; await e.scroll_into_view_if_needed(); await pg.wait_for_timeout(180); r = await e.bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2; P = lambda t, pts: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': pts})
            await P('touchStart', [{'x': x, 'y': y}])
            for i in range(1, 6 if dy else 1): await P('touchMove', [{'x': x, 'y': y + dy * i / 5}])
            await pg.wait_for_timeout(hold); await P('touchEnd', []); await pg.wait_for_timeout(60)
        await go('c-clothing'); f = await openf('clothing.daily'); vs = await f.locator('.op button').evaluate_all('e=>e.map(x=>x.dataset.v)'); pr = lambda v: pg.locator(f'[data-v="{v}"]').get_attribute('aria-pressed'); r = []
        await pg.evaluate("v=>{window.__n=document.querySelector(`[data-v=\"${v}\"]`)}", vs[0])
        for v in vs[:5]: await touch(f'[data-v="{v}"]'); r.append(await pr(v))
        ok('続けて5つ、1回ずつのタップで選べる', r == ['true'] * 5, r); ok('選んでも、選択肢を作り直さない', await pg.evaluate('window.__n.isConnected')); await touch(f'[data-v="{vs[0]}"]'); ok('もう1回のタップで外れる', await pr(vs[0]) == 'false')
        await touch(f'[data-v="{vs[5]}"]', dy=-90); ok('スクロールの指では選ばない', await pr(vs[5]) == 'false'); await touch(f'[data-v="{vs[5]}"]', hold=800); 
        await touch('.f[data-k="clothing.daily@~"] [data-b=free]'); await pg.keyboard.type('麻の上着'); await touch(f'[data-v="{vs[4]}"]'); ok('文字を打った直後も、1回で外せる', await pr(vs[4]) == 'false' and '麻の上着' in await txt(F('clothing.daily').locator('.fh .v')))
        await touch('.f[data-k="clothing.daily@~"] .fh'); ok('見出しも1回で閉じる', await F('clothing.daily').locator('.ed').count() == 0)
        # 別のタブとの競合
        await go('c-foundation'); await saved(); p2 = await c.new_page(); p2.set_default_timeout(6000); await p2.goto(U + '#c-foundation'); await p2.wait_for_selector('.f'); await p2.locator('.f[data-k="foundation.tone@~"] .fh').click(); await p2.locator('[data-v="foundation.tone.quiet"]').click(); await p2.wait_for_function("document.querySelector('#saved').textContent==='保存しました'")
        f = await openf('foundation.tone'); await f.locator('[data-v="foundation.tone.wonder"]').click(); await pg.wait_for_selector('#notice button'); ok('別の画面との競合を知らせ、上書きしない', '先に変更' in await txt(pg.locator('#notice'))); await shot('14_conflict'); await pg.locator('[data-a=reload]').click(); await pg.wait_for_selector('.f'); ok('別の画面の内容を開ける', '静かな日常' in await txt(F('foundation.tone').locator('.fh .v'))); await p2.close()
        await go('data'); await pg.wait_for_selector('.wk'); ok('前の世界が残っている', '灯の島' in await txt(pg.locator('#wlist'))); await pg.locator('.wk', has_text='灯の島').locator('[data-a=wopen]').click(); await pg.wait_for_function("document.querySelector('main h2')?.textContent==='灯の島'"); ok('前の世界を開ける', True)
        # 幅と、押せる大きさ
        await go('base'); await pg.locator('main [data-a=opensample]').click(); await pg.wait_for_timeout(500)
        for w in (320, 390, 1100):
            await pg.set_viewport_size({'width': w, 'height': 800}); bad = []
            for h in ['easy', 'map', 'base', 'entries', 'sheet', 'export', 'check', 'data', 'help', 'e-sp2', 'e-cu1', 'e-tr1'] + ['c-' + x for x in ['foundation', 'nation', 'economy', 'transport', 'housing', 'calendar']]:
                await go(h)
                if h[:2] == 'c-' or h[:2] == 'e-': await pg.evaluate("()=>{for(let i=0;i<4;i++){const x=[...document.querySelectorAll('.fh[aria-expanded=false]')][0];if(x)x.click();}}")
                o = await pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); s = await pg.evaluate("[...document.querySelectorAll('main button,main select,main input:not([type=radio],[type=checkbox]),.dock a')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43.5).length")
                if o > 0 or s: bad.append((h, o, s))
            dk = await pg.evaluate("[...document.querySelectorAll('.dock a')].map(a=>{const r=a.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(a);const t=g.getBoundingClientRect();return[a.textContent,Math.round(r.width),Math.round(r.height),t.left>=r.left+2&&t.right<=r.right-2&&t.height<30]})"); ok(f'幅{w}pxで、5つのタブが収まり、文字が折れない', len(dk) == 5 and all(x[1] >= 60 and x[2] >= 44 and x[3] for x in dk), dk)
            ok(f'幅{w}pxで、横にはみ出さず、押せる部分が44px以上', not bad, bad)
        await go('c-housing'); await shot('15_desktop'); await pg.emulate_media(color_scheme='dark'); await go('map'); await shot('16_dark')
        # キーボードだけで開いて選ぶ
        await go('c-food'); await F('food.staple').locator('.fh').focus(); 
        if await F('food.staple').locator('.ed').count() == 0: await pg.keyboard.press('Enter')
        ok('キーボードで開いても、焦点が残る', await pg.evaluate("document.activeElement.dataset.fk") == 'h:food.staple@~')
        # はじめて開いた画面から、指だけで抽選する。小窓を開くボタンはどれも1回で開き、開いたまま、選択欄に焦点を当てない
        c3 = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); q = await c3.new_page(); q.set_default_timeout(6000); q.on('pageerror', lambda e: errs.append(str(e))); cd = await c3.new_cdp_session(q)
        async def tap(sel):
            e = q.locator(sel).first; await e.evaluate("e=>{if(!e.closest('dialog'))e.scrollIntoView({block:'center'})}"); await q.wait_for_timeout(180); r = await e.bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
            await cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]}); await q.wait_for_timeout(50); await cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await q.wait_for_timeout(500)
        opened = lambda: q.evaluate("document.querySelector('#dlg').open&&document.activeElement.tagName")
        await q.goto(U); await q.wait_for_selector('.atlas'); await tap('.ways [data-v=free]'); await tap('#q-name'); await q.keyboard.type('試しの島')
        await tap('main [data-a=lottery]'); ok('「おまかせで引く」が、文字を打った直後でも1回で開く', await opened() == 'H2', await opened()); ok('何もない世界では、3項目の案が出る', await q.locator('.li').count() == 3)
        await q.evaluate("window.__s=document.querySelector('[data-b=lo-add]')"); await q.select_option('[data-b=lo-add]', '5'); ok('数を変えても、選択欄を作り直さない', await q.evaluate('window.__s.isConnected') and await q.locator('.li').count() == 5)
        await tap('.li'); await tap('#logo'); ok('1回で入れられ、外した案は入らない', await opened() is False and '4項目' in await txt(q.locator('#toast')), await txt(q.locator('#toast')))
        await tap('main [data-a=lottery]'); ok('2回目も1回で開き、足さない設定になっている', await opened() == 'H2' and await q.locator('[data-b=lo-add]').input_value() == '0'); await tap('#dlg [data-a=close]'); ok('1回で閉じる', await opened() is False)
        bad = []
        for h, sel in [('c-food', 'main [data-a=lottery]'), ('base', 'main [data-a=preset]')]:
            await q.evaluate('h=>{location.hash=h}', h); await q.wait_for_timeout(150); await tap(sel)
            if await opened() != 'H2': bad.append((h, sel, await opened(), await txt(q.locator('#toast')), await q.evaluate('scrollY'))); continue
            await tap('#dlg [data-a=close]')
        ok('ほかの小窓も、1回で開く', not bad, bad)
        await q.evaluate("location.hash='c-food'"); await q.wait_for_timeout(150); await tap('[data-b=cq]'); await q.evaluate("window.__i=document.querySelector('[data-b=cq]')"); await q.keyboard.type('酒'); ok('探す欄は、打っても作り直さない（日本語の変換が途切れない）', await q.evaluate('window.__i.isConnected&&document.activeElement===window.__i') and await q.locator('#clist .f').count() < 12); await c3.close()
        # 3つの設計方法。指だけで、はじめから資料になるまで
        c3 = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); q = await c3.new_page(); q.set_default_timeout(6000); q.on('pageerror', lambda e: errs.append(str(e))); cd = await c3.new_cdp_session(q)
        W = lambda: q.evaluate("async()=>{const d=await new Promise((r,j)=>{const x=indexedDB.open('worldbuildingStudio');x.onsuccess=()=>r(x.result);x.onerror=j});const n=[...d.objectStoreNames].find(s=>/world/.test(s)),l=await new Promise(r=>{const x=d.transaction(n).objectStore(n).getAll();x.onsuccess=()=>r(x.result)});d.close();const w=l.map(x=>x.world||x).at(-1);return JSON.stringify([w.settings.map(({id,...s})=>s),Object.values(w.entities).map(e=>[e.type,e.name,e.use]),{...w.setup,method:0}])}")
        pr = lambda s: q.locator(s).first.get_attribute('aria-pressed'); out = lambda: q.locator('#ezout').inner_text()
        await q.goto(U); await q.wait_for_selector('.ways'); await tap('.ways [data-v=easy]'); n = await q.locator('.ez').count() - 2; ok('かんたん設計は、一画面に5〜10の問い', '#easy' in q.url and 5 <= n <= 10, n)
        t = await q.locator('main').inner_text(); ok('一つも答えなくても、催促しない', not any(x in t for x in ['必須', '未入力', '未設定', '%', '残り']))
        for s in ['[data-a=setup][data-v=fantasy]', '[data-a=ezlevel][data-v="2"]', '[data-v="geography.terrain.islands"]', '[data-a=ezsp][data-v=elf]', '[data-v="magic.exists.%s"]' % (await q.evaluate("document.querySelector('[data-v^=\"magic.exists.\"]').dataset.v")).split('.')[-1], '[data-v="foundation.tone.quiet"]']:
            await tap(s)
            if await pr(s) != 'true': ok('かんたん設計：1回で選べる ' + s, False)
        t = await out(); ok('同じ画面で、資料ができていく', all(x in t for x in ['ファンタジー', '中世', '群島', 'エルフ', '静かな日常']), t)
        await tap('[data-fk=zname]'); await q.keyboard.type('霧灯の島々'); await tap('#zsp'); await q.keyboard.type('霧を食べる人々'); await tap('[data-a=ezspadd]'); t = await out(); ok('自由に書いたものも入る', '霧灯の島々' in t and '霧を食べる人々' in t, t)
        await tap('[data-a=ezsp][data-v=elf]'); ok('種族は、もう一度押すと外れる', await pr('[data-a=ezsp][data-v=elf]') == 'false' and 'エルフ' not in await out()); await tap('[data-a=ezsp][data-v=elf]')
        await tap('[data-a=eznone]'); ok('「この世界には無い」と決められる', '存在しない' in await out()); await tap('[data-v^="magic.exists."]'); ok('無いと決めたあとでも、1回で選び直せる', '存在しない' not in await out() and await pr('[data-a=eznone]') == 'false' and await pr('[data-v^="magic.exists."]') == 'true')
        k = await q.locator('[data-v^="foundation.tone."]').count(); await tap('[data-v="rep:foundation.tone"]'); ok('ほかの候補も開ける', await q.locator('[data-v^="foundation.tone."]').count() > k)
        await q.wait_for_timeout(700); w0 = await W(); m = []
        for v, sel in [('free', '.mt [data-v=free]'), ('full', '.mt [data-v=full]'), ('easy', '.mt [data-v=easy]')]:
            await tap(sel); await q.wait_for_timeout(700); m.append(await W() == w0)
        ok('設計方法を変えても、決めたことは一つも変わらない', all(m), m); ok('かんたん設計に戻ると、選んだものが見えている', await pr('[data-v="geography.terrain.islands"]') == 'true')
        await q.goto(U); await q.reload(); await q.wait_for_selector('main h2'); ok('次に開いたときも、かんたん設計から', await q.locator('.ez').count() > 5); cnt = {}
        for v in ['free', 'full']:
            await q.evaluate("location.hash='map'"); await q.wait_for_timeout(150); await tap(f'.mt [data-v={v}]'); await q.evaluate("location.hash='c-housing'"); await q.wait_for_timeout(200); a = await q.locator('.f').count(); await tap('.f[data-k="housing.home_type@~"] .fh'); cnt[v] = (a, await q.locator('.f[data-k="housing.home_type@~"] .op button').count()); await tap('.f[data-k="housing.home_type@~"] .fh')
        full = await q.evaluate("fetch('data/bundle.json').then(r=>r.json()).then(b=>{const f=b.cats.find(c=>c.id==='housing').subs.flatMap(s=>s.fields);return[f.filter(x=>!x.entity).length,f.find(x=>x.id==='housing.home_type').options.length]})")
        ok('じっくりは代表的な項目と候補から、詳細はすべて', cnt['free'][0] < cnt['full'][0] == full[0] and cnt['free'][1] < cnt['full'][1], (cnt, full))
        # 選ぶ操作の5条件：押した場所が動かない・二重に反応しない・素早い二度押しで外れない・一つだけ選ぶ項目・文字を打った直後
        async def at(s, center=True):
            e = q.locator(s).first
            if center: await e.evaluate("e=>e.scrollIntoView({block:'center'})"); await q.wait_for_timeout(180)
            r = await e.bounding_box(); return r['x'] + r['width'] / 2, r['y'] + 20
        async def hit(x, y, gap=40):
            await cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]}); await q.wait_for_timeout(gap); await cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        async def drift(sels):
            o = []
            for s in sels: p0 = await at(s); await hit(*p0); await q.wait_for_timeout(150); o.append(round((await at(s, False))[1] - p0[1]))
            return o
        await q.evaluate("location.hash='c-clothing'"); await q.wait_for_timeout(200); await tap('.f[data-k="clothing.daily@~"] .fh'); L = [f'[data-v="{v}"]' for v in await q.locator('.f[data-k="clothing.daily@~"] .op button').evaluate_all('e=>e.map(x=>x.dataset.v)')]
        d = await drift(L); ok('複数選択：全部を続けて選んでも、押した場所が動かない', not any(d) and [await pr(s) for s in L] == ['true'] * len(L), d); d = await drift(L); ok('続けて外しても動かない', not any(d) and [await pr(s) for s in L] == ['false'] * len(L), d)
        p0 = await at(L[1]); await hit(*p0); await q.wait_for_timeout(90); await hit(*p0); await q.wait_for_timeout(200); ok('素早い二度押しでも、選んだまま', await pr(L[1]) == 'true'); await q.wait_for_timeout(400); await hit(*p0); await q.wait_for_timeout(150); ok('少し間を置いた1回で外れる', await pr(L[1]) == 'false')
        await tap('.f[data-k="clothing.daily@~"] [data-b=free]'); await q.keyboard.type('麻の上着'); d = await drift(L[2:3]); ok('文字を打った直後の1回で選べて、文字も残り、動かない', await pr(L[2]) == 'true' and not any(d) and '麻の上着' in await q.locator('.f[data-k="clothing.daily@~"] .fh .v').inner_text(), d)
        await q.evaluate("location.hash='c-politics'"); await q.wait_for_timeout(200); await tap('.f[data-k="politics.government@~"] .fh'); L = [f'[data-v="{v}"]' for v in (await q.locator('.f[data-k="politics.government@~"] .op button').evaluate_all('e=>e.map(x=>x.dataset.v)'))[:4]]
        d = await drift(L); a = [await pr(s) for s in L]; ok('単一選択：選び直すと、最後の一つだけが残る。動かない', a == ['false'] * 3 + ['true'] and not any(d), (a, d)); d = await drift(L[3:]); ok('単一選択：もう1回のタップで外れる', await pr(L[3]) == 'false' and not any(d), d); await c3.close()
        # 保存領域が使えないとき
        c2 = await b.new_context(); await c2.add_init_script("Object.defineProperty(window,'indexedDB',{value:undefined})"); p3 = await c2.new_page(); await p3.goto(U); await p3.wait_for_selector('.atlas'); ok('保存できない環境では、はっきり知らせる', '保存できません' in await txt(p3.locator('#notice')))
        ok('JavaScriptのエラーがない', not errs, errs[:4]); ok('外部への通信がない', not ext, ext[:3]); await b.close()
    print(f'{sum(res)}/{len(res)}'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
