// 前日LINE v1.2.0 文を作る部分。build.py が index.html から作る。ここを直接直さない
// 文を作る部分。型は北村さんと決めた短い形（12/23）。メールの lineText_ とは別
const KINDS=['お重','丼大','丼並','はし丼'],WD='日月火水木金土';
const pad=n=>('0'+n).slice(-2);
const jst=(add=0)=>{const d=new Date(Date.now()+9*36e5+add*864e5);return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())};
const wday=y=>new Date(y+'T00:00:00Z').getUTCDay();
const short=y=>(+y.slice(5,7))+'/'+(+y.slice(8));
const md=y=>short(y)+'('+WD[wday(y)]+')';
const hm5=t=>/^\d:/.test(t)?'0'+t:t,hm=t=>t.replace(/^0(\d:)/,'$1');
const when=y=>(y===jst()?'今日':y===jst(1)?'明日':'')+md(y);
// 半角を1、全角を2と数えた長さ。LINEの吹き出しは1行およそ全角17字
const wide=t=>[...t].reduce((n,c)=>n+(c.charCodeAt(0)<256?1:2),0);
// 商品は必ず次の行に、全角1つ下げて書く。どのスマホの書体でも商品の列がそろい、横にも伸びない
const tm=t=>hm(t)||'時間未定';
const GAP='\n　';
// 予約の商品名を短くする（北村さん 12/23）：トロチャーシュー黒・白→黒・白、焼豚の肩ロース→カタ、豚バラ→バラ。丼大・丼並はそのまま、叉焼飯→はし丼
const nick=t=>[[/(?:煮豚)?\s*トロチャーシュー\s*(?=[黒白])|煮豚\s*(?=[黒白])/g,''],[/(?:焼き?豚)?[ 　・]?肩ロース/g,'カタ'],[/(?:焼き?豚)?[ 　・]?豚バラ/g,'バラ'],[/叉焼飯\s*[（(][はハ][しシ]丼[）)]|叉焼飯|ハシ丼/g,'はし丼']].reduce((a,[x,y])=>a.replace(x,y),t);
const sp=t=>t.replace(/\s*[×x](?=\s*\d)/g,' ×');   // 「×」の左だけ半角をあける（北村さん 12/23）
// 予約の中身を品ごとに分ける（括弧の中の「・」では分けない）。長い品は括弧の前でも分ける
const items=c=>{let n=0,b='';const o=[];for(const x of c){if(x==='（'||x==='(')n++;if(x==='）'||x===')')n--;if(!n&&/[・。、]/.test(x)){o.push(b);b=''}else b+=x}
  return[...o,b].map(x=>x.trim()).filter(Boolean).flatMap(x=>wide(x)>24&&x.indexOf('（')>0?[x.slice(0,x.indexOf('（')),x.slice(x.indexOf('（'))]:[x])};
// 製造計画「弁当予定」の叉焼飯（はし丼）の行を、店頭の数の表に1列足す。行が見つからなければ足さない（画面に「読めません」と出る）
function addHashi(cnt,plan){
  const days=plan[0]||[],row=plan.find(r=>/^[^ぁ-んァ-ヶ一-龠]*(叉焼飯|[はハ][しシ]丼)\s*$/.test(r[0]||''));
  return row?cnt.map((r,i)=>{const o=[...r];while(o.length<7)o.push('');o.length=7;const k=days.indexOf(r[0]);return[...o,i?(k>0&&row[k]||'0'):'店頭 叉焼飯']}):cnt;
}
function parse(list,cnt,yoyaku){
  const H=list[0]||[],c=n=>H.indexOf(n);
  for(const n of ['キー','業者','注文番号','お届け日','仮引取','確定引取','確定受信','内容','状態','備考'])if(c(n)<0)throw new Error('予約一覧の見出し「'+n+'」が見つかりません');
  const g=(r,n)=>String(r[c(n)]??'').trim();
  const orders=list.slice(1).filter(r=>g(r,'状態')==='有効').map(r=>({id:g(r,'キー'),d:g(r,'お届け日'),v:g(r,'業者'),n:g(r,'注文番号'),k:g(r,'確定引取')?1:0,t:hm5(g(r,'確定引取')||g(r,'仮引取')),c:g(r,'内容'),s:/店頭引き渡し/.test(g(r,'確定受信')+g(r,'備考'))?1:0}));
  const CH=cnt[0]||[],ci=['店頭 重','店頭 丼大','店頭 丼並','店頭 叉焼飯'].map(n=>CH.indexOf(n)),counts={};
  cnt.slice(1).forEach(r=>{if(/^\d+\/\d+$/.test(r[0]||'')&&!(r[0] in counts))counts[r[0]]=ci.map(i=>i<0||r[i]===undefined||r[i]===''||isNaN(+r[i])?null:+r[i])});
  const rsv=yoyaku.slice(1).filter(r=>/^店頭/.test(r[8]||'')&&/^\d+[\/-]\d+[\/-]\d+$/.test(r[0]||'')).map(r=>{const p=r[0].split(/[\/-]/);return{d:p[0]+'-'+pad(p[1])+'-'+pad(p[2]),t:r[1]||'',n:r[2]||'',c:r[3]||''}});
  return{orders,counts,rsv};
}
function dayOf(D,y){
  const o=D.orders.filter(x=>x.d===y).sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:0),cnt=D.counts[short(y)]||KINDS.map(()=>null);
  const rows=D.rsv.filter(x=>x.d===y).sort((a,b)=>(hm5(a.t)||'99')<(hm5(b.t)||'99')?-1:1),num=[0,0,0,0],other=[],warn=[];
  rows.forEach(r=>{
    let n=0;const c=nick(r.c);
    for(const m of c.matchAll(/(お重|丼大|丼並|はし丼|丼)\s*[×x]\s*(\d+)/g)){num[m[1]==='丼'?2:KINDS.indexOf(m[1])]+=+m[2];n++}
    if(!n&&/お重|丼/.test(c))warn.push('予約の弁当の数が読めません：'+r.n);
    other.push([tm(r.t)+' '+r.n,...items(sp(nick(r.c)))].join(GAP));
  });
  const tento=[];
  KINDS.forEach((k,i)=>{
    const n=Math.max(cnt[i]||0,num[i]);
    if(cnt[i]!==null&&num[i]>cnt[i])warn.push(k+'は予約が'+num[i]+'個、弁当予定は'+cnt[i]+'個です。多い方で出しています');
    if(n)tento.push(k+' ×'+n+(num[i]?' うち予約'+num[i]:''));
  });
  if(cnt.includes(null))warn.push('店頭の弁当の数が読めません。弁当予定を確かめてください');
  o.filter(x=>!x.c).forEach(x=>warn.push('個数がまだ入っていない注文があります：'+x.v+' '+x.n));
  o.filter(x=>!x.t).forEach(x=>warn.push('引取時間が入っていない注文があります：'+x.v+' '+x.n));
  return{o,tento,other,warn,wait:o.filter(x=>!x.k).length};
}
const head=x=>x.v+' '+tm(x.t)+(x.s?' 店頭渡し':'');
const line=(x,tag)=>[head(x)+(tag?' '+tag:''),...(x.c||'個数 確認中').replace(/(×\d+)\s+/g,'$1\n').split('\n').map(sp)].join(GAP);
// 前に送った内容との違い
function diff(base,o){
  const was=new Map((base||[]).map(x=>[x.id,x])),tag={};
  if(base)o.forEach(x=>{const w=was.get(x.id);tag[x.id]=!w?'追加':w.c!==x.c||(w.k&&(w.t!==x.t||!x.k))?'変更':''});
  const gone=(base||[]).filter(w=>!o.some(x=>x.id===w.id));
  return{tag,gone,any:gone.length>0||Object.values(tag).some(Boolean)};
}
function textA(y,d,seizo){
  const s=[when(y)+'の予定です。'];
  if(d.o.length)s.push('【宅配】'+(d.wait?'時間は仮':'')+'\n'+d.o.map(x=>line(x)).join('\n'));
  if(d.tento.length)s.push('【店頭】\n'+d.tento.join('\n'));
  if(d.other.length)s.push('【予約】\n'+d.other.join('\n'));
  s.push('【製造】\n'+(seizo.trim()||'なし'));
  return s.join('\n\n');
}
function textB(y,d,base,again){
  const f=diff(base,d.o);
  return when(y)+'の宅配\n'+(again?'変更があります。':'引取時間が確定しました。')+'\n\n'+[...d.o.map(x=>line(x,f.tag[x.id])),...f.gone.map(w=>line(w,'取消'))].join('\n');
}
// いまの状態。a・b＝前にコピーした記録
function state(d,a,b){
  const last=[a,b].filter(Boolean).sort((p,q)=>q.at-p.at)[0]||null;
  const f=diff(last&&last.o,d.o),done=!!last&&(last.kind==='b'||last.o.every(x=>x.k));
  const ready=!d.wait&&(d.o.length>0||f.gone.length>0);
  return{last,f,done,ready,again:done&&f.any&&last.o.length>0,need:ready&&(!last?false:!done||f.any)};
}
