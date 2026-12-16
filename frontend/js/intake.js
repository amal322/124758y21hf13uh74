/* Intake is an editable draft, separate from the saved customer and order registers. */
function tabLabel9(s){
 if(s.view==='home')return ({chat:team24[s.f.aiKey24]?.[0]||'AI',tasks:'Tasks',signals:'Сигналы',analytics:'Analytics'})[s.f.aiPage24]||'Обзор';
 if(s.view==='planning'&&s.f.opReviews)return 'Reviews';
 if(s.view==='connections'&&s.f.provider)return provider13(s.f.provider)?.name||'Подключения';
 if(s.view==='planning'&&s.f.orderId)return orderById7(s.f.orderId)?.name||screens.planning[0];
 if(s.view!=='orders')return screens[s.view][0];
 if(s.f.ordersPage==='contracts')return 'Контракты заказа';
 if(s.f.ordersPage==='brief')return 'Бриф заказа';
 if(s.f.ordersPage==='customers')return customerById9(s.f.customerId)?.name||'Клиенты';
 if(s.f.ordersPage==='slack')return 'Входящие Slack';
 if(s.f.ordersPage==='new')return 'Новый заказ';
 return orderById7(s.f.orderId)?.name||'Customers and Orders'
}
function orderTitle9(name,rows){
 const n=(rows||[]).reduce((t,r)=>t+Math.round((+r.hours||0)*100),0)/100;
 return (customerName9(name)||'Без клиента')+' · '+number(n)+' ч'
}
// Imported orders may have names chosen by the customer instead of a generated title.
function revisedTitle29(order,name,rows){
 if(order?.name&&order.name!==orderTitle9(order.client,order.requirements))return order.name;
 return orderTitle9(name,rows)
}
function clientControl9(name='',id='clientList9',needed=true){
 return inp('oclient',name,'Выберите или введите компанию','list="'+id+'" maxlength="120" autocomplete="off" aria-label="Клиент" '+(needed?'required':''))+
 '<datalist id="'+id+'">'+opts((db.customers||[]).map(c=>c.name).sort((a,b)=>a.localeCompare(b,'ru')))+'</datalist>'
}
function ownerOptions9(){
 return uniq([...(db.people||[]).map(p=>p.name),...db.orders.map(o=>o.owner),...db.agents.map(a=>a.name)].filter(Boolean)).sort((a,b)=>a.localeCompare(b,'ru'))
}
function ownerControl9(val=''){
 return inp('oowner',val,'Имя сотрудника','list="orderOwners9" maxlength="120" autocomplete="off" required aria-label="Владелец заказа"')+
 '<datalist id="orderOwners9">'+opts(ownerOptions9())+'</datalist>'
}
function ownerName9(s){
 const name=customerName9(s);
 return ownerOptions9().find(p=>customerKey9(p)===customerKey9(name))||name
}
function ownerForm9(o){
 modal('owner9','Владелец заказа','<div class="own9"><span translate="no">'+esc(o.name)+'</span>'+field('Кто отвечает за заказ',ownerControl9(o.owner))+'</div>');
 edit={id:o.id}
}
function changeOwner9(data){
 const o=orderById7(edit.id),next=ownerName9(data.oowner);
 if(!o)return error('Заказ не найден.');
 if(!next||next.length>120)return error('Укажите имя владельца заказа.');
 if(o.owner===next)return closeFloat();
 const old=o.owner;o.owner=next;
 log('order',o.id,o.name,'Владелец заказа',(old?old+' → ':'')+next);
 commit('Владелец сохранён')
}
function updateTitle9(o){
 orderScope11(o);
 const heading=$('#dock5Title',menu);
 if(!heading)return;
 const name=customerName9(o.client);
 syncInlineCustomer10($('#modal',menu));
 const value=name?revisedTitle29(orderById7(o.id),name,o.requirements):o.id?'Изменить заказ':'Новый заказ';
 heading.textContent=value;heading.title=value;
 const info=$('#customerNote9',menu);
 if(!info)return;
 const c=customerByName9(name);
 info.textContent=!name?'':c?[c.contact,c.role,c.email||c.phone].filter(Boolean).join(' · '):'';
 info.hidden=!info.textContent
}
let draftIntake9={text:'',client:'',file:'',seq:0};
function blankIntake9(){draftIntake9={text:'',client:'',file:'',seq:draftIntake9.seq+1}}
function intakeShown9(){
 return view==='orders'&&!f.orderId&&(f.ordersPage==='new'||!f.ordersPage&&!db.orders.length)
}
function orderLanding9(){
 const goBack=db.orders.length?btn('ordAll9','',ico('chevron-left',14)+'Все заказы','txt'):'';
 const d=draftIntake9;
 return header('Новый заказ',null,null,goBack)+
 '<div class="bodyScroll newBody9"><div class="intake9">'+orderArt7()+
 '<h2>Что нужно собрать?</h2>'+
 '<p>Вставьте описание заказа, приложите файл или составьте заказ вручную.</p>'+
 '<form id="launch9" autocomplete="off">'+
 '<label class="who9">'+ico('building-2',16)+'<span>Клиент</span>'+clientControl9(d.client,'launchClients9',false)+'</label>'+custOutlet10(d.client)+
 '<textarea rows="4" maxlength="100000" id="newText9" aria-label="Описание заказа" placeholder="Например, 200 часов ремонта авто и 100 часов работы с металлом. Самарканд, до 15 февраля…">'+esc(d.text)+'</textarea>'+
 '<div id="fileSummary9" class="attached9" '+(d.file?'':'hidden')+'>'+ico('file-text',14)+'<span class="clip">'+esc(d.file)+'</span>'+ib('ordRemoveFile9','','x','Убрать файл','',14)+'</div>'+
 '<div class="intakeTools9"><label class="txt fileLabel8 attach9" title="PDF, DOCX, XLSX, CSV, TSV, TXT, MD, JSON · до 8 МБ">'+ico('paperclip',15)+'Добавить файл<input id="launchFile9" type="file" accept="'+briefAccept8+'"></label>'+
 '<span class="split9"></span>'+btn('ordManual9','',ico('square-pen',15)+'Ввести вручную','txt')+
 '<div class="spacer"></div><button type="submit" class="btn violet" id="launchSend9">'+ico('scan-text',15)+'Разобрать'+ico('arrow-up-right',15)+'</button></div>'+
 '</form><div class="intakeBelow9">'+
 '<div id="initialNote9" role="status" aria-live="polite"></div>'+
 '<span id="llmChoice9" '+(integr8.llm?'':'hidden')+'><label><input type="checkbox" id="initialModel9" '+(integr8.auto10?'checked':'')+'>'+ico('sparkles',14)+'Использовать LLM</label>Текст и категории будут переданы в OpenAI</span>'+
 '</div></div></div>'
}
function workspaceInput9(x){
 const form=x.form;
 if(form?.id==='launch9'){
  if(x.id==='newText9'){
   draftIntake9.seq++;draftIntake9.text=x.value;
   const n=$('#initialNote9');if(n)n.textContent=''
  }
  if(x.name==='oclient')draftIntake9.client=x.value
 }
 if(x.name==='oclient'&&fly==='order'&&form?.id==='modal')updateTitle9(orderFields8())
}
function forgetFile9(){
 const d=draftIntake9;d.seq++;
 if(d.file&&d.text===d.original){d.text='';$('#newText9').value=''}
 d.file='';delete d.original;
 writeIntake12();$('#fileSummary9').hidden=true;$('#initialNote9').textContent=''
}
async function acceptLaunchFile9(file,approved=false){
 const form=$('#launch9');if(!form||!file||fly)return;
 const d=draftIntake9,n=$('#initialNote9'),input=$('#launchFile9');input.value='';
 if(!approved&&d.text.trim())return askInline('Заменить описание текстом из файла?','Заменить',()=>acceptLaunchFile9(file,true));
 const ticket=++d.seq;form.dataset.readTicket9=String(ticket);
 n.textContent='Читаем файл…';form.classList.add('reading9');
 try{
  const text=await readBriefFile8(file);
  if(!form.isConnected||draftIntake9!==d||d.seq!==ticket)return;
  d.file=file.name;d.text=text;d.original=text;
  $('#newText9').value=text;$('#fileSummary9').hidden=false;$('#fileSummary9 span').textContent=file.name;
  n.textContent='';$('#newText9').scrollTop=0;writeIntake12()
 }catch(e){if(form.isConnected&&draftIntake9===d&&ticket===d.seq)n.textContent=e.message}
 finally{
  if(form.dataset.readTicket9===String(ticket)){
   delete form.dataset.readTicket9;form.classList.remove('reading9')
  }
 }
}
function beginRequest9(manual){
 const form=$('#launch9');if(!form||form.classList.contains('reading9'))return;
 const text=$('#newText9').value.trim(),client=customerName9(form.elements.oclient.value);
 if(!manual&&!text){
  $('#initialNote9').textContent='Вставьте текст или добавьте файл для разбора.';$('#newText9').focus();return
 }
 const useModel=!manual&&integr8.llm&&$('#initialModel9')?.checked;
 const source={text,client,file:draftIntake9.file,fromLanding:true};
 ordOpenForm(null,null,manual?'cat':'brief',source);
 if(!manual)return briefAct8(useModel?'ordLiveBriefModel':'ordLiveBriefLocal')
}
for(const type of ['dragover','dragleave','drop'])document.addEventListener(type,e=>{
 const form=e.target.closest?.('#launch9');if(!form||fly)return;
 if(type==='dragover'||type==='drop')e.preventDefault();
 form.classList.toggle('drag9',type==='dragover');
 if(type==='drop')acceptLaunchFile9(e.dataTransfer?.files?.[0])
});

