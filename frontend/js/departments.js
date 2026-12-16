/* The chart points to the same employees used by HR and dispatch.
   Department membership is stored on the employee, never copied into a roster. */
const deptPalette20=[
 ['#7189f3','Синий'],['#d6a552','Янтарный'],['#de7468','Коралловый'],['#52b899','Зелёный'],
 ['#b18bea','Фиолетовый'],['#e182ad','Розовый'],['#56aec9','Бирюзовый'],['#9a9da9','Серый']
];
const deptNameKey20=s=>s.trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
function validOrg20(data){
 if(!Array.isArray(data?.people))return false;
 if(data.org20===undefined&&data.people.every(p=>p&&(p.departmentId===undefined||p.departmentId==='')))return true;
 const org=data.org20===undefined?org20(data):data.org20;
 const text=(v,n)=>typeof v==='string'&&v.length<=n;
 if(!org||Array.isArray(org)||!text(org.name,100)||!org.name.trim()||
    org.city!==undefined&&!text(org.city,100)||!Array.isArray(org.departments))return false;
 const members=new Map();
 for(const p of data.people){
  if(!p||!hrKey10(p.id)||members.has(p.id)||p.departmentId!==undefined&&p.departmentId!==''&&!hrKey10(p.departmentId))return false;
  members.set(p.id,deptId20(p,data))
 }
 if(org.head!==''&&!members.has(org.head))return false;
 const names=new Set(),ids=new Set();
 for(const d of org.departments){
  if(!d||Array.isArray(d)||!hrKey10(d.id)||ids.has(d.id)||!text(d.name,80)||!d.name.trim()||
     d.description!==undefined&&!text(d.description,240)||!text(d.color,7)||!/^#[a-f\d]{6}$/i.test(d.color)||
     d.lead!==''&&members.get(d.lead)!==d.id)return false;
  const name=deptNameKey20(d.name);
  if(names.has(name))return false;
  names.add(name);ids.add(d.id)
 }
 for(const department of members.values())if(department!==''&&!ids.has(department))return false;
 return true
}
function deptColors20(dept,index){
 const colors=deptPalette20.slice(),chosen=(dept?.color||colors[index%colors.length][0]).toLowerCase();
 if(!colors.some(([hex])=>hex===chosen))colors.push([chosen,'Текущий цвет']);
 return '<fieldset class="deptPalette20"><legend>Цвет отдела</legend><div>'+colors.map(([hex,name])=>
  '<label title="'+esc(name)+'"><input type="radio" name="deptColor" value="'+hex+'" aria-label="'+esc(name)+'"'+(hex===chosen?' checked':'')+'><span style="--dept-swatch:'+hex+'">'+ico('check',14)+'</span></label>'
 ).join('')+'</div></fieldset>'
}
function deptEditor20(){
 const org=org20(),company=f.orgEditor20==='company',key=company?'':f.deptEdit20||'';
 const dept=org.departments.find(d=>d.id===key);
 const back=btn('org20Close','',ico('chevron-left',14)+'Команда','txt');
 if(key&&!dept)return header('Структура команды')+'<div class="bodyScroll"><div class="deptMissing20">'+back+'<p>Этот отдел уже удалён.</p></div></div>';
 const title=company?'Компания':dept?'Настройки отдела':'Новый отдел';
 const candidates=db.people.filter(p=>company||key&&deptId20(p)===key).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 const options=candidates.map(p=>[p.id,p.name+(p.position?' · '+p.position:'')]);
 const lead=field(company?'Руководитель компании':'Руководитель отдела',
  sel('deptLead',options,company?org.head:dept?.lead,'Не назначен',options.length?'':'disabled'));
 const name=field(company?'Название компании':'Название отдела',
  inp('deptName',company?org.name:dept?.name,company?'Название компании':'Например, контроль качества','maxlength="'+(company?100:80)+'" required'));
 const body=company?
  field('Город или офис',inp('deptCity',org.city,'Например, Ташкент','maxlength="100"'))+lead+
   (!options.length?'<p>Добавьте сотрудника, чтобы выбрать руководителя компании.</p>':''):
  field('Задачи отдела','<textarea name="deptDescription" maxlength="240" rows="3" placeholder="За что отвечает команда">'+esc(dept?.description)+'</textarea>')+
  deptColors20(dept,org.departments.length)+lead+
   (!options.length?'<p>Когда добавите сотрудников в отдел, здесь можно будет выбрать руководителя.</p>':'');
 return header('Структура команды')+'<section class="bodyScroll"><form id="deptForm20" data-dept="'+esc(key)+'" data-kind="'+(company?'company':'department')+'" autocomplete="off">'+
  '<div class="hrTop10">'+back+'<h2>'+title+'</h2></div>'+name+body+
  '<div class="deptError20" role="alert"></div><div class="deptActions20">'+
  (dept?btn('dept20Remove',key,ico('trash-2',14)+'Удалить отдел','txt deptRemove20'):'')+
  '<span class="spacer"></span>'+btn('org20Close','','Отмена','txt')+
  '<button type="submit" class="btn violet">'+(company||dept?'Сохранить':'Создать отдел')+'</button></div></form></section>'
}
function deptSubmit20(form){
 const values=new FormData(form),value=k=>String(values.get(k)??'').trim();
 const key=form.dataset.dept,company=form.dataset.kind==='company',name=value('deptName'),lead=value('deptLead');
 const fail=(msg,k)=>{if(k)form.elements[k]?.focus();$('.deptError20',form).textContent=msg};
 const next=clone(org20());
 if(!name)return fail(company?'Введите название компании.':'Введите название отдела.','deptName');
 if(lead&&!db.people.some(p=>p.id===lead&&(company||key&&deptId20(p)===key)))return fail('Обновите выбор руководителя.','deptLead');
 if(company){
  Object.assign(next,{name,city:value('deptCity'),head:lead})
 }else{
  if(next.departments.some(d=>d.id!==key&&deptNameKey20(d.name)===deptNameKey20(name)))return fail('Отдел с таким названием уже есть.','deptName');
  const d=next.departments.find(row=>row.id===key);
  if(key&&!d)return fail('Этот отдел уже удалён.');
  const fields={name,description:value('deptDescription'),color:value('deptColor'),lead};
  if(d)Object.assign(d,fields);
  else next.departments.push({id:id(),...fields})
 }
 const error=saveOrg20(next);
 if(error)fail(error)
}
function deptAction20(a,k){
 if(a!=='dept20Remove'||view!=='people'||f.orgEditor20!=='department'||f.deptEdit20!==k)return;
 const dept=org20().departments.find(d=>d.id===k);
 if(!dept)return;
 const n=db.people.filter(p=>deptId20(p)===k).length;
 const message='Удалить отдел «'+dept.name+'»? '+(n?count(n,'сотрудник','сотрудника','сотрудников')+
  (n%10===1&&n%100!==11?' перейдёт':' перейдут')+' в раздел «Без отдела». Графики и назначения сохранятся.':'В этом отделе нет сотрудников.');
 askInline(message,'Удалить отдел',()=>{
  const next=clone(org20());
  next.departments=next.departments.filter(d=>d.id!==k);
  const error=saveOrg20(next);
  if(error)toast(error)
 },'delete')
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='deptForm20')return;
 e.preventDefault();deptSubmit20(e.target)
});

