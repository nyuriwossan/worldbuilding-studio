"""点検・書き出し・作品管理の通し試験。使い方は ui.py と同じ。"""
import asyncio, json, os, sys, tempfile
from playwright.async_api import async_playwright
U = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8123/'); ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); res = []; TMP = tempfile.mkdtemp()
def ok(name, cond, note=''): res.append(bool(cond)); print('OK' if cond else 'NG', name, '' if cond else f'→ {str(note)[:500]}')
DB = """async()=>{const d=await new Promise(r=>{const q=indexedDB.open('worldbuildingStudio');q.onsuccess=()=>r(q.result)});const l=await new Promise(r=>{const q=d.transaction('worlds').objectStore('worlds').getAll();q.onsuccess=()=>r(q.result)});d.close();return JSON.stringify(l.map(w=>({id:w.id,title:w.meta.title,setup:w.setup,settings:w.settings,entities:w.entities,marks:w.marks})))}"""
async def main():
    async with async_playwright() as p:
        exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
        b = await p.chromium.launch(executable_path=exe, args=['--no-sandbox']); errs = []; ext = []
        async def fresh(**k):
            c = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, accept_downloads=True, **k); g = await c.new_page(); g.set_default_timeout(6000); g.on('pageerror', lambda e: errs.append(str(e))); g.on('request', lambda r: ext.append(r.url) if not r.url.startswith((U, 'data:', 'blob:')) else None); return c, g
        c, g = await fresh(permissions=['clipboard-read', 'clipboard-write'])
        L = lambda s: g.locator(s)
        async def go(h): await g.evaluate('h=>{location.hash=h}', h); await g.wait_for_timeout(200)
        async def tap(s): await L(s).first.evaluate("e=>e.scrollIntoView({block:'center'})"); await g.wait_for_timeout(170); await L(s).first.tap(); await g.wait_for_timeout(170)
        out = lambda: L('#outtext').input_value(); clip = lambda: g.evaluate('navigator.clipboard.readText()'); T = lambda s='main': L(s).inner_text()
        async def save(sel):
            async with g.expect_download() as d: await tap(sel)
            d = await d.value; f = os.path.join(TMP, d.suggested_filename); await d.save_as(f); return d.suggested_filename, open(f, encoding='utf-8').read()
        # 白紙から：何も決めていなくても、不備として扱わない
        await g.goto(U); await g.wait_for_selector('.atlas'); await go('check'); t = await T(); ok('点検：白紙では何も指摘しない', '見つかっていません' in t and await L('.ck').count() == 0, t); await go('export'); ok('書き出し：白紙では空と伝える', 'まだ決めたことがありません' in await T() and await L('[data-a=ocopy]').count() == 0)
        await go('map'); await tap('.ways [data-v=easy]'); await tap('[data-fk=zname]'); await g.keyboard.type('霧灯'); await tap('[data-v="geography.terrain.islands"]'); await tap('#main a[href="#export"]'); t = await out(); ok('かんたん設計から、そのまま書き出せる', t == '# 霧灯\n\n## 地理・自然\n\n- **主な地形**：群島・海岸\n', t)
        await go('map'); await tap('.mt [data-v=free]'); await go('base'); await tap('main [data-a=opensample]'); await g.wait_for_timeout(500); await go('sheet'); ok('まとめから、書き出しと点検へ行ける', await L('.acts a').count() == 2)
        # 書き出し
        await go('export'); md = await out(); await tap('[data-a=ocopy]'); ok('Markdown：全文コピー', await clip() == md and '# 霧の三国' in md and 'コピーしました' in await T('#toast')); n, f = await save('[data-a=osave]'); ok('Markdown：ファイルに保存', f == md and n == '霧の三国_設定資料.md', n)
        await tap('[data-a=ofmt][data-v=txt]'); tx = await out(); n, f = await save('[data-a=osave]'); ok('テキスト：記号の少ない形で保存', f == tx and n.endswith('.txt') and '■ 世界の基礎' in tx and '**' not in tx, n)
        ok('設定していない項目と、候補の説明が混ざらない', not any(x in md + tx for x in ['未設定', '未入力', 'undefined', 'ヒント']) and '海や湖に浮かぶ' not in md)
        await tap('[data-v=out-range]'); await tap('[data-a=ocat][data-v=economy]'); t = await out(); ok('カテゴリを外せる', '経済・通貨' not in t and '食文化' in t); await tap('[data-a=ocatall]')
        await tap('[data-a=otgt]:has-text("リューヴ王国")'); t = await out(); ok('国を選ぶと、関わる設定だけになる', 'リューヴ王国では' in t and 'ノクス港では' in t and 'ハルト自由市連合では' not in t and '食文化' in t); await tap('[data-a=oflag][data-v=common]'); t = await out(); ok('世界共通の設定を外せる', '食文化' not in t and 'リューヴ王国では' in t, t); await tap('[data-a=otgt]:has-text("リューヴ王国")'); ok('選択を解くと、全部に戻る', '食文化' in await out())
        await tap('[data-a=oflag][data-v=todo]'); ok('未決定の一覧を外せる', '信仰の分布' not in await out()); await tap('[data-a=oflag][data-v=todo]')
        await tap('[data-a=ofmt][data-v=ask]'); await tap('[data-a=oask][data-v=grow]'); await tap('[data-b=oextra]'); await g.keyboard.type('冬の食事を考えたい'); t = await out(); ok('依頼文：確定設定と補完案を区別するよう頼む', all(x in t for x in ['## 確定設定', '補完案', '【補完】', '【発展】', '3. 冬の食事を考えたい', '## まだ決めていないこと']) and '【整理】' not in t, t[:600]); await tap('[data-a=ocopy]'); ok('依頼文：全文コピー', await clip() == t)
        # 利用目的とロアブックの形式
        plain = await out(); cut = lambda t: t[t.rindex('\n## 確定設定\n'):]; w0 = await g.evaluate(DB)
        ok('利用目的と形式は、はじめは「指定しない」でたたんである', 'ロアブック' not in plain and await L('[data-a=oone]').count() == 0 and '利用目的：指定しない' in await T() and 'ロアブックの出力形式：指定しない' in await T())
        await tap('[data-v=out-use]'); await tap('[data-v=out-lore]'); ok('8つの利用目的と、6つの形式から選べる', await L('[data-k=use]').count() == 8 and await L('[data-k=lore]').count() == 6)
        await tap('[data-k=use][data-v=visual]'); t = await out(); ok('ビジュアルモード：場面・場所・時間帯・背景の整理を頼む', all(x in t for x in ['ZETA・ビジュアルモード', '場所・時間帯', '背景として描ける形']) and '【ロアブック】' not in t)
        same = []
        for v in ['md', 'txt', 'json', 'any']: await tap(f'[data-k=lore][data-v={v}]'); t = await out(); same.append((v, '【ロアブック】' in t, cut(t) == cut(plain), '3. 【ロアブック】' in t or '4. 冬の食事' in t))
        ok('形式を選ぶとロアブックも頼み、確定設定の部分は変わらない', all(x[1] and x[2] for x in same), same)
        await tap('[data-k=lore][data-v=other]'); t = await out(); await tap('[data-b=onote][data-k=lore]'); await g.keyboard.type('一行に一項目'); u = await out(); ok('その他は、書いたときだけ依頼文に入る', '【ロアブック】' not in t and '一行に一項目' in u and '一行に一項目' in await T('#out-lore-n') and await g.evaluate("document.activeElement.dataset.k") == 'lore', u[:300]); ok('自由な頼みごとと、補完・発展の選択が残る', all(x in u for x in ['冬の食事を考えたい', '【補完】', '【発展】']))
        await tap('[data-a=ocopy]'); ok('用途つきの依頼文も、全文コピーできる', await clip() == u); await tap('[data-k=use][data-v=""]'); await tap('[data-k=lore][data-v=""]'); ok('指定しないに戻すと、元の依頼文になる', await out() == plain); ok('用途と形式を選んでも、作品のデータは変わらない', await g.evaluate(DB) == w0); ok('JSONの保存は、データへまとめた', await L('[data-a=ofmt]').count() == 3 and await L('#main a[href="#data"]').count() == 1)
        # 点検
        await go('check'); before = await g.evaluate("location.hash"); t = await T(); ok('要確認と深掘り提案を分けて出す', '要確認' in t and '深掘り提案' in t and '力を禁じる土地に、能力者の学校がある' in t); ok('提案は3つまでに絞って見せる', await L('.ck.C').count() == 3); await tap('[data-v=ck-c]'); ok('ほかの提案も開ける', await L('.ck.C').count() > 3)
        await tap('.ck.B [data-a=jump]'); await g.wait_for_timeout(200); k = await g.evaluate("[...document.querySelectorAll('.f')].filter(x=>x.querySelector('.ed')).map(x=>x.dataset.k)"); ok('知らせから、その値を決めた場所へ行ける', any(x.startswith('magic.law@') and x != 'magic.law@~' for x in k), k)
        await tap('.f[data-k^="magic.law@"] .op [aria-pressed=true]'); await go('check'); ok('設定を変えると、知らせが消える', await L('.ck.B').count() == 0); await tap('#undo'); ok('元に戻すと、また知らせる', await L('.ck.B').count() == 1)
        await tap('.ck.B [data-s=ignored]'); ok('意図どおりにすると、指摘から外れる', await L('.ck.B').count() == 0 and '意図どおり・見送ったもの（1）' in await T()); await tap('[data-v=ck-ok]'); await tap('[data-b=cknote]'); await g.keyboard.type('学校は隠されている'); await go('export'); await tap('[data-a=ofmt][data-v=ask]'); t = await out(); ok('意図した食い違いとして、依頼文に添える', '## 承知のうえの食い違い' in t and '学校は隠されている' in t, t[-300:])
        await go('check'); await tap('.ck.C [data-s=held]'); ok('あとで考えるものに移せる', 'あとで考えるもの（1）' in await T()); await g.wait_for_timeout(800); await g.reload(); await g.wait_for_selector('.ck'); t = await T(); ok('対応は、開き直しても残る', 'あとで考えるもの（1）' in t and '意図どおり・見送ったもの（1）' in t)
        # 作品
        await go('data'); await g.wait_for_selector('.wk'); n0 = await L('.wk').count(); ok('保存した作品が一覧に出る', n0 == 2 and 'いま開いている' in await T('#wlist'), n0); ok('細かい操作は、最初は見せない', await L('[data-a=wdel]').count() == 0)
        W = lambda name: f'.wk:has(h3:text-is("{name}"))'
        n, js = await save(W('霧の三国') + ' [data-a=wsave]'); ok('JSONで保存', n.startswith('霧の三国_再編集用_20') and json.loads(js)['format'] == 'worldbuilding-studio.world' and '学校は隠されている' in js, n)
        await tap(W('霧の三国') + ' [data-a=flag]'); await tap(W('霧の三国') + ' [data-a=wjson]'); ok('JSONを全文コピー', json.loads(await clip())['id'] == json.loads(js)['id']); await tap(W('霧の三国') + ' [data-a=wname]'); await L('#wn').fill('長編の舞台'); await tap('[data-a=wname2]'); await g.wait_for_timeout(300); ok('作品名を変えても、世界の名前は変わらない', '長編の舞台' in await T('#wlist') and '世界の名前：霧の三国' in await T('#wlist'), await T('#wlist'))
        await tap(W('霧灯') + ' [data-a=flag]'); await tap(W('霧灯') + ' [data-a=wname]'); await L('#wn').fill('短編'); await g.keyboard.press('Enter'); await g.wait_for_timeout(400); ok('開いていない作品の名前も変えられる', '短編' in await T('#wlist') and await L('.wk').count() == 2)
        await tap(W('長編の舞台') + ' [data-a=wcopy]'); await g.wait_for_timeout(300); ok('複製できる', await L('.wk').count() == 3 and '長編の舞台（写し）' in await T('#wlist'))
        await tap(W('短編') + ' [data-a=wdel]'); ok('削除の前に確かめる', '削除する' in await T('#dlg') and await L('#dlg [data-a=wsave]').count() == 1); await tap('[data-a=wdel2]'); await g.wait_for_timeout(300); a = await L('.wk').count(); await tap('[data-a=undel]'); await g.wait_for_timeout(300); ok('削除と、その取り消し', a == 2 and await L('.wk').count() == 3 and '短編' in await T('#wlist'), a)
        await tap(W('長編の舞台') + ' [data-a=wdel]'); await tap('[data-a=wdel2]'); await g.wait_for_timeout(500); t = await T('#wlist'); ok('開いている作品を消すと、ほかの作品が開く', await L('.wk').count() == 2 and t.count('いま開いている') == 1, t); await tap('[data-a=undel]'); await g.wait_for_timeout(500); ok('取り消すと、開いていた作品に戻る', '長編の舞台' in await T('.wk:has(.tag)')); await g.wait_for_timeout(700); await g.reload(); await g.wait_for_selector('.wk'); ok('消した作品が、自動保存で復活も重複もしない', await L('.wk').count() == 3, await T('#wlist'))
        cd = await c.new_cdp_session(g); s = W('短編') + ' [data-a=flag]'; o0 = await L(s).get_attribute('aria-expanded'); await L(s).evaluate("e=>e.scrollIntoView({block:'center'})"); await g.wait_for_timeout(200); r = await L(s).bounding_box(); x, y = r['x'] + 20, r['y'] + 20
        await cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]}); await g.evaluate("(()=>{const y=scrollY;dispatchEvent(new Event('hashchange'));scrollTo(0,y)})()"); await g.wait_for_timeout(60); await cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await g.wait_for_timeout(200); ok('触れている間に画面が描き直されても、1回で反応する', await L(s).get_attribute('aria-expanded') != o0, o0)
        # リセットと新規作成
        others = "id=>("+DB+")().then(t=>JSON.stringify(JSON.parse(t).filter(w=>w.id!==id)))"; cid = await L('.wk:has(.tag) [data-a=wsave]').first.get_attribute('data-v'); o1 = await g.evaluate(others, cid); m1 = await g.evaluate(DB); await tap('[data-a=wreset]'); t = await T('#dlg'); ok('リセットの前に確かめ、控えも案内する', 'すべて消す' in t and '長編の舞台' in t and 'ほかの作品は、そのままです' in t and '元に戻す' in t and await L('#dlg [data-a=wsave]').count() == 1, t); await tap('#dlg [data-a=close]'); ok('確認で閉じれば、何も消えない', await g.evaluate(DB) == m1)
        await tap('[data-a=wreset]'); n, x = await save('#dlg [data-a=wsave]'); ok('リセットの前に、その場でJSONを保存できる', json.loads(x)['id'] == cid and len(json.loads(x)['settings']) > 20 and await L('#dlg[open]').count() == 1); await tap('[data-a=wreset2]'); await g.wait_for_timeout(700)
        m = [w for w in json.loads(await g.evaluate(DB)) if w['id'] == cid][0]; ok('リセットは、いまの作品だけを白紙にする', m['settings'] == [] and m['entities'] == {} and m['title'] == '長編の舞台' and await g.evaluate(others, cid) == o1 and await L('.wk').count() == 3, m); ok('リセット後は、もう押せない', await L('[data-a=wreset]').is_disabled())
        await tap('#toast [data-a=undo]'); await g.wait_for_timeout(700); ok('リセットを取り消せる', await g.evaluate(DB) == m1); await tap('[data-a=newworld]'); await g.wait_for_timeout(500); await go('data'); await g.wait_for_timeout(300); ok('新規作成は、いまの作品を残したまま一つ増える', await L('.wk').count() == 4 and '長編の舞台' in await T('#wlist') and await g.evaluate(others, cid) != o1); await tap(W('長編の舞台') + ' [data-a=wopen]'); await g.wait_for_timeout(500); await go('data'); await g.wait_for_timeout(300); ok('白紙のまま離れた作品は、一覧に残さない', await L('.wk').count() == 3)
        n, bk = await save('[data-a=wbackup]'); ok('全作品の控え', len(json.loads(bk)['worlds']) == 3 and n.startswith('世界観設計工房_全作品の控え_'), n)
        # 読み込み
        async def imp(text, name='x.json'):
            await go('data')
            if await L('#impfile').count() == 0: await tap('[data-v=imp]')
            f = os.path.join(TMP, name); open(f, 'w', encoding='utf-8').write(text); await L('#impfile').set_input_files(f); await g.wait_for_selector('#dlg[open]'); return await T('#dlg')
        t = await imp('これはJSONではない'); ok('読めないファイルを断り、作品に触れない', '読み込めませんでした' in t and '何も起きていません' in t, t); await tap('#dlg [data-a=close]'); t = await imp(js[:2000]); ok('途中で切れたファイルを断る', '途中で切れている' in t, t); await tap('#dlg [data-a=close]')
        t = await imp(bk); ok('控えの中身を、取り込む前に見せる', '控えの中の作品（3）' in t and '同じ作品があります' in t, t); await tap('[data-a=impgo]'); await g.wait_for_timeout(400); ok('同じ内容の作品は増やさない', await L('.wk').count() == 3 and 'そのままです' in await T('#toast'), await T('#toast'))
        t = await imp(js); await tap('[data-a=impgo]'); await g.wait_for_timeout(600); await go('data'); await g.wait_for_timeout(300); t = await T('#wlist'); ok('内容の違う同じ作品は、上書きせず別に足す', await L('.wk').count() == 4 and '霧の三国（読み込み）' in t, t)
        # 別の端末（空の環境）へ、貼り付けで引っ越す
        c2, g2 = await fresh(); g1, g = g, g2; await g.goto(U + '#data'); await g.wait_for_selector('#main h2'); await tap('[data-v=imp]'); await L('#imptext').fill('```json\n' + bk + '\n```'); await tap('[data-a=imptext]'); await tap('[data-a=impgo]'); await g.wait_for_timeout(500); t = await T('#wlist'); ok('別の端末へ、控えの貼り付けで引っ越せる', all(x in t for x in ['短編', '長編の舞台', '長編の舞台（写し）']), t); await tap(W('短編') + ' [data-a=wopen]'); await g.wait_for_timeout(400); ok('引っ越した作品を開ける', '霧灯' in await T('main h2'))
        await go('export'); await g.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined});window.__c='';document.addEventListener('copy',()=>{window.__c=getSelection().toString()||document.activeElement.value})"); await tap('[data-a=ocopy]'); ok('新しいコピー機能がない環境でも、全文をコピーできる', await g.evaluate('window.__c') == await out())
        # 悪意のあるJSON
        x = json.loads(js); x['id'] = '"><img src=x onerror=window.__x=1>'; e = list(x['entities'].values())[0]; ev = '\'"><img src=x onerror=window.__x=1>'; x['entities'][ev] = {**e, 'id': ev, 'name': ev, 'links': [{'to': e['id'], 'kind': ev}]}; x['settings'].append({'id': ev, 'field': 'food.alcohol', 'state': 'set', 'picks': ['food.alcohol.zzz'], 'labels': {'food.alcohol.zzz': ev}, 'scope': ev, 'free': ev}); x['meta']['title'] = ev; x['setup']['specials'] = [ev]; x['setup']['note'] = ev; x['marks'] = {ev: {'status': 'ignored', 'note': ev}}
        t = await imp(json.dumps(x)); await tap('[data-a=impgo]'); await g.wait_for_timeout(400)
        for h in ['easy', 'map', 'base', 'entries', 'sheet', 'export', 'check', 'data', 'c-food'] + ['e-' + i for i in await g.evaluate("[...new DOMParser().parseFromString(document.body.innerHTML,'text/html').querySelectorAll('a[href^=\"#e-\"]')].map(a=>a.getAttribute('href').slice(3))")]: await go(h)
        await go('entries')
        for i in range(await L('main a[href^="#e-"]').count()): await go('entries'); await L('main a[href^="#e-"]').nth(i).tap(); await g.wait_for_timeout(80)
        ok('読み込んだJSONに書かれた命令を、実行しない', await g.evaluate('window.__x===undefined&&!document.querySelector("img")'))
        # 読み込んだデータだけの不整合を、点検で直す
        y = json.loads(js); y['id'] = 'broken'; y['meta']['title'] = '不整合'; y['settings'] += [{'id': 'd1', 'field': 'food.staple', 'state': 'set', 'picks': ['food.staple.meat']}, {'id': 'd2', 'field': 'food.staple', 'state': 'set', 'picks': ['food.staple.bean'], 'scope': 'nowhere'}]
        t = await imp(json.dumps(y)); ok('気をつけることを、取り込む前に知らせる', '見つからない登録' in t and '二重' in t, t); await tap('[data-a=impgo]'); await g.wait_for_timeout(400); await go('check'); a = await L('.ck.A').count(); await tap('[data-a=ckremake]'); await tap('.ckv:has-text("魚介") [data-a=ckkeep]'); ok('選んで直すと、矛盾が消える', a == 2 and await L('.ck.A').count() == 0, a); await tap('#undo'); ok('直したことも、元に戻せる', await L('.ck.A').count() == 1); await c2.close(); g = g1
        # 検証版の保存領域からの引き継ぎ
        c3, g = await fresh(); await g.goto(U + 'README.md'); await g.evaluate("js=>new Promise(r=>{const q=indexedDB.open('worldbuildingStudio-dev',1);q.onupgradeneeded=()=>{q.result.createObjectStore('worlds',{keyPath:'id'});q.result.createObjectStore('meta',{keyPath:'key'})};q.onsuccess=()=>{const t=q.result.transaction(['worlds','meta'],'readwrite');t.objectStore('worlds').put({...JSON.parse(js),rev:4});t.objectStore('worlds').put({...JSON.parse(js),id:'w9',rev:2});t.objectStore('meta').put({key:'current',id:JSON.parse(js).id});t.oncomplete=()=>{q.result.close();r()}}})", js)
        await g.goto(U); await g.wait_for_selector('.atlas'); ok('これまでの検証版の作品を引き継ぐ', '2作品を引き継ぎました' in await T('#notice') and '霧の三国' in await T('main h2'), await T('#notice')); await go('data'); await g.wait_for_selector('.wk'); ok('引き継ぎは一度だけ', await L('.wk').count() == 2); await g.reload(); await g.wait_for_selector('.wk'); ok('開き直しても増えない', await L('.wk').count() == 2 and '引き継ぎ' not in await T('#notice')); await c3.close(); g = g1
        # ホーム画面・使い方
        await go('base'); await tap('#main a[href="#help"]'); t = await T(); ok('使い方・保存・ホーム画面・注意・出典がある', all(x in t for x in ['使い方', '作品の保存', 'ホーム画面に置く', 'Webアプリとして開く', '注意', '出典']) and await L('.dock [aria-current]').inner_text() == '基本', t[:200])
        for standalone, made, want in [(True, False, True), (True, True, False), (False, False, False)]:
            c4, g4 = await fresh(); await g4.add_init_script(f"Object.defineProperty(navigator,'standalone',{{value:{str(standalone).lower()}}})"); await g4.goto(U); await g4.wait_for_selector('.atlas')
            if made: await g4.locator('[data-a=opensample]').tap(); await g4.wait_for_timeout(900); await g4.reload(); await g4.wait_for_selector('.atlas')
            n = await g4.locator('#notice').inner_text(); ok(f'保存場所の知らせ：Webアプリ={standalone}・作品あり={made} → {"出す" if want else "出さない"}', ('Safariとは別' in n) == want, n); await c4.close()
        # 保存場所の知らせを閉じる
        c5, g = await fresh(); await c5.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})"); await g.goto(U); await g.wait_for_selector('#homenote'); r = await L('#homenote .x').bounding_box(); w = await L('#homenote').bounding_box(); ok('閉じるボタンは右側にあり、押しやすい大きさ', r['width'] >= 44 and r['height'] >= 44 and r['x'] > w['x'] + w['width'] * .8, r)
        await g.wait_for_timeout(700); d0 = await g.evaluate(DB); await L('#homenote .x').tap(); await g.wait_for_timeout(300); h = await L('#notice').bounding_box(); ok('1回で閉じて、場所を取らない', await L('#homenote').count() == 0 and (not h or h['height'] == 0) and await g.evaluate(DB) == d0, h)
        await g.reload(); await g.wait_for_selector('.atlas'); a = await L('#homenote').count(); await g.close(); g = await c5.new_page(); g.set_default_timeout(6000); await g.goto(U); await g.wait_for_selector('.atlas'); ok('開き直しても、次の起動でも出ない', a == 0 and await L('#homenote').count() == 0)
        await tap('[data-a=opensample]'); await g.wait_for_timeout(700); await go('data'); await g.wait_for_selector('.wk'); await tap('[data-a=wreset]'); await tap('[data-a=wreset2]'); await g.wait_for_timeout(800); await g.reload(); await g.wait_for_selector('.wk'); a = await L('#homenote').count(); await tap('[data-a=newworld]'); await g.wait_for_timeout(500); await go('data'); await g.wait_for_timeout(300); await tap('.wk [data-a=wopen]'); await g.wait_for_timeout(600); await g.reload(); await g.wait_for_selector('main h2'); b2 = await L('#homenote').count(); await go('data'); await g.wait_for_timeout(300)
        await tap('.wk:has(.tag) [data-a=flag]'); await tap('.wk:has(.tag) [data-a=wdel]'); await tap('[data-a=wdel2]'); await g.wait_for_timeout(700); await g.reload(); await g.wait_for_selector('main h2'); ok('リセット・作品の切り替え・削除をしても、閉じたまま', (a, b2, await L('#homenote').count()) == (0, 0, 0), (a, b2)); await go('help'); ok('閉じたあとも、「使い方と注意」で読める', '保存場所がSafariと別' in await T() and 'JSONを保存し' in await T()); await tap('.dock a[href="#map"]')
        await g.fill('[data-fk=qn]', '閉じた後') if await L('[data-fk=qn]').count() else await go('map'); await tap('.ways [data-v=easy]') if await L('.ways').count() else None; await go('easy'); await tap('[data-fk=zname]'); await g.keyboard.type('自動保存'); await g.wait_for_timeout(800); await g.reload(); await g.wait_for_timeout(500); ok('閉じたあとも、自動保存は働く', '自動保存' in await g.evaluate(DB)); await c5.close(); g = g1
        # 大きな作品
        big = json.loads(js); big['id'] = 'big'; big['meta']['title'] = '大きな世界'
        for i in range(120): big['entities'][f'p{i}'] = {'id': f'p{i}', 'type': 'place', 'name': f'街{i}', 'use': 'active', 'parent': None, 'links': [], 'scope': [], 'era': [], 'fields': {}, 'memo': ''}
        F = [f['id'] for ct in json.load(open(ROOT + '/data/bundle.json', encoding='utf-8'))['cats'] for sb in ct['subs'] for f in sb['fields'] if f.get('options') and not f.get('entity')]; O = {f['id']: f['options'][0]['id'] for ct in json.load(open(ROOT + '/data/bundle.json', encoding='utf-8'))['cats'] for sb in ct['subs'] for f in sb['fields'] if f.get('options')}
        for i in range(120):
            for f in F[i % 5::8]: big['settings'].append({'id': f'b{i}{f}', 'field': f, 'state': 'set', 'use': 'active', 'scope': f'p{i}', 'era': None, 'picks': [O[f]]})
        await imp(json.dumps(big)); await tap('[data-a=impgo]'); await g.wait_for_timeout(1200); ms = {}
        for h in ['sheet', 'export', 'check', 'data']: ms[h] = await g.evaluate("h=>new Promise(r=>{const t=performance.now();addEventListener('hashchange',()=>requestAnimationFrame(()=>setTimeout(()=>r(Math.round(performance.now()-t)),0)),{once:true});location.hash=h})", h)
        ok(f"設定{len(big['settings'])}件でも、画面の切り替えが1秒以内 {ms}", max(ms.values()) < 1000, ms)
        ok('JavaScriptのエラーがない', not errs, errs[:4]); ok('外部への通信がない', not ext, ext[:3]); await b.close()
    print(f'{sum(res)}/{len(res)}'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
