// v1の見本を移行し、Phase 2の機能（通貨・賃金・時代・文化圏・適用しない）が見える見本を作る。
import fs from 'node:fs';import {migrate,addEntity,ensureRec,setPicks} from '../src/core/model.js';import {indexDict} from '../src/core/dict.js';
const d=indexDict(JSON.parse(fs.readFileSync('data/bundle.json')));const w=migrate(JSON.parse(fs.readFileSync('tests/fixtures/v1-mist.world.json')));
const F=id=>d.fields.get(id),put=(id,c,v)=>{const r=ensureRec(w,F(id),c);if(Array.isArray(v))setPicks(r,v.map(x=>id+'.'+x),d);else Object.assign(r,v);return r;};
w.meta.title='霧の三国';w.meta.memo='見本';w.setup={...w.setup,modes:['fantasy'],specials:['魔法'],density:1};
put('foundation.name',{},{text:'霧の三国'});put('foundation.concept',{},{text:'一年の半分を霧に包まれた湾で、灯りの色を頼りに暮らす人々の世界。'});
// 曜日の食い違いは試験用の仕掛けだったので、見本では七曜に直す
put('calendar.weekday_names',{},{rows:[...'灯潮霧帆鐘塩星'].map(x=>({c1:x+'の日'}))});w.settings=w.settings.filter(s=>!(s.field==='calendar.week_days'&&s.scope));
const cu=w.entities.cu1;cu.name='リラ';cu.fields['economy.cu_units']={state:'set',use:'active',rows:[{name:'霧銭',ratio:1,form:'小さな銅貨',use:'市場の買い物'},{name:'銀リラ',ratio:20,form:'銀貨',use:'賃金と家賃'}]};
const m=(n,unit)=>({n,cur:'cu1',unit});
put('economy.wages',{},{rows:[{job:'港の荷運び',pay:m(3,'銀リラ'),per:'日',inkind:'昼の汁物'},{job:'灯台守の見習い',pay:m(14,'銀リラ'),per:'週',inkind:'部屋'},{job:'霧詠み',pay:m(2,'銀リラ'),per:'一仕事'}]});
put('economy.prices',{},{rows:[{item:'燻した魚と芋の皿',price:m(9,'霧銭'),quality:'港の屋台'},{item:'相部屋の一泊',price:m(1,'銀リラ')},{item:'油を通した外套',price:m(24,'銀リラ'),note:'親から譲ることが多い'}]});
const era=addEntity(w,'era','大霧以前',{id:'era1'});era.fields['history.er_feature']={state:'set',use:'active',text:'霧がまだ、冬の朝だけのものだった頃。'};
put('housing.light',{era:'era1'},['moon']);put('magic.exists',{era:'era1'},{state:'absent'});put('magic.exists',{},['rare']);
const c=addEntity(w,'culture','灯読みの習わし',{id:'cul1',links:[{to:'sp1',kind:'担い手'},{to:'sp2',kind:'担い手'},{to:'n1',kind:'広がる土地'}]});put('nation.cl_shared',{entity:'cul1'},['custom','memory']);
put('species.living',{scope:'n2'},{}).use='blocked';
const t=addEntity(w,'transport','霧笛船',{id:'tr1'});put('transport.tr_speed',{entity:'tr1'},{num:60,unit:'km/日'});put('transport.tr_risk',{entity:'tr1'},['delay']);
w.dictionaryVersion=d.version;fs.writeFileSync('samples/mist.world.json',JSON.stringify(w,null,1)+'\n');
const s=migrate(JSON.parse(fs.readFileSync('tests/fixtures/v1-small.world.json')));s.dictionaryVersion=d.version;fs.writeFileSync('samples/small.world.json',JSON.stringify(s,null,1)+'\n');
