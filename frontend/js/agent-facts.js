/* A specialist projects only its own module. The model boundary receives a
   closed set of numbers (see service/ai_team.py), never raw rows or API errors.
   Notifications are grouped by condition. No write or delivery happens here. */
function agentFacts24(key,at=Date.now()){
 const today=opDay15(at),signals=[];
 function flag(kind,severity,title,detail){
  signals.push({id:key+'-'+kind,severity,title,detail})
 }
 function report(metrics,summary,tip){
  signals.sort((a,b)=>+(b.severity==='bad')-+(a.severity==='bad'));
  return {metrics,summary,signals,tip}
 }
 const countWhere=(rows,fn)=>rows.filter(fn).length;
 switch(key){
 case 'cash':return financeFacts25(at);
 case 'ops':{
  const rows=db.locs,by=status=>countWhere(rows,l=>l.status===status);
  const m={sites:rows.length,green:by('green'),yellow:by('yellow'),red:by('red'),
   openIncidents:countWhere(rows,incidentOpen17),
   missingGps:countWhere(rows,l=>!l.exact||!Number.isFinite(l.lat)||!Number.isFinite(l.lng)),
   supervised:countWhere(rows,l=>l.cats.some(k=>modeKey11(l,k)==='assisted'))};
  if(m.openIncidents)flag('incident','bad','Открытые сбои на площадках · '+m.openIncidents,
   'Свяжитесь с площадками и проверьте доступность до следующего выезда. Закройте сбой после подтверждения.');
  if(m.sites&&m.red===m.sites)flag('unavailable','bad','Все локации недоступны','Проверьте готовность площадок и добавьте альтернативы.');
  if(m.missingGps)flag('gps','warn','Без точных координат · '+m.missingGps,'Уточните точки на карте перед расчётом маршрутов.');
  if(!m.sites)return report(m,'В реестре ещё нет локаций.','Добавьте первую площадку и укажите условия сбора.');
  return report(m,'В реестре '+sites(m.sites)+'. С опытом съёмки — '+m.green+', готовы к съёмке — '+m.yellow+', недоступны — '+m.red+'. Площадок, где нужен оператор хотя бы для одной категории, — '+m.supervised+'.',
   'Перед выездом сверьте категории, число работников и класс партнёра.')
 }
 case 'sales':{
  const orders=db.orders,open=orders.filter(o=>!o.plan||lifeTotals8(o).remaining>0);
  const until=opPlus15(today,3);
  const m={orders:orders.length,drafts:countWhere(open,o=>!o.stage||o.stage==='draft'),
   inProgress:countWhere(open,o=>o.stage==='review'),active:countWhere(open,o=>o.stage==='active'),
   finished:orders.length-open.length,overdue:countWhere(open,o=>o.due&&o.due<today),
   dueSoon:countWhere(open,o=>o.due>=today&&o.due<=until),withoutOwner:countWhere(open,o=>!o.owner?.trim()),
   customers:(db.customers||[]).length,contracts:(db.contracts||[]).length};
  if(m.overdue)flag('overdue','bad','Срок сдачи прошёл · '+m.overdue,'Сверьте остаток по каждому процессу и согласуйте новый срок с клиентом.');
  if(m.dueSoon)flag('soon','warn','Срок в пределах трёх дней · '+m.dueSoon,'Проверьте готовность к сдаче и подтвердите срок с владельцем заказа.');
  if(m.withoutOwner)flag('owner','warn','Без владельца · '+m.withoutOwner,'Назначьте ответственного в карточке каждого открытого заказа.');
  if(!m.orders&&!m.customers&&!m.contracts)return report(m,'Заказов, клиентов и контрактов пока нет.','Создайте заказ и укажите ответственного, объём и срок.');
  return report(m,'Клиентов — '+m.customers+', контрактов — '+m.contracts+', заказов — '+m.orders+'. Не взято в работу — '+m.drafts+', в процессе — '+m.inProgress+', на этапе сбора — '+m.active+'.'+
   (m.finished?' Объём собран по '+count(m.finished,'заказу','заказам','заказам')+'. Приёмка сверяется отдельно.':''),
   'Сверьте бриф, сроки и условия приёмки с договором.')
 }
 case 'plan':{
  const m=agentShiftCounts24(at);
  if(m.lateStarts)flag('launch-'+today,'bad','Подтверждены, но не запущены вовремя · '+m.lateStarts,'Первый выезд уже должен был состояться. Уточните готовность бригад и время запуска.');
  if(m.lateMarks)flag('late-'+today,'bad','Нет отметок в срок · '+m.lateMarks,'Сверьте фактическое время с операторами. Учтён допуск каждой смены.');
  if(m.failed)flag('failed-'+today,'bad','Сорванные выезды · '+m.failed,'Проверьте цепочку замен и объём, который удалось перенести в резерв.');
  if(m.reserveGap)flag('reserve-'+today,'warn','Не хватает резервных вариантов · '+m.reserveGap,'Проверьте запасные площадки для предстоящих выездов по каждому процессу.');
  if(!m.shiftsToday&&!m.confirmedToday)return report(m,'На сегодня нет запущенных или подтверждённых смен.','Выберите заказ в планировании и проверьте расчёт перед подтверждением.');
  const summary='Сегодня запущено смен — '+m.shiftsToday+', подтверждено без запуска — '+m.confirmedToday+'.'+
   (m.shiftsToday?' Выездов — '+m.visitsToday+', в записи — '+m.recording+', завершено — '+m.done+'. По журналу собрано '+hr7(m.collectedHours)+' из '+hr7(m.plannedHours)+' по исходному плану.':'');
  return report(m,summary,'Проверьте время первого выезда и запасные локации для обеих смен.')
 }
 case 'review':{
  const all=rvFeed17(at).items,open=all.filter(x=>x.status!=='resolved');
  const m={open:open.length,critical:countWhere(open,x=>x.priority==='bad'),unread:countWhere(open,x=>x.status==='new'),
   inProgress:countWhere(open,x=>x.status==='ack'),resolved:all.length-open.length};
  if(m.critical)flag('critical','bad','Критические сигналы Reviews · '+m.critical,'Сначала проверьте критические отклонения по всем датам, назначьте ответственных и зафиксируйте решение.');
  else if(m.unread)flag('unread','warn','Новые сигналы Reviews · '+m.unread,'Просмотрите непрочитанные сигналы и возьмите в работу те, где требуется вмешательство.');
  if(!all.length)return report(m,'В Reviews пока нет сигналов.','Отклонения появятся по мере поступления фактических отметок.');
  return report(m,'Открытых сигналов за все даты — '+m.open+'. Из них критических — '+m.critical+', непрочитанных — '+m.unread+', в работе — '+m.inProgress+'. Решено — '+m.resolved+'.',
    'Сверьте результат по обращениям в работе.')
 }
 case 'hr':{
  const rows=db.people||[],ops=operators20(rows),weekday=(new Date(today+'T00:00Z').getUTCDay()+6)%7;
  const m={employees:rows.length,departments:org20().departments.length,operators:ops.length,
   pausedOperators:countWhere(ops,p=>p.paused),scheduledToday:countWhere(ops,p=>!p.paused&&p.week.includes(weekday)&&p.capacity>p.external),
   unassignedDepartment:countWhere(rows,p=>!deptId20(p))};
  if(m.employees&&!m.operators)flag('role','warn','Нет операторов','Проверьте, у кого в карточке сотрудника включено участие в выездах.');
  else if(m.operators&&!m.scheduledToday)flag('roster-'+today,'warn','На сегодня нет операторов по графику','Если нужны выезды, проверьте рабочие дни, паузы и внешнюю нагрузку.');
  if(m.unassignedDepartment)flag('department','warn','Без отдела · '+m.unassignedDepartment,'Сверьте структуру команды и назначьте отделы в карточках сотрудников.');
  if(!m.employees)return report(m,'В HR пока нет сотрудников.','Добавьте людей в команду и задайте рабочие дни операторов.');
  return report(m,'Сотрудников — '+m.employees+', отделов — '+m.departments+'. Операторов — '+m.operators+', на паузе — '+m.pausedOperators+'. По графику на сегодня — '+m.scheduledToday+' без учёта занятости на маршрутах.',
   'Проверьте часы смен и внешнюю нагрузку перед распределением выездов.')
 }
 case 'finance':{
  const month=view==='people'&&f.hrPay20&&hrMonth10(f.hrMonth)?f.hrMonth:today.slice(0,7);
  const rows=payRows21(month),approved=rows.filter(r=>r.approvedAt),by=s=>countWhere(rows,r=>r.status===s);
  const m={year:+month.slice(0,4),month:+month.slice(5),rows:rows.length,needsCheck:by('check'),drafts:by('draft'),
   approved:by('approved'),partial:by('partial'),paid:by('paid'),changed:countWhere(rows,r=>r.warnings.length),
   approvedNetUsd:pySum21(approved,r=>r.net),paidUsd:pySum21(approved,r=>r.paid),dueUsd:pySum21(approved,r=>r.remaining)};
  if(m.changed)flag('change-'+month,'bad','Изменились данные расчёта · '+m.changed,'Сверьте изменившиеся смены или условия с ведомостью за '+pyLabel21(month).toLowerCase()+'.');
  if(m.needsCheck)flag('check-'+month,'warn','Строки Payroll на проверке · '+m.needsCheck,'Проверьте часы, ставки и основания корректировок за '+pyLabel21(month).toLowerCase()+' перед утверждением.');
  if(!m.rows)return report(m,'За '+pyLabel21(month).toLowerCase()+' ведомость пуста.','Когда появятся строки, проверьте ставки и принятые часы.');
  return report(m,pyLabel21(month)+'. В ведомости '+count(m.rows,'строка','строки','строк')+', на проверке — '+m.needsCheck+', черновиков — '+m.drafts+'. Утверждено к выплате '+pyMoney21(m.approvedNetUsd)+', из них выплачено '+pyMoney21(m.paidUsd)+'. Остаток — '+pyMoney21(m.dueUsd)+'.',
   'Перед новой выплатой сверьте перечисленные авансы и утверждённый остаток.')
 }
 case 'connect':{
  const sandbox=trainingMode16()||db===opDemoDb15,online=!sandbox&&integr8.available&&!apiErr8;
  const providers=providers13.filter(p=>online&&active13(p.id)),broken=providers13.filter(p=>online&&connProblem13(p.id));
  const m={service:+online,slack:0,gmail:0,telegram:0,openai:0,errors:broken.length};
  for(const p of providers)m[p.id]=1;
  if(!sandbox&&integr8.available&&apiErr8)flag('offline','bad','Связь с сервисом прервана','Проверьте локальный сервис и повторно запросите статусы подключений.');
  if(m.errors)flag('provider','warn','Нужна проверка подключения · '+m.errors,'Проверьте доступ в настройках '+broken.map(p=>p.name).join(', ')+'.');
  return report(m,sandbox?'В учебном режиме внешние подключения отключены.':!online?'Нет актуальных данных локального сервиса.':providers.length?'Подключены '+providers.map(p=>p.name).join(', ')+'.':'Сервис доступен. Внешние инструменты пока не подключены.',
   'Используйте настройки подключений. Не отправляйте ключи в чат.')
 }
 default:throw Error('Неизвестный профиль агента.')
 }
}

function agentShiftCounts24(at){
 const today=opDay15(at),now=opMinute15(at);
 const runs=opRuns15().filter(r=>r.date===today&&!r.approved16);
 const confirmed=proposals16().filter(p=>p.date===today&&p.approved);
 const rehearsal=r=>trainingMode16()||db===opDemoDb15||r.demo||r.simulated||r.training16||r.events.some(e=>['demo','simulation'].includes(e.source));
 let lateStarts=0,visitsToday=0,recording=0,done=0,failed=0,lateMarks=0,reserveGap=0,planUnits=0,factUnits=0;
 for(const {approved:r} of confirmed){
  const late=r.cfg.late16??15;
  if(!rehearsal(r)&&late>0&&r.jobs.some(j=>j.crew.some(p=>now-p.depart>=late)))lateStarts++
 }
 for(const r of runs){
  const used=new Set(r.jobs.map(j=>j.siteId)),late=r.cfg.late16??15;
  const timed=!rehearsal(r)&&late>0&&(r.launchedAt16?at>=r.launchedAt16:r.live||r.events.length);
  for(const j of r.baseline)planUnits+=lifeUnits8(j.hours);
  const journal=new Map();
  if(timed)for(const e of r.events){
   if(!journal.has(e.jobId))journal.set(e.jobId,[]);
   journal.get(e.jobId).push(e)
  }
  for(const j of r.jobs){
   if(j.state==='cancelled')continue;
   visitsToday++;
   factUnits+=lifeUnits8(j.actual||0);
   if(j.state==='done'){done++;continue}
   if(j.state==='issue'){failed++;continue}
   if(j.state==='recording')recording++;
   else{
    const free=new Set(j.reserves.filter(b=>!used.has(b.siteId)&&!b.blockers.length&&b.devices>0&&b.hours>0).map(b=>b.siteId));
    reserveGap+=Math.max(0,dispatchQuota15(j.status,r.cfg)-free.size)
   }
   // Count only the next missing milestone per person. Training has no
   // live clock, and a pending launch is not a missing field confirmation.
   if(!timed||j.blockers?.length)continue;
   const t=rvTimings17(j,j,journal.get(j.id)||[]);
   for(const [i,leg] of t.legs.entries()){
    const expected=!Number.isInteger(leg.depart)?leg.p.depart:
     !Number.isInteger(leg.arrive)?leg.p.arrive:
     !i&&t.legs.every(l=>Number.isInteger(l.arrive))?(!Number.isInteger(t.start)?j.start:!Number.isInteger(t.done)?j.end:null):null;
    if(Number.isInteger(expected)&&now-expected>=late)lateMarks++
   }
  }
 }
 return {shiftsToday:runs.length,confirmedToday:confirmed.length,lateStarts,visitsToday,recording,done,failed,lateMarks,reserveGap,
  plannedHours:planUnits/100,collectedHours:factUnits/100}
}
