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
        await pg.fill('#q-name', '灯の島'); await pg.fill('textarea[data-b=quick]', '灯りを売って暮らす小さな島。'); await go('sheet')
        t = await txt(pg.locator('.sheet')); ok('名前とひとことだけで、まとめが成り立つ', '灯の島' in t and '小さな島' in t and '世界の基礎' not in t, t); await shot('02_sheet_min')
        await saved(); await pg.reload(); await pg.wait_for_selector('.sheet'); ok('開き直しても残っている', '灯の島' in await txt(pg.locator('.sheet')))
        # 選ぶ・自由記入・状態
        await go('c-housing'); f = await openf('housing.light'); await f.locator('[data-v="housing.light.fire"]').click(); await f.locator('[data-b=free]').fill('鯨油の角灯')
        ok('選択と自由記入の併用', await txt(f.locator('.fh .v')) == 'ろうそく・油・薪、鯨油の角灯', await txt(f.locator('.fh .v'))); await shot('03_field')
        ok('意味とヒントが分かれて出る', await pg.locator('.f .mean').count() >= 1 and await f.locator('.hint').count() >= 5)
        ok('簡易では、詳しい項目をたたんでおく', await F('housing.sewer').count() == 0); await go('base'); await pg.locator('[data-k2=density][data-v="2"]').click(); await go('c-housing')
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
        await F('housing.light').locator('[data-a=clear]').click(); f = await openf('housing.light'); await f.locator('[data-v="housing.light.gas"]').click(); f = await openf('housing.bath'); await f.locator('[data-v="housing.bath.steam"]').click(); await F('housing.bath').locator('[data-a=lock]').click()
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
        await go('base'); await pg.locator('[data-a=switch]').click(); await pg.wait_for_selector('#dlg .nm'); ok('前の世界が残っている', '灯の島' in await txt(pg.locator('#dlg'))); await pg.locator('[data-a=switch2]').first.click(); await pg.wait_for_function("document.querySelector('main h2')?.textContent==='灯の島'"); ok('前の世界を開ける', True)
        # 幅と、押せる大きさ
        await go('base'); await pg.locator('main [data-a=opensample]').click(); await pg.wait_for_timeout(500)
        for w in (320, 390, 1100):
            await pg.set_viewport_size({'width': w, 'height': 800}); bad = []
            for h in ['map', 'base', 'entries', 'sheet', 'e-sp2', 'e-cu1', 'e-tr1'] + ['c-' + x for x in ['foundation', 'nation', 'economy', 'transport', 'housing', 'calendar']]:
                await go(h)
                if h[:2] == 'c-' or h[:2] == 'e-': await pg.evaluate("()=>{for(let i=0;i<4;i++){const x=[...document.querySelectorAll('.fh[aria-expanded=false]')][0];if(x)x.click();}}")
                o = await pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); s = await pg.evaluate("[...document.querySelectorAll('main button,main select,main input:not([type=radio]),.dock a')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43.5).length")
                if o > 0 or s: bad.append((h, o, s))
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
        await q.goto(U); await q.wait_for_selector('.atlas'); await tap('#q-name'); await q.keyboard.type('試しの島')
        await tap('main [data-a=lottery]'); ok('「おまかせで引く」が、文字を打った直後でも1回で開く', await opened() == 'H2', await opened()); ok('何もない世界では、3項目の案が出る', await q.locator('.li').count() == 3)
        await q.evaluate("window.__s=document.querySelector('[data-b=lo-add]')"); await q.select_option('[data-b=lo-add]', '5'); ok('数を変えても、選択欄を作り直さない', await q.evaluate('window.__s.isConnected') and await q.locator('.li').count() == 5)
        await tap('.li'); await tap('#logo'); ok('1回で入れられ、外した案は入らない', await opened() is False and '4項目' in await txt(q.locator('#toast')), await txt(q.locator('#toast')))
        await tap('main [data-a=lottery]'); ok('2回目も1回で開き、足さない設定になっている', await opened() == 'H2' and await q.locator('[data-b=lo-add]').input_value() == '0'); await tap('#dlg [data-a=close]'); ok('1回で閉じる', await opened() is False)
        bad = []
        for h, sel in [('c-food', 'main [data-a=lottery]'), ('base', 'main [data-a=preset]'), ('base', 'main [data-a=switch]')]:
            await q.evaluate('h=>{location.hash=h}', h); await q.wait_for_timeout(150); await tap(sel)
            if await opened() != 'H2': bad.append((h, sel, await opened(), await txt(q.locator('#toast')), await q.evaluate('scrollY'))); continue
            await tap('#dlg [data-a=close]')
        ok('ほかの小窓も、1回で開く', not bad, bad)
        await q.evaluate("location.hash='c-food'"); await q.wait_for_timeout(150); await tap('[data-b=cq]'); await q.evaluate("window.__i=document.querySelector('[data-b=cq]')"); await q.keyboard.type('酒'); ok('探す欄は、打っても作り直さない（日本語の変換が途切れない）', await q.evaluate('window.__i.isConnected&&document.activeElement===window.__i') and await q.locator('#clist .f').count() < 12); await c3.close()
        # 保存領域が使えないとき
        c2 = await b.new_context(); await c2.add_init_script("Object.defineProperty(window,'indexedDB',{value:undefined})"); p3 = await c2.new_page(); await p3.goto(U); await p3.wait_for_selector('.atlas'); ok('保存できない環境では、はっきり知らせる', '保存できません' in await txt(p3.locator('#notice')))
        ok('JavaScriptのエラーがない', not errs, errs[:4]); ok('外部への通信がない', not ext, ext[:3]); await b.close()
    print(f'{sum(res)}/{len(res)}'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
