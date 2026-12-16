/* A job title is descriptive. Only the explicit fieldwork flag makes a
   colleague available to the planner. A paused operator retains their role. */
const suggestedTitles20=['Оператор','Старший оператор','Координатор','Агент по локациям','Руководитель','Директор','Специалист по качеству','Менеджер проекта','HR','Бухгалтер'];
const operatorTitle20=value=>['оператор','старший оператор','operator','senior operator','katta operator'].includes(fold(value));
function salaryAt20(p,month){
 if(!p)return null;
 const dates=Object.keys(p.pay||{}).filter(k=>Object.hasOwn(p.pay[k],'salary')).sort();
 // A dated salary applies forward. It cannot retroactively change a month
 // recorded before the first salary entry.
 const last=dates.filter(k=>k<=month).pop();
 if(last)return p.pay[last].salary;
 return dates.length?null:p.salary??null
}
function payroll20(p,month){
 const row=p?.pay?.[month],salary=salaryAt20(p,month);
 if(!row&&salary==null)return null;
 const fees=hrPay10(row||{collected:0,accepted:0,rate:null,bonus:null});
 return {...fees,salary,total:fees.total==null?null:hrRound10(fees.total+(salary??0))}
}
function personIdentity20(p,operator){
 const dept=p?deptId20(p):f.newDept20||'';
 const position=p?.position||(operator?'Оператор':!p&&f.newHead20?'Директор':'');
 const departments=org20().departments.map(d=>[d.id,d.name]);
 const roles=uniq([...suggestedTitles20,...db.people.map(q=>q.position).filter(Boolean)]);
 const hasPic=!!p?.photo||Number.isInteger(p?.portrait20);
 const preview=p||{id:'draft',name:'',photo:''};
 return '<div class="personIdentity20">'+
  '<div class="personPicture20"><label class="personUpload20" title="Загрузить фото">'+
   '<span data-photo-preview20>'+avatar20(preview,66)+'</span><i>'+ico(ART.camera?'camera':'plus',13)+'</i>'+
   '<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Загрузить фото сотрудника" id="personImage20"></label>'+
   '<input type="hidden" name="photo" value="'+esc(p?.photo)+'">'+
   '<button type="button" class="txt" id="photoRemove20" '+(hasPic?'':'hidden')+'>Убрать фото</button>'+
   '<label class="personPick20" for="personImage20" '+(hasPic?'hidden':'')+'>Добавить фото</label></div>'+
  '<div class="personBasics20">'+
   field('Имя и фамилия',inp('hrName',p?.name,'Имя сотрудника','maxlength="100" required'))+
   '<div class="hrCols10">'+field('Должность',inp('position',position,'Выберите или введите свою','maxlength="100" list="positions20" required')+
   '<datalist id="positions20">'+roles.map(label=>'<option value="'+esc(label)+'"></option>').join('')+'</datalist>')+
   field('Отдел',sel('departmentId',[['','Без отдела'],...departments],dept))+'</div></div>'+
  '</div><div class="hrCols10 three personContacts20">'+
  field('Телефон',inp('phone',p?.phone,'+998 90 123 45 67','type="tel" maxlength="40"'))+
  field('Электронная почта',inp('email',p?.email,'name@company.com','type="email" maxlength="160"'))+
  field('Telegram',inp('telegram',p?.telegram?'@'+p.telegram:'','@username','maxlength="33" autocapitalize="off" spellcheck="false"'))+
  '</div><div class="personShift20"><label><input type="checkbox" name="operator" '+(operator?'checked':'')+'><span>Участвует в выездах</span></label>'+
  '<p>Планировщик сможет назначать сотрудника оператором в свободные часы.</p></div>'
}
function personError20(form,msg,name){
 const err=$('.hrError10',form);
 if(err){err.textContent=msg;err.scrollIntoView?.({block:'nearest'})}
 if(name)form.elements?.[name]?.focus?.()
}
function readPerson20(data,form,existing){
 const get=k=>String(data.get(k)??'').trim(),legacy=!data.has('position');
 const operator=data.has('operator')||legacy&&(existing?operator20(existing):true);
 const salary=get('salary')?readRate(data.get('salary')):data.has('salary')?null:salaryAt20(existing,hrMonthValue10());
 const position=get('position')||(legacy?(existing?.position||'Оператор'):'');
 const p={id:existing?.id||id(),name:get('hrName'),operator,position,departmentId:legacy&&existing?deptId20(existing):get('departmentId'),
  phone:get('phone'),email:get('email'),telegram:get('telegram').replace(/^@/,''),
  photo:get('photo'),portrait20:form.dataset.photoDirty==='1'?undefined:existing?.portrait20,salary};
 if(!p.name||p.name.length>100)return {error:'Укажите имя сотрудника до 100 символов.',field:'hrName'};
 if(!p.position||p.position.length>100)return {error:'Укажите должность до 100 символов.',field:'position'};
 if(p.departmentId&&!org20().departments.some(d=>d.id===p.departmentId))return {error:'Выберите существующий отдел.',field:'departmentId'};
 if(p.phone&&(!/^\+?[\d\s().-]+$/.test(p.phone)||p.phone.replace(/\D/g,'').length<5||p.phone.length>40))return {error:'Проверьте номер телефона.',field:'phone'};
 if(p.email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)||p.email.length>160))return {error:'Проверьте адрес электронной почты.',field:'email'};
 if(get('telegram')&&!/^[A-Za-z0-9_]{1,32}$/.test(p.telegram))return {error:'Укажите имя в Telegram, например @username.',field:'telegram'};
 if(get('salary')&&salary===null)return {error:'Укажите оклад от 0 до 99 999 $ с точностью до цента.',field:'salary'};
 return {person:p}
}
function syncOperator20(form){
 const active=form.elements.operator.checked;
 for(const section of $$('[data-person-fieldwork20]',form))section.hidden=section.disabled=!active;
 $('#hrPreview10',form).innerHTML=hrPreview10(hrFields10(form),active)
}
function refreshPortrait20(form){
 const existing=db.people.find(p=>p.id===form.dataset.person);
 const p={id:existing?.id||'draft',name:form.elements.hrName.value.trim(),photo:form.elements.photo.value,
  portrait20:form.dataset.photoDirty==='1'?undefined:existing?.portrait20};
 const hasPic=!!p.photo||Number.isInteger(p.portrait20);
 $('[data-photo-preview20]',form).innerHTML=avatar20(p,66);
 $('#photoRemove20',form).hidden=!hasPic;
 $('.personPick20',form).hidden=hasPic
}
function setPortrait20(form,value){
 const field=form.elements.photo;
 field.value=value;
 const p=db.people.find(p=>p.id===form.dataset.person);
 form.dataset.photoDirty=value!==(p?.photo||'')||Number.isInteger(p?.portrait20)?'1':'0';
 refreshPortrait20(form)
}
async function readPortrait20(input){
 const form=input.form,file=input.files?.[0];
 if(!file||!form)return;
 input.value='';
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)
  return personError20(form,'Выберите JPG, PNG или WebP до 12 МБ.');
 const temp=URL.createObjectURL(file);
 const submit=$('button[type=submit]',form),remove=$('#photoRemove20',form);
 submit.disabled=remove.disabled=input.disabled=true;
 form.dataset.photoBusy='1';
 try{
  const img=new Image();
  img.src=temp;
  await img.decode();
  if(!form.isConnected)return;
  const side=Math.min(img.naturalWidth,img.naturalHeight);
  if(!side)throw Error();
  // Crop locally to a square thumbnail. Only the raster data is stored.
  const canvas=document.createElement('canvas');
  const size=canvas.width=canvas.height=Math.min(side,192);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#282931';ctx.fillRect(0,0,size,size);
  ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);
  for(const quality of [.84,.66,.48]){
   const photo=canvas.toDataURL('image/jpeg',quality);
   if(photo.startsWith('data:image/jpeg;base64,')&&photo.length<=65000){
    setPortrait20(form,photo);
    return
   }
  }
  throw Error()
 }catch{
  if(form.isConnected)personError20(form,'Не удалось прочитать фото. Попробуйте другой файл.')
 }finally{
  URL.revokeObjectURL(temp);
  submit.disabled=remove.disabled=input.disabled=false;
  delete form.dataset.photoBusy
 }
}
function personInput20(e){
 const x=e.target,form=x.form;
 if(form?.id!=='hrForm10')return;
 if(x.name==='hrName')refreshPortrait20(form);
 if(x.name==='operator'){
  form.dataset.manualRole20='1';
  if(x.checked&&!form.elements.position.value.trim())form.elements.position.value='Оператор';
  syncOperator20(form)
 }
 // Suggest fieldwork only during creation. Renaming an existing position
 // must not silently remove an operator from the roster.
 if(x.name==='position'&&!form.dataset.person&&!form.dataset.manualRole20){
  const title=x.value.trim(),active=operatorTitle20(title);
  if(active||form.dataset.autoRole20||suggestedTitles20.some(t=>fold(t)===fold(title))){
   form.dataset.autoRole20='1';
   form.elements.operator.checked=active;
   syncOperator20(form)
  }
 }
}
document.addEventListener('input',personInput20);
document.addEventListener('change',e=>{
 if(e.target.id==='personImage20')readPortrait20(e.target)
});
document.addEventListener('click',e=>{
 if(e.target.id==='photoRemove20'){
  $('.hrError10',e.target.form).textContent='';
  setPortrait20(e.target.form,'')
 }
});

