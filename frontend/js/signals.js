// Use the same sidebar, toolbar, grouped rows and scrolling as Tasks.
// An acknowledgment is tied to a specific observation, not a list offset.
function signalRow28(s){
 const section=({ops:'Локации',sales:'Заказы',plan:'Планирование',review:'Reviews',cash:'Финансы',finance:'Payroll',hr:'HR',connect:'Подключения'})[s.key];
 const label=s.seen?'Отметить непрочитанным':'Отметить прочитанным';
 return '<article class="sigRow28'+(s.seen?' read':'')+'">'+
  btn('ai24Jump',s.key,ico(team24[s.key][1],15)+'<span>'+esc(section)+'</span>','sigSource28','Открыть раздел «'+section+'»')+
  btn('ai24Jump',s.key,'<span>'+esc(s.title)+'</span><small>'+esc(s.detail)+'</small>','sigText28','Открыть раздел · '+s.title)+
  '<div class="sigActions28">'+btn('ai24Inspect',s.stamp,ico('sparkles',13)+'Проверить','tkSoft25','Проверить с агентом · '+s.title)+
  ib(s.seen?'ai24Unseen':'ai24Seen',s.stamp,s.seen?'mail':'check',label,'',15)+
  ib('ai24Jump',s.key,'arrow-up-right','Перейти в раздел «'+section+'»','',15)+'</div></article>'
}
function signalGroup28(key,title,rows){
 if(!rows.length)return '';
 const open=!(f.signalFolds28||[]).includes(key);
 const mark={bad:'octagon-alert',warn:'triangle-alert',read:'check-check'}[key];
 const badge='<span class="sigIcon28">'+ico(mark,14)+'</span>';
 const label=ico(open?'chevron-down':'chevron-right',12)+badge+'<b>'+title+'</b><small>'+number(rows.length)+'</small>';
 return '<section class="tkGroup25 sigGroup28-'+key+'"><div class="tkGroupHead25">'+
  btn('ai24Fold',key,label,'',title,'aria-expanded="'+open+'"')+'</div>'+
  (open?rows.map(signalRow28).join(''):'')+'</section>'
}
function signalTime28(){
 return new Date(aiState24.scanned).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tashkent'})
}
function aiAlerts24(){
 const rows=aiState24.signals,fresh=rows.filter(x=>!x.seen),urgent=rows.filter(x=>x.severity==='bad');
 const filter=f.signalFilter28||'all';
 const sections=[['all','Все',rows],['new','Непрочитанные',fresh],['bad','Срочные',urgent]];
 const current=sections.find(([key])=>key===filter)?.[2]||rows;
 const tabs=sections.map(([k,t,r])=>btn('ai24Filter',k,t+'<small>'+number(r.length)+'</small>','',t,'aria-pressed="'+(k===filter)+'"')).join('');
 const readAll=btn('ai24Seen','all',ico('check-check',14)+'Прочитать все','tkNew25','Прочитать все',fresh.length?'':'disabled');
 const groups=signalGroup28('bad','Срочно',current.filter(x=>!x.seen&&x.severity==='bad'))+
  signalGroup28('warn','Требуют внимания',current.filter(x=>!x.seen&&x.severity!=='bad'))+
  signalGroup28('read','Прочитанные',current.filter(x=>x.seen));
 const empty=filter==='new'?'Все сигналы прочитаны':filter==='bad'?'Срочных сигналов нет':'Активных сигналов нет';
 return '<section id="signals28"><div class="tkTop25"><h1>Сигналы</h1><span class="spacer"></span>'+readAll+'</div>'+
  '<div class="tkTools25"><div class="tkRow25"><div class="tkStrip25">'+tabs+'</div><span class="spacer"></span>'+
  '<div class="sigScan28"><small title="Проверка каждые 30 секунд, пока открыто приложение">Проверено в <time>'+signalTime28()+'</time> · Ташкент</small>'+
  ib('ai24Scan','','refresh-cw','Проверить сейчас','',14)+'</div></div></div>'+
  '<div class="tkBody25 a24list">'+(groups||'<div class="tkEmpty25">'+ico('bell',23)+'<strong>'+empty+'</strong>'+
  (filter!=='all'&&rows.length?btn('ai24Filter','all','Все сигналы','tkSoft25'):'')+'</div>')+'</div></section>'
}
function signalAction28(a,v){
 if(view!=='home'||aiPage24()!=='signals')return;
 if(a==='ai24Scan'){aiScan24(false);aiPaint24();return toast('Сигналы обновлены')}
 if(a==='ai24Filter'||a==='ai24Fold'){
  if(a==='ai24Filter'){
   f.signalFilter28=v;f.signalFolds28=[]
  }else{
   const folds=new Set(f.signalFolds28);
   if(folds.has(v))folds.delete(v);else folds.add(v);
   f.signalFolds28=[...folds]
  }
  tabSave();aiPaint24();
  if(a==='ai24Filter'&&$('.a24list'))$('.a24list').scrollTop=0;
  $$('#signals28 [data-act]').find(el=>el.dataset.act===a&&el.dataset.key===v)?.focus({preventScroll:true});
  return
 }
 const rows=aiState24.signals;
 const found=rows.find(x=>x.stamp===v);
 if(!found&&!(v==='all'&&a==='ai24Seen')){
  aiPaint24();return toast('Список изменился. Выберите сигнал ещё раз.')
 }
 const store=aiData24(true,false);
 if(a==='ai24Unseen')store.seen=store.seen.filter(stamp=>stamp!==v);
 else store.seen=uniq([...store.seen,...(found?[v]:rows.map(x=>x.stamp))]).slice(-300);
 aiSave24(false);aiScan24(false);
 if(a==='ai24Inspect'){
  aiOpen24(found.key);
  return aiSend24('Проверь сигнал «'+found.title+'». Что сделать дальше?',true)
 }
 return aiPaint24()
}
