/* Membership and titles are independent of fieldwork. Old workspaces
   contain only operators. Resolve a virtual department until the first save. */
function operator20(p){return !!p&&p.operator!==false}
function operators20(people=db.people){return (people||[]).filter(operator20)}
function org20(data=db){
 return data.org20||{name:'EGOX',city:'',head:'',departments:(data.people||[]).some(p=>operator20(p)&&p.departmentId===undefined)?
 [{id:'field20',name:'Выездная команда',description:'Выезды на площадки и настройка устройств.',color:'#7189f3',lead:''}]:[]}
}
function deptId20(p,data=db){
 return p.departmentId??(operator20(p)&&org20(data).departments.some(d=>d.id==='field20')?'field20':'')
}
function validProfile20(p){
 const str=(s,n)=>s===undefined||typeof s==='string'&&s.length<=n;
 return (p.operator===undefined||typeof p.operator==='boolean')&&str(p.position,100)&&str(p.phone,40)&&str(p.email,160)&&str(p.telegram,32)&&
 (!p.telegram||/^[a-zA-Z0-9_]+$/.test(p.telegram))&&(!p.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))&&
 (p.departmentId===undefined||p.departmentId===''||hrKey10(p.departmentId))&&
 (p.salary==null||isRate(p.salary))&&(p.portrait20===undefined||Number.isInteger(p.portrait20)&&p.portrait20>=0&&p.portrait20<16)&&
 str(p.photo,65000)&&(!p.photo||/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(p.photo))
}
function trainingTeam20(data){
 if(!data.training16||data.org20)return data;
 const portraits=[2,4,5,7,8,10,11,3],names=['Азиз Каримов','Нодира Юсупова','Сардор Юлдашев','Фаррух Азимов','Саид Ахмедов','Лола Садыкова','Тимур Саидов','Бобур Олимов'];
 data.people.forEach((p,i)=>Object.assign(p,{name:names[i],portrait20:portraits[i],departmentId:i<6?'sam20':'tash20',operator:true,position:i===0||i===6?'Старший оператор':'Оператор'}));
 const staff=[
  [0,'Анвар Рахимов','Директор','',2400],
  [1,'Малика Алиева','Координатор смен','ops20',1100],
  [12,'Акмал Хасанов','Агент по локациям','ops20',900],
  [6,'Наргиза Камолова','Руководитель QA','qa20',1300],
  [14,'Отабек Алиев','Специалист QA','qa20',850],
  [13,'Дилноза Юнусова','Бухгалтер','fin20',1150],
  [15,'Нилуфар Рустамова','HR-менеджер','hr20',1000],
  [9,'Севара Назарова','Менеджер проектов','',1300]
 ];
 for(const [portrait20,name,position,departmentId,salary] of staff)data.people.push({id:'staff20_'+portrait20,portrait20,name,position,departmentId,salary,operator:false,week:[0,1,2,3,4],paused:false,capacity:0,external:0,night:0,tasks:0,onTime:0,pay:{[day().slice(0,7)]:{salary,collected:0,accepted:0,rate:null,bonus:null}}});
 data.org20={name:'EGOX',city:'Ташкент',head:'staff20_0',departments:[
  ['sam20','Самарканд','Выезды, настройка устройств и сбор данных в Самарканде.'],
  ['tash20','Ташкент','Сбор данных на производственных площадках Ташкента.'],
  ['ops20','Координация','Подбор локаций, планирование смен и замены.'],
  ['qa20','Контроль качества','Проверка записей и приёмка часов по заказам.'],
  ['fin20','Финансы','Расчёты с площадками, оклады и премии команды.'],
  ['hr20','Персонал','Подбор сотрудников, адаптация и графики работы.']
 ].map(([id,name,description],i)=>({id,name,description,color:deptPalette20[[0,1,4,3,2,5][i]][0],lead:data.people.find(p=>p.departmentId===id)?.id||''}))};
 return data
}
function orgExit20(){
 for(const key of ['orgEditor20','deptEdit20','personId','hrNew','newDept20','newOperator20','newHead20'])delete f[key]
}
function saveOrg20(next){
 if(!next||!Array.isArray(next.departments))return 'Проверьте структуру отделов.';
 const old=org20(),removed=old.departments.find(d=>!next.departments.some(n=>n.id===d.id));
 const people=db.people.map(p=>({...p,departmentId:removed&&deptId20(p)===removed.id?'':deptId20(p)}));
 if(!validOrg20({org20:next,people}))return 'Проверьте названия и руководителей отделов.';
 const added=next.departments.find(d=>!old.departments.some(n=>n.id===d.id)),changed=next.departments.find(d=>d.id===f.deptEdit20);
 db.org20=next;db.people=people;
 const label=removed?'Отдел удалён':added?'Отдел создан':changed?'Отдел обновлён':'Компания обновлена';
 log('person',(removed||added||changed)?.id||'company20',(removed||added||changed||next).name,label);
 orgExit20();f.orgDept20='';f.orgQuery20='';f.orgRole20='';commit(label,true);return ''
}
function savePerson20(p,existing){
 const next=clone(org20());
 if(existing&&!db.people.some(q=>q.id===existing.id&&p.id===q.id))return 'Сотрудник больше не найден.';
 if(existing&&operator20(existing)&&(!operator20(p)||p.paused&&!existing.paused)){
  const active=capacityRuns16().find(r=>r.jobs.some(j=>!opDone15(j)&&j.crew.some(l=>l.personId===p.id)));
  if(active)return 'Есть незавершённый выезд · '+active.date+' · '+shiftLabel18(active)+'. Сначала завершите выезд или измените назначение в плане.'
 }
 const people=db.people.map(q=>q.id===existing?.id?p:{...q,departmentId:deptId20(q)});
 if(!existing)people.push(p);
 if(f.newHead20&&!existing)next.head=p.id;
 for(const d of next.departments)if(d.lead===p.id&&d.id!==p.departmentId)d.lead='';
 if(!validPeople10({people})||!validOrg20({org20:next,people}))return 'Проверьте данные сотрудника и отдел.';
 db.people=people;db.org20=next;
 const month=hrMonthValue10(),changed=JSON.stringify(existing?.pay?.[month])!==JSON.stringify(p.pay[month]);
 const label=existing?'Карточка обновлена':'Сотрудник добавлен';
 log('person',p.id,p.name,label,[p.position,next.departments.find(d=>d.id===p.departmentId)?.name].filter(Boolean).join(' · '));
 if(changed)log('hr',p.id,p.name,'Условия оплаты за '+month);
 orgExit20();
 if(!existing||f.orgDept20&&p.departmentId!==f.orgDept20||operator20(p)!==operator20(existing)){
  f.orgDept20='';f.orgQuery20='';f.orgRole20=''
 }
 if(p.departmentId)f.orgExpanded20=uniq([...(f.orgExpanded20||[]),p.departmentId]);
 commit(label,true);return ''
}
function avatar20(p,size=34){
 const initial=p.name.trim().split(/\s+/).map(t=>t[0]).slice(0,2).join('').toUpperCase();
 const style='--photo20:'+size+'px;';
 if(p.photo)return '<img alt="" class="orgAvatar20" style="'+style+'" src="'+esc(p.photo)+'">';
 if(Number.isInteger(p.portrait20)){
  const n=p.portrait20;
  return '<span aria-hidden="true" class="orgAvatar20 portrait20" style="'+style+'background-position:'+(n%4*100/3)+'% '+Math.floor(n/4)*100/3+'%"></span>'
 }
 const c=[...p.name].reduce((t,x)=>t+x.codePointAt(0),0)%deptPalette20.length;
 return '<span aria-hidden="true" class="orgAvatar20" style="'+style+'--ac20:'+deptPalette20[c][0]+'">'+(esc(initial)||ico('user-round',22))+'</span>'
}
function orgSide20(){
 const o=org20(),editing=f.personId||f.hrNew||f.orgEditor20,chart=!editing&&!f.hrPay20&&!f.hrKpi&&!f.hrSchedule18&&!f.hrDirectory20;
 return navItem13('org20Home','','network','Команда',db.people.length,chart&&!f.orgDept20)+
 navItem13('org20List','','contact-round','Сотрудники',null,!editing&&f.hrDirectory20)+
 navItem13('hr10Schedule','','calendar-range','Загрузка',null,!editing&&f.hrSchedule18)+
 navItem13('hr10Kpi','','gauge','Выезды и KPI',null,!editing&&f.hrKpi)+
 navItem13('org20Pay','','wallet','Payroll',null,!editing&&f.hrPay20)+
 navsection('org20Units','Отделы',o.departments.map(d=>navItem13('org20Focus',d.id,{svg:'<i class="unitDot20" style="background:'+esc(d.color)+'"></i>'},d.name,db.people.filter(p=>deptId20(p)===d.id).length,chart&&f.orgDept20===d.id)).join('')+
 (!o.departments.length?navItem13('org20Dept','','plus','Создать отдел'):''),
 ib('org20Dept','','plus','Добавить отдел','',15))+
 navsection('org20Create','Добавить',navItem13('hr10New','','user-round-plus','Новый сотрудник',null,f.hrNew&&!f.newOperator20)+
 navItem13('hr10New','operator','route','Новый оператор',null,f.hrNew&&f.newOperator20)+
 navItem13('org20Company','','building-2','Настройки компании',null,f.orgEditor20==='company'))
}
function orgAction20(a,k){
 if(view!=='people')return;
 const d=org20().departments.find(r=>r.id===k);
 switch(a){
  case 'org20Home':case 'org20Close':return go('people');
  case 'org20Pay':return go('people',{hrPay20:true,hrMonth:hrMonthValue10()});
  case 'org20List':return go('people',{hrDirectory20:true});
  case 'org20Company':return go('people',{orgEditor20:'company'});
  case 'org20Dept':return go('people',{orgEditor20:'department',deptEdit20:k});
  case 'org20Head':return go('people',{hrNew:true,newHead20:true});
  case 'org20Focus':return go('people',{orgDept20:d?.id||''});
  case 'org20Add':{
   const members=db.people.filter(p=>deptId20(p)===k);
   return go('people',{hrNew:true,newDept20:d?.id||'',newOperator20:!!d&&!!members.length&&members.every(operator20)})
  }
  case 'org20Mode':f.orgRole20=k;render(true);return;
  case 'org20Clear':f.orgRole20='';f.orgQuery20='';f.orgDept20='';render(true);return;
  case 'org20Expand':{
   const expanded=new Set(f.orgExpanded20||[]);
   if(expanded.has(k))expanded.delete(k);else expanded.add(k);
   f.orgExpanded20=[...expanded];render();return
  }
 }
}
function position20(p){return p.position||(operator20(p)?'Оператор':'Сотрудник')}
function orgStatus20(p,info,lead){
 if(!operator20(p))return ['in',lead?'Руководитель отдела':'В команде'];
 if(info?.legs.some(l=>['enroute','arrived','ready'].includes(l.j.state)||l.j.state==='recording'&&!mobileMode17(l.j.mode)))return ['busy','На выезде'];
 const pending=info?.legs.filter(l=>l.j.state==='planned');
 if(pending?.length)return ['plan','В плане · '+hrTime15(pending[0].from)];
 if(info?.off)return ['off',info.off];
 if(!p.dispatch)return ['plan','По графику плана'];
 return ['in','Доступен для смены']
}
function contact20(p){
 const link=p.telegram?['https://t.me/'+p.telegram,'message-circle','Открыть Telegram']:p.email?['mailto:'+encodeURIComponent(p.email).replace('%40','@'),'mail','Написать письмо']:p.phone?['tel:'+p.phone.replace(/[^+0-9]/g,''),'phone','Позвонить']:null;
 return link?'<a class="orgChat20" href="'+esc(link[0])+'" '+tip(link[2]+' · '+p.name)+' target="_blank" rel="noopener noreferrer">'+ico(link[1],15)+'</a>':''
}
function orgCard20(p,info,lead=false,chief=false){
 const [tone,status]=orgStatus20(p,info,lead),link=contact20(p);
 return '<div class="orgCard20'+(chief?' chief20':'')+'">'+btn('hr10Edit',p.id,'<span class="orgFace20">'+avatar20(p,chief?40:34)+(lead?'<span class="leader20" title="Руководитель отдела">'+ico('badge-check',13)+'</span>':'')+'</span>'+
 '<span class="orgBio20"><strong class="clip" translate="no">'+esc(p.name)+'</strong>'+
 '<span class="clip">'+esc(position20(p))+'</span><small class="clip '+tone+'"><i></i>'+esc(chief&&!operator20(p)?'Руководитель компании':status)+'</small></span>'+
 (link?'':ico('chevron-right',14)),'orgPerson20',p.name+' · '+position20(p)+(lead?' · Руководитель отдела':''))+link+'</div>'
}
function orgResults20(){
 const o=org20(),all=db.people,scope=o.departments.find(d=>d.id===f.orgDept20);
 const roles=f.orgRole20||'',q=fold(f.orgQuery20),search=!!(roles||q||scope);
 const byId=new Map(o.departments.map(d=>[d.id,d])),matches=s=>fold(s).includes(q);
 const rows=all.filter(p=>{
  const dep=byId.get(deptId20(p));
  if(scope&&scope!==dep||roles==='op'&&!operator20(p)||roles==='office'&&operator20(p))return false;
  return !q||matches([p.name,position20(p),dep?.name||'Без отдела',p.dispatch?.base,p.phone,p.email,p.telegram].join(' '))
 });
 const info=new Map(hrDaySchedule18(all,capacityRuns16(),day()).rows.map(r=>[r.person.id,r]));
 const chief=rows.find(p=>p.id===o.head);
 const card=(p,lead=false)=>orgCard20(p,info.get(p.id),lead);
 const brief='<div class="orgBrief20">'+(scope?'<b translate="no">'+esc(scope.name)+'</b> · ':'')+
 (search?'Найдено '+number(rows.length)+' из '+number(all.length):count(all.length,'сотрудник','сотрудника','сотрудников')+' · '+count(o.departments.length,'отдел','отдела','отделов')+' · '+count(operators20(all).length,'оператор','оператора','операторов'))+
 (search?btn('org20Clear','',ico('x',13)+'Сбросить','txt link'):'')+'</div>';
 const none='<div class="orgNo20">'+ico('user-round-search',26)+'<b>Ничего не найдено</b><span>Измените запрос или сбросьте фильтры.</span>'+btn('org20Clear','','Сбросить фильтры','btn')+'</div>';
 if(f.hrDirectory20)return brief+(rows.length?'<div class="orgList20">'+rows.slice().sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(p=>{
  const d=byId.get(deptId20(p)),[tone,status]=orgStatus20(p,info.get(p.id),d?.lead===p.id);
  const link=contact20(p);
  return '<div class="orgEntry20">'+btn('hr10Edit',p.id,'<span>'+avatar20(p)+'<span class="clip"><b translate="no">'+esc(p.name)+'</b><small class="clip">'+esc(position20(p))+'</small></span></span><span class="clip">'+esc(d?.name||'Без отдела')+'</span><small class="clip '+tone+'"><i></i>'+esc(status)+'</small><span class="clip">'+esc(p.telegram?'@'+p.telegram:p.email||p.phone||'—')+'</span>','',p.name)+(link||ib('hr10Edit',p.id,'chevron-right','Открыть карточку · '+p.name,'',14))+'</div>'
 }).join('')+'</div>':search?none:'<div class="orgNo20">Список пока пуст.'+btn('hr10New','','Добавить сотрудника','btn violet')+'</div>');
 const nodes=btn('org20Company','','<span class="orgLogo20">'+(o.name==='EGOX'?LOGO.mark:esc(o.name.slice(0,2).toUpperCase()))+'</span><span class="orgBio20"><strong class="clip" translate="no">'+esc(o.name)+'</strong><span class="clip">'+esc(o.city||'Компания')+'</span></span>'+ico('pencil',13),'orgCompany20','Настроить компанию · '+o.name);
 const noChief='<div class="orgVacancy20">'+(all.length?btn('org20Company','',ico('user-round-check',16)+'Назначить руководителя','txt'):'')+btn('org20Head','',ico('plus',15)+(all.length?'Создать':'Добавить руководителя'),'txt link')+'</div>';
 const rootNode=!search?'<div class="orgRoot20">'+nodes+(chief?orgCard20(chief,info.get(chief.id),false,true):noChief)+'</div>':chief&&!scope&&!deptId20(chief)?'<div class="orgRoot20">'+orgCard20(chief,info.get(chief.id),false,true)+'</div>':'';
 const panels=[];
 const grouped=new Map();
 for(const p of rows){
  if(p===chief&&!deptId20(p))continue;
  const dept=deptId20(p);if(!grouped.has(dept))grouped.set(dept,[]);grouped.get(dept).push(p)
 }
 for(const d of o.departments){
  if(scope&&scope!==d)continue;
  const team=grouped.get(d.id)||[];
  if(!team.length&&(roles||q&&!matches(d.name)))continue;
  team.sort((a,b)=>+(b.id===d.lead)-+(a.id===d.lead));
  const expanded=search||f.orgExpanded20?.includes(d.id),visible=expanded?team:team.slice(0,2);
  const works=team.filter(p=>info.get(p.id)?.legs?.some(l=>!opDone15(l.j)&&!(l.j.state==='recording'&&mobileMode17(l.j.mode)))).length;
  panels.push('<div class="orgJoint20"><section class="orgUnit20" style="--ac20:'+esc(d.color)+'"><div class="orgUnitHead20">'+
    btn('org20Dept',d.id,'<strong class="clip" translate="no">'+esc(d.name)+'</strong><span>'+team.length+'</span>','orgUnitTitle20','Настроить отдел · '+d.name)+
    ib('org20Dept',d.id,'pencil','Изменить отдел · '+d.name,'',13)+ib('org20Add',d.id,'plus','Добавить в отдел · '+d.name,'',16)+'</div>'+
    (d.description?'<p title="'+esc(d.description)+'">'+esc(d.description)+'</p>':'')+
    (works?'<div class="assigned20">'+works+' в плане сегодня</div>':'')+
    (team.length?visible.map(p=>card(p,p.id===d.lead)).join(''):btn('org20Add',d.id,ico('user-round-plus',15)+'Добавить сотрудника','orgAdd20'))+
    (team.length>2&&!search?btn('org20Expand',d.id,(expanded?'Свернуть':'Ещё '+(team.length-2)) +ico(expanded?'chevron-up':'chevron-down',14),'orgMore20','','aria-expanded="'+!!expanded+'"'):'')+'</section></div>')
 }
 const loose=grouped.get('')||[];
 return brief+rootNode+(panels.length?'<div class="orgGrid20'+(search?' plain20':panels.length===1?' single20':'')+'">'+panels.join('')+'</div>':'')+
  (loose.length?'<div class="orgLoose20"><b>Без отдела · '+loose.length+'</b>'+ib('org20Add','','plus','Добавить без отдела','',15)+'</div><div class="orgGrid20 plain20">'+loose.map(p=>card(p)).join('')+'</div>':'')+
  (!panels.length&&!rows.length&&search?none:!search&&!panels.length?'<div class="orgNo20"><b>Создайте первый отдел</b><span>Добавляйте людей сразу в отдел или назначьте его позже в карточке сотрудника.</span>'+btn('org20Dept','',ico('plus',14)+'Создать отдел','btn')+'</div>':'')
}
function orgPage20(){
 const filter=(k,title)=>btn('org20Mode',k,title,'pill'+((f.orgRole20||'')===k?' on':''),'','aria-pressed="'+((f.orgRole20||'')===k)+'"');
 return '<section class="orgMain20">'+header(f.hrDirectory20?'Сотрудники':'Команда',null,null,
 btn('org20Dept','',ico('plus',14)+'Отдел','btn')+btn('hr10New','',ico('plus',14)+'Сотрудник','btn violet'))+
 '<div class="orgTools20"><div class="pills">'+filter('','Все')+filter('op','Операторы')+filter('office','Без выездов')+'</div>'+
 '<label>'+ico('search',15)+'<input id="orgSearch20" aria-label="Найти сотрудника или отдел" type="search" placeholder="Сотрудник, должность или отдел" value="'+esc(f.orgQuery20)+'"></label></div>'+
 '<div class="bodyScroll orgScroll20"><div id="orgResults20">'+orgResults20()+'</div></div></section>'
}
document.addEventListener('input',e=>{
 if(e.target.id!=='orgSearch20'||view!=='people')return;
 f.orgQuery20=e.target.value;
 const results=$('#orgResults20');
 if(results){results.innerHTML=orgResults20();results.parentElement.scrollTop=0}
});

