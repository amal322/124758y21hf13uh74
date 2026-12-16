/* HR → Payroll. The toolbar operates on the visible slice. Top totals
   always refer to the full month, including previously recorded payments. */
const pyAction21=(action,key,icon,label,cls='btn',opts='')=>btn('py21'+action,key,(icon?ico(icon,14):'')+esc(label),cls,'',opts);
const pyBadge21=r=>'<span class="pyBadge21 '+r.status+'"><i></i>'+pyStatus21[r.status]+'</span>';
const pyWho21=r=>'<span class="pyWho21">'+avatar20(db.people.find(p=>p.id===r.id)||r,32)+'<span class="clip"><b class="clip" translate="no">'+esc(r.name)+'</b><small class="clip">'+esc(r.position)+' · '+esc(r.dept)+'</small></span></span>';
const pyTabs21=[['sheet','list','Ведомость'],['payments','wallet','Выплаты'],['history','history','История']];
function pyVisible21(rows){
 const q=fold(f.pySearch),status=f.pyStatus||'';
 const slice=rows.filter(r=>(!status||(status==='late'?r.warnings.length:r.status===status))&&(!f.pyDept||r.dept===f.pyDept)&&
 (!q||fold([r.name,r.position,r.dept].join(' ')).includes(q)));
 const key=f.pySort;
 if(['name','salary','work','base','net','remaining','status'].includes(key))slice.sort((a,b)=>{
  const v=r=>key==='base'?pyC21(r.base)+pyC21(r.bonus):key==='status'?pyStatus21[r.status]:r[key]??0;
  return (f.pyDesc?-1:1)*(typeof v(a)==='string'?v(a).localeCompare(v(b),'ru'):v(a)-v(b))
 });
 return slice
}
function pyTotals21(rows){
 const good=rows.filter(r=>r.status!=='check'),locked=good.filter(r=>r.approvedAt);
 return {gross:pySum21(good,r=>r.gross),hold:pySum21(good,r=>r.deduction),net:pySum21(good,r=>r.net),
  paid:pySum21(rows,r=>r.paid),remaining:pySum21(good,r=>r.remaining),ready:pySum21(locked,r=>r.remaining),
  approved:locked.length,issues:rows.length-good.length,unresolved:pySum21(rows.filter(r=>r.status==='check'),r=>r.paid)}
}
function pyMetrics21(rows){
 const m=pyTotals21(rows),paid=rows.filter(r=>r.status==='paid').length;
 const stat=(label,value,sub,cls='')=>'<div class="'+cls+'"><span>'+label+'</span><strong>'+pyMoney21(value)+'</strong><small>'+sub+'</small></div>';
 const pct=m.net?Math.min(100,Math.round(100*(m.paid-m.unresolved)/m.net)):0;
 return '<div class="pyMetrics21">'+
 stat('Начислено',m.gross,count(rows.length-m.issues,'расчёт','расчёта','расчётов')+' из '+rows.length)+
 stat('Удержано',m.hold,'К выдаче '+pyMoney21(m.net))+
 stat('Выплачено',m.paid,'Закрыто '+paid+' из '+rows.length,'paid')+
 stat('Осталось выплатить',m.remaining,'Утверждено '+pyMoney21(m.ready),'due')+'</div>'+
 '<div class="pyProgress21" title="Выплачено '+pct+'% по рассчитанным строкам"><div style="width:'+pct+'%"></div></div>'+
 (m.issues?'<div class="pyNotice21">'+ico('circle-alert',15)+
  '<span>Проверьте '+count(m.issues,'расчёт','расчёта','расчётов')+'. Эти начисления пока исключены из итогов.'+(m.unresolved?' В выплаченной сумме уже учтено '+pyMoney21(m.unresolved)+'.':'')+'</span>'+
  pyAction21('Check','','arrow-right','Проверить','txt')+'</div>':'')
}
function pyTimeStamp21(t){
 return new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tashkent'})
}
function pyPayments21(rows,single=false){
 const list=rows.flatMap(r=>r.payments.map(t=>({r,t}))).sort((a,b)=>b.t.date.localeCompare(a.t.date)||b.t.createdAt.localeCompare(a.t.createdAt));
 if(!list.length)return '<p class="pyHint21">В этом месяце пока нет записей о выплатах.'+(!single?' Откройте сотрудника в ведомости, чтобы учесть аванс или уже выданную зарплату.':'')+'</p>';
 return '<div class="pyJournal21">'+list.map(({r,t})=>'<div class="pyJournalRow21'+(t.voided?' voided':'')+'">'+
 (!single?btn('py21Detail',r.id,pyWho21(r),'pyIdentity21'):'')+
 '<div><b>'+esc(pyKind21[t.kind])+' · '+dt(t.date)+'</b><small>'+pyMethods21[t.method]+(t.note?' · '+esc(t.note):'')+'</small>'+
 (t.voided?'<small class="pyRed21">Отменено · '+esc(t.voidReason)+'</small>':'')+'</div>'+
 '<strong>'+pyMoney21(t.amount)+'</strong>'+(t.voided?'':ib('py21Void',t.id,'undo-2','Отменить запись · '+r.name,'',15))+'</div>').join('')+'</div>'
}
function pyHistory21(rows,single=false){
 const all=rows.flatMap(r=>r.history.map(e=>({e,r}))).sort((a,b)=>b.e.at.localeCompare(a.e.at));
 return all.length?'<div class="pyJournal21">'+all.map(({r,e})=>'<div class="pyJournalRow21">'+
 (!single?btn('py21Detail',r.id,pyWho21(r),'pyIdentity21'):'')+
 '<div><b>'+esc(e.title)+'</b><small>'+esc(e.detail)+'</small></div><time>'+esc(pyTimeStamp21(e.at))+'</time></div>').join('')+'</div>':
 '<p class="pyHint21">Здесь появятся изменения расчётов, утверждения и выплаты за выбранный месяц.</p>'
}
function pySheet21(rows){
 const head=[['name','Сотрудник'],['salary','Оклад'],['work','Выезды'],['base','Сбор и бонус'],['net','К выдаче'],['remaining','Остаток'],['status','Статус']];
 const cell=(title,x,sub='',cls='')=>'<span data-label="'+esc(title)+'" class="'+cls+'"><b>'+x+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span>';
 return '<div class="pySheet21"><div class="pyGrid21 pyThead21">'+head.map(([k,label])=>pyAction21('Sort',k,f.pySort===k?(f.pyDesc?'arrow-down':'arrow-up'):'',label,'')).join('')+'</div>'+
 rows.map(r=>{
  const more=pyC21(r.extra)-pyC21(r.deduction),piece=pySum21([r.base,r.bonus],x=>x),issue=r.status==='check';
  return btn('py21Detail',r.id,pyWho21(r)+cell('Оклад',pyMoney21(r.salary))+
   cell('Выезды',r.includeWork&&r.minutes?pyMoney21(r.work):'—',r.minutes?pyTime21(r.minutes)+(r.source==='manual'?' · вручную':''):'')+
   cell('Сбор и бонус',piece||r.collected?pyMoney21(piece):'—',r.collected?hr7(r.collected):'')+
   cell('К выдаче',issue?'—':pyMoney21(r.net),more?(more>0?'+':'−')+pyMoney21(Math.abs(more)/100):'','pyStrong21')+
   cell('Остаток',issue?'—':pyMoney21(r.remaining),r.paid?'Выдано '+pyMoney21(r.paid):'')+
   '<span class="pyState21">'+pyBadge21(r)+(r.warnings.length&&r.approvedAt?ico('circle-alert',13):'')+'</span>'+ico('chevron-right',14),
   'pyGrid21 pyRow21',r.name+' · '+pyStatus21[r.status]+(r.issues.length?' · '+r.issues.join(' · '):''))
 }).join('')+'</div>'
}
function pyResults21(rows,visible=pyVisible21(rows)){
 const tab=f.pyTab||'sheet',ready=visible.filter(r=>r.status==='draft'),hold=visible.filter(r=>r.warnings.length&&r.approvedAt);
 let hint=tab==='history'?'Все изменения за месяц':tab==='payments'?'Записи за расчётный месяц':'';
 if(tab==='sheet'){
  const totals=pyTotals21(visible);
  hint=visible.length===rows.length?'Утверждено '+totals.approved+' из '+rows.length:
   'Показано '+visible.length+' из '+rows.length+' · Остаток '+pyMoney21(totals.remaining)
 }
 const body=!visible.length?'<div class="pyEmpty21">Совпадений нет'+pyAction21('Clear','','x','Сбросить фильтры')+'</div>':
  tab==='payments'?pyPayments21(visible):tab==='history'?pyHistory21(visible):pySheet21(visible);
 return '<div class="pySub21"><span>'+hint+'</span>'+
  (tab==='sheet'&&hold.length?pyAction21('Late','','circle-alert','Изменения после утверждения · '+hold.length,'txt pyAmber21'):'')+
  '<span class="spacer"></span>'+(tab!=='history'?pyAction21('Csv','','download','Скачать CSV','btn',visible.length?'':'disabled'):'')+
  (tab==='sheet'&&ready.length?pyAction21('ApproveAll','','check-check','Утвердить · '+ready.length,'btn violet'):'')+'</div>'+
  '<div class="bodyScroll pyBody21">'+body+'</div>'
}
function pyPage21(month){
 const rows=payRows21(month),tab=f.pyTab||'sheet',detail=rows.find(r=>r.id===f.pyPerson);
 if(detail)return pyDetail21(detail,month);
 const departments=uniq(rows.map(r=>r.dept)).sort((a,b)=>a.localeCompare(b,'ru'));
 const cal='<div class="pyCalendar21">'+ib('py21Step','-1','chevron-left','Предыдущий месяц','',15)+
 '<label><span>'+pyLabel21(month)+'</span>'+ico('chevron-down',13)+'<input type="month" id="pyMonth21" value="'+month+'" aria-label="Расчётный месяц"></label>'+
 ib('py21Step','1','chevron-right','Следующий месяц','',15)+'</div>';
 const tabs=pyTabs21.map(([k,icon,label])=>pyAction21('Tab',k,icon,label,'pill'+(k===tab?' on':''),'aria-pressed="'+(k===tab)+'"')).join('');
 const controls='<div class="pyFilter21"><label>'+ico('search',15)+'<input type="search" id="pySearch21" placeholder="Сотрудник или отдел" aria-label="Поиск в Payroll" value="'+esc(f.pySearch)+'"></label>'+
 sel('pyDept21',[['','Все отделы'],...departments],f.pyDept||'',undefined,'id="pyDept21" aria-label="Отдел в ведомости"')+
 sel('pyStatus21',[['','Все статусы'],...Object.entries(pyStatus21),['late','Есть изменения']],f.pyStatus||'',undefined,'id="pyStatus21" aria-label="Статус расчёта"')+
 ((f.pyStatus||f.pyDept||f.pySearch)?ib('py21Clear','','x','Сбросить фильтры','',14):'')+'</div>';
 return '<section class="payroll21">'+header('Payroll',null,null,(month!==day().slice(0,7)?pyAction21('Month',day().slice(0,7),'','Текущий месяц','txt link'):'')+cal)+
 (rows.length?'<div class="pyTop21"><div class="pills">'+tabs+'</div><span class="spacer"></span>'+btn('hr10Kpi','',ico('route',14)+'Выезды и KPI','txt pyKpi21')+'</div>'+
 (tab==='sheet'?pyMetrics21(rows):'')+controls+'<div id="pyResults21">'+pyResults21(rows)+'</div>':
 '<section class="bodyScroll hrEmpty10">'+empty('Пока нет сотрудников','Добавьте первого сотрудника и укажите оклад или условия работы на выездах.',btn('hr10New','',ico('plus',15)+'Добавить сотрудника','btn violet'),'wallet')+'</section>')+'</section>'
}
function pyDetail21(r,month){
 const locked=!!r.approvedAt,needs=r.status==='check';
 const action=(k,icon,title,css)=>pyAction21(k,r.id,icon,title,css);
 const facts=r.visits,sub=(label,text,amount,cls='')=>'<div class="pyLine21 '+cls+'"><span>'+label+(text?'<small>'+text+'</small>':'')+'</span><b>'+amount+'</b></div>';
 const wrk=r.includeWork?(r.wage!=null?pyTime21(r.minutes)+' × '+pyMoney21(r.wage)+'/ч':pyTime21(r.minutes)+' · по ставкам выездов'):'Оплата времени выключена';
 const hours=(h,rate)=>hr7(h)+(rate!=null?' × '+pyMoney21(rate)+'/ч':' · без ставки');
 const notices=[...r.issues,...(locked?r.warnings:[])].map(msg=>'<div class="pyNotice21">'+ico('circle-alert',15)+'<span>'+esc(msg)+'</span></div>').join('');
 const controls=locked?(r.remaining>0?action('Record','wallet','Учесть выплату','btn violet'):'')+action('Reopen','undo-2','В черновики','txt'):
  action('Edit','pencil','Изменить расчёт',needs?'btn violet':'btn')+(!needs&&r.remaining>0?action('Record','wallet','Учесть аванс','btn'):'')+
  (!needs?action('Approve','check','Утвердить','btn violet'):'');
 const lines=sub('Оклад','За месяц',pyMoney21(r.salary))+
  sub('Выезды',wrk,pyMoney21(r.work))+sub('Сбор',hours(r.collected,r.rate),pyMoney21(r.base))+
  sub('Бонус за приёмку',hours(r.accepted,r.bonusRate),pyMoney21(r.bonus))+
  sub('Премия','',pyMoney21(r.extra))+sub('Начислено','',pyMoney21(r.gross),'bold')+
  sub('Удержания','',r.deduction?'−'+pyMoney21(r.deduction):'$0')+
  sub('К выдаче','',needs?'—':pyMoney21(r.net),'bold')+sub('Уже выплачено','Включая авансы',pyMoney21(r.paid))+
  sub('Остаток','',needs?'—':pyMoney21(r.remaining),'bold due');
 const source=r.source==='auto'?'Из журнала смен':'Вручную';
 const timeline=facts.map(v=>'<div class="pyVisit21"><div><b>'+esc(v.site)+'</b><small>'+dt(v.date)+' · Смена '+v.shift+' · '+esc(v.orderName)+'</small>'+
  '<small>'+esc(v.source)+' · '+esc(opStates15[v.state]||'')+'</small></div><div><b>'+pyTime21(v.minutes)+'</b><small>'+opClock15(v.from)+'–'+opClock15(v.to)+'</small></div>'+
  '<div><b>'+pyMoney21(v.work)+'</b><small>'+pyMoney21(v.rate)+'/ч</small></div><div><b>'+hr7(v.collected)+'</b><small>доля сбора</small></div>'+
  (v.issues.length?'<small class="pyAmber21">'+esc(v.issues.join(' · '))+'</small>':'')+'</div>').join('');
 return '<section class="payroll21">'+header(btn('py21Back','',ico('chevron-left',14)+'Payroll','txt')+'<span class="pyCrumb21">'+pyLabel21(month)+'</span>',null,null,
 action('Slip','download','Расчётный листок','btn'))+'<div class="bodyScroll pyDetails21">'+
 '<div class="pyTitle21">'+pyWho21(r)+pyBadge21(r)+'<span class="spacer"></span>'+action('Profile','user-round','Карточка','txt')+controls+'</div>'+notices+
 '<div class="pyColumns21"><div><section class="pyBlock21"><h2>Начисления <small>USD</small></h2>'+lines+
 (r.comment?'<p translate="no">'+esc(r.comment)+'</p>':'')+'<p>'+(locked?'Зафиксировано '+esc(pyTimeStamp21(r.approvedAt)):r.edited?'Для этого месяца заданы отдельные условия.':'Оклад и ставки взяты из карточки HR.')+'</p>'+
 (r.edited&&!locked?action('Reset','undo-2','Вернуть условия из HR','txt link'):'')+'</section></div>'+
 '<div><section class="pyBlock21"><h2>Выезды · '+facts.length+'<small>'+source+'</small></h2>'+
 (timeline||'<p>За этот месяц в журнале нет фактических выездов.</p>')+
 (r.source==='manual'?'<p>Часы введены вручную. Журнал показан для сверки и не прибавляется к расчёту.</p>':
  '<p>При автономном сборе время идёт от выезда до начала записи, при сопровождении — до завершения. Объём делится поровну между участниками. Приёмка подтверждается отдельно.</p>')+
 '</section><section class="pyBlock21"><h2>Выплаты</h2>'+pyPayments21([r],true)+'</section>'+
 '<section class="pyBlock21"><h2>История расчёта</h2>'+pyHistory21([r],true)+'</section></div></div></div></section>'
}
function pyEditFields21(r){
 const amount=(key,label,val,ph='0')=>field(label,inp(key,val??'',ph,'inputmode="decimal" maxlength="12"'));
 const work=r.operator||r.minutes||r.collected||r.visits.length||r.includeWork;
 const mode=(k,label)=>'<label><input type="radio" name="source" value="'+k+'" '+(k===r.source?'checked':'')+'><span>'+label+'</span></label>';
 return '<p>Изменения действуют только за '+esc(pyLabel21(r.month).toLowerCase())+'. Базовые ставки хранятся в карточке HR.</p>'+
 '<div class="pyFields21">'+amount('salary','Оклад, $',r.salary,'Без оклада')+
 '<label class="pyWork21"><input type="checkbox" name="includeWork" '+(r.includeWork?'checked':'')+'>Оплата времени выезда</label></div>'+
 '<details class="pySources21" '+(work?'open':'')+'><summary>Время и объём сбора</summary>'+
 '<div class="pyDual21">'+mode('auto','Из смен')+mode('manual','Вручную')+'</div>'+
 '<div id="pyAuto21"></div><div id="pyManual21" class="pyFields21">'+
 field('Время на выездах, ч и мин',inp('duration',Math.floor(r.minutes/60)+':'+String(r.minutes%60).padStart(2,'0'),'8:30','maxlength="6"'))+
 amount('wage','Час выезда, $',r.wage,'Укажите ставку')+
 amount('collected','Доля сбора, ч',r.collected)+'<p>Заменяет итоги смен за месяц.</p></div>'+
 '<div class="pyFields21">'+amount('rate','За час сбора, $',r.rate,'Без доплаты')+amount('bonusRate','За принятый час, $',r.bonusRate,'Без доплаты')+
 amount('accepted','Принято клиентом, ч',r.accepted)+'<p>Укажите долю сотрудника. Значение 0 означает, что за этот месяц бонус за приёмку не начисляется.</p></div></details>'+
 '<div class="pyFields21">'+amount('extra','Премия, $',r.extra)+amount('deduction','Удержание, $',r.deduction)+'</div>'+
 field('Основание','<textarea name="comment" maxlength="500" rows="2" placeholder="Для премий, удержаний или замены факта">'+esc(r.comment)+'</textarea>')+
 '<div id="pyPreview21" aria-live="polite"></div>'
}
function pyEditRead21(form,facts,paid){
 const value=k=>form.elements.namedItem(k).value.trim(),raw=value('duration');
 const manual=value('source')==='manual',includeWork=form.elements.includeWork.checked;
 const x={includeWork,source:manual?'manual':'auto',minutes:facts?.minutes||0,comment:value('comment'),wage:null,collected:facts?.collected||0};
 if(manual){
  if(!/^\d{1,3}:[0-5]\d$/.test(raw))return {error:'Введите часы и минуты, например 8:30.'};
  const [h,m]=raw.split(':').map(Number);x.minutes=h*60+m;
  if(x.minutes>31*1440)return {error:'Проверьте число часов за месяц.'}
 }
 for(const k of ['salary','bonusRate','rate','accepted','extra','deduction',...(manual?['wage','collected']:[])]){
  const v=value(k).replace(',','.'),rate=['salary','wage','bonusRate','rate'].includes(k);
  if(!v){x[k]=rate?null:0;continue}
  if(!/^\d+(\.\d{1,2})?$/.test(v)||!(rate?isRate:lifeNumber8)(+v))return {error:rate?'Оклад и ставки должны быть от 0 до 99 999 с точностью до цента.':'Используйте неотрицательные числа до 1 000 000 с двумя знаками после запятой.'};
  x[k]=+v
 }
 return {input:x,preview:pyCalc21(x,facts,paid)}
}
function pyDialog21(action,rows,month,tx=''){
 if($('#pyModal21')||!rows.length)return;
 const r=rows[0],locked=!!r.approvedAt,advance=!locked,t=r.payments.find(v=>v.id===tx);
 const total=pySum21(rows,v=>v.net),left=pySum21(rows,v=>v.remaining);
 const edit=action==='edit',record=action==='record',approve=action==='approve',danger=['reopen','void','reset'].includes(action);
 const facts=edit?payFacts21(month).get(r.id):null;
 const labels={edit:['Изменить расчёт','Сохранить'],approve:['Утвердить начисления?','Утвердить'],record:advance?['Учесть аванс','Записать аванс']:['Учесть выплату','Записать выплату'],
  reopen:['Вернуть расчёт в черновики?','Вернуть в черновики'],void:['Отменить запись?','Отменить запись'],reset:['Вернуть условия из HR?','Сбросить расчёт']};
 const [title,ok]=labels[action];
 const amount=(label,n)=>'<span>'+label+' <b>'+pyMoney21(n)+'</b></span>';
 let content='';
 if(edit)content=pyEditFields21(r);
 else if(record)content='<div class="pySummary21">'+amount('К выдаче',r.net)+amount('Остаток',r.remaining)+'</div>'+
  '<div class="pyFields21">'+field('Сумма, $',inp('amount',advance?'':r.remaining,'0,00','required maxlength="16" inputmode="decimal" autofocus'))+
  field('Дата выплаты',inp('date',day(),'','type="date" max="'+day()+'" required'))+'</div>'+
  field('Способ выплаты',sel('method',Object.entries(pyMethods21),'bank'))+
  field('Комментарий',inp('note','','Например, номер платёжного поручения','maxlength="300"'))+
  '<p>Запишите только уже выданные деньги. Приложение не отправляет платёж в банк.</p>'
 else if(approve)content='<p>Суммы и данные смен зафиксируются. Для изменений потребуется вернуть расчёт в черновики.</p>'+
  '<div class="pyReview21">'+rows.map(v=>'<div>'+pyWho21(v)+'<b>'+pyMoney21(v.net)+'</b></div>').join('')+'</div>'+
  '<div class="pySummary21">'+amount('К выдаче',total)+amount('Остаток',left)+'</div>';
 else if(action==='reset')content='<p>Разовые условия, премии и удержания за этот месяц будут удалены. В расчёте останутся данные из HR и отметки смен. Записи о выплатах сохранятся.</p>';
 else content='<p>'+(action==='reopen'?'Сумма пересчитается по актуальным данным. Все записанные выплаты сохранятся.':
  esc(pyKind21[t.kind])+' · '+pyMoney21(t.amount)+' · '+dt(t.date)+'. Сумма вернётся в остаток. Отмена изменит только учёт в Payroll.')+'</p>'+
  field('Причина','<textarea name="reason" maxlength="500" required autofocus rows="3" placeholder="Что нужно исправить"></textarea>');
 const dialog=document.createElement('dialog');
 dialog.id='pyModal21';dialog.setAttribute('aria-labelledby','pyTitle21');
 dialog.innerHTML='<form><header><div><h2 id="pyTitle21">'+esc(title)+'</h2><p>'+esc(pyLabel21(month))+' · '+(rows.length===1?esc(r.name):count(rows.length,'сотрудник','сотрудника','сотрудников'))+'</p></div>'+
 '<button type="button" class="ib" aria-label="Закрыть">'+ico('x',16)+'</button></header><div class="pyModalBody21">'+content+'</div>'+
 '<footer><div role="alert" id="pyError21"></div><button type="button" class="btn">Отмена</button><span class="spacer"></span>'+
 '<button type="submit" class="btn '+(danger?'pyDanger21':'violet')+'">'+ok+'</button></footer></form>';
 document.body.append(dialog);
 const form=$('form',dialog);
 let dirty=false,done=false;
 const close=()=>{if(dialog.open)dialog.close();dialog.remove()};
 const cancel=()=>{if(dirty)warningDialog12('Несохранённые значения будут потеряны.','Не сохранять',close,'discard');else close()};
 const refresh=()=>{
  if(!edit)return;
  const manual=form.elements.namedItem('source').value==='manual',preview=$('#pyPreview21',form);
  $('#pyManual21',form).hidden=!manual;
  $('#pyAuto21',form).hidden=manual;
  $('#pyAuto21',form).innerHTML='<p>'+pyTime21(facts?.minutes||0)+' на выездах · '+hr7(facts?.collected||0)+' сбора · за время '+pyMoney21(facts?.work??0)+'</p>';
  const {preview:v,error}=pyEditRead21(form,facts,r.paid);
  preview.innerHTML=error?'<p class="pyRed21">'+esc(error)+'</p>':
    '<div class="pySummary21">'+amount('К выдаче',v.net)+amount('Остаток',v.remaining)+'</div>'+
    (v.issues.length?'<p class="pyAmber21">'+esc(v.issues.join(' · '))+'</p>':'')
 };
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!e.repeat)cancel()}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();cancel()});
 dialog.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('button[type="button"]'))cancel()});
 dialog.addEventListener('change',e=>{e.stopPropagation();dirty=true;refresh()});
 dialog.addEventListener('input',e=>{e.stopPropagation();dirty=true;$('#pyError21',dialog).textContent='';refresh()});
 form.addEventListener('submit',e=>{
  e.preventDefault();e.stopPropagation();if(done)return;
  const fail=msg=>{$('#pyError21',dialog).textContent=msg};
  let args={};
  if(edit){
   args=pyEditRead21(form,facts,r.paid);
   if(args.error)return fail(args.error)
  }else if(record){
   const d=new FormData(form),raw=String(d.get('amount')).trim().replace(',','.');
   if(!/^\d+(\.\d{1,2})?$/.test(raw))return fail('Укажите сумму с точностью до цента.');
   args={amount:+raw,kind:advance?'advance':'salary',method:d.get('method'),note:d.get('note'),date:d.get('date')}
  }else if(action==='void'||action==='reopen')args={id:tx,reason:form.elements.reason.value};
  const error=pyPost21(month,rows,action,args);
  if(error)return fail(error);
  done=true;close();
  if(f.pyStatus&&action==='approve')f.pyStatus='';
  render();toast(approve?'Утверждено · '+rows.length:record?'Выплата записана':action==='void'?'Запись отменена':'Расчёт обновлён')
 });
 refresh();dialog.showModal()
}
function pyNavigate21(patch){
 go('people',{hrPay20:true,hrMonth:hrMonthValue10(),pyPerson:f.pyPerson||'',pyTab:f.pyTab||'sheet',pyDept:f.pyDept||'',pyStatus:f.pyStatus||'',pySearch:f.pySearch||'',pySort:f.pySort||'',pyDesc:!!f.pyDesc,...patch})
}
function pyAct21(a,k){
 if(view!=='people'||!f.hrPay20||$('#pyModal21'))return;
 const month=hrMonthValue10();
 const reset={pyDept:'',pyStatus:'',pySearch:''};
 if(a==='py21Tab')return pyNavigate21({...reset,pyTab:k,pyPerson:''});
 if(a==='py21Step'||a==='py21Month')return pyNavigate21({...reset,hrMonth:a==='py21Month'&&hrMonth10(k)?k:pyAddMonth21(month,k==='1'?1:-1)});
 if(a==='py21Clear')return pyNavigate21(reset);
 if(a==='py21Check'||a==='py21Late')return pyNavigate21({...reset,pyStatus:a==='py21Check'?'check':'late'});
 if(a==='py21Detail')return pyNavigate21({pyPerson:k});
 if(a==='py21Back')return pyNavigate21({pyPerson:''});
 if(a==='py21Kpi')return peopleAct10('hr10Kpi','');
 if(a==='py21Profile')return pyNavigate21({personId:k});
 if(a==='py21Sort'){f.pyDesc=f.pySort===k?!f.pyDesc:k!=='name';f.pySort=k;return render()}
 const rows=payRows21(month),visible=pyVisible21(rows);
 if(a==='py21Csv'){
  if(f.pyTab==='payments')return download('EGOX-Payments-'+month+'.csv','text/csv;charset=utf-8',payPaymentsCsv21(visible,month));
  return download('EGOX-Payroll-'+month+'.csv','text/csv;charset=utf-8',payCsv21(visible,month))
 }
 if(a==='py21ApproveAll')return pyDialog21('approve',visible.filter(r=>r.status==='draft'),month);
 const r=rows.find(v=>a==='py21Void'?v.payments.some(t=>t.id===k):v.id===k);
 if(!r)return toast('Обновите ведомость.');
 if(a==='py21Slip')return download('EGOX-'+r.name.replace(/[^\p{L}0-9 _-]/gu,'').replace(/ +/g,'-')+'-'+month+'.html','text/html;charset=utf-8',paySlip21(r,month,org20().name));
 const op={py21Void:'void',py21Reset:'reset',py21Record:'record',py21Edit:'edit',py21Approve:'approve',py21Reopen:'reopen'}[a];
 if(op)return pyDialog21(op,[r],month,k)
}
document.addEventListener('input',e=>{
 if(e.target.id!=='pySearch21'||view!=='people'||!f.hrPay20)return;
 f.pySearch=e.target.value;
 const node=$('#pyResults21');
 if(node){node.innerHTML=pyResults21(payRows21(hrMonthValue10()));tabSave()}
});
document.addEventListener('change',e=>{
 if(view!=='people'||!f.hrPay20)return;
 const x=e.target;
 if(x.id==='pyMonth21'){
  if(hrMonth10(x.value))pyAct21('py21Month',x.value);else x.value=hrMonthValue10()
 }else if(x.id==='pyDept21'||x.id==='pyStatus21'){
  f[x.id==='pyDept21'?'pyDept':'pyStatus']=x.value;render(true)
 }
});

