/* A signed record is a manual attestation. A separate check of the scope is required. */
const memoNames={none:'Не создан',draft:'Черновик',sent:'На подписании',signed:'Подписан',declined:'Отказ'};
const permitNames={none:'Не подтверждено',yes:'Подтверждено',future:'Ещё не действует',expired:'Срок истёк',revoked:'Отозвано',review:'Нужна проверка'};
function memoState(l){return l.memo?.state||'none'}
function memoSite(l){
 return {id:l.id,name:l.name,org:l.org||'',city:l.city,country:l.country,address:l.address||'',point:JSON.stringify([l.lat,l.lng]),gps:l.exact&&l.lat!=null&&l.lng!=null?l.lat+', '+l.lng:'',
   cats:l.cats.map(i=>TAX[i].join(' / ')).sort().join(' · '),task:l.task||'',contact:[l.contact,l.role,l.phone,l.email].filter(Boolean).join(' · ')}
}
function memoChanged(l,m=l.memo){
 if(!m)return false;
 const now=memoSite(l);
 return Object.keys(now).some(k=>k!=='contact'&&now[k]!==m.site[k])
}
function memoDateOK(s){
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))return false;
 const t=new Date(s+'T00:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===s
}
function memoCheck(m){
 if(!m.num||!memoDateOK(m.created))return 'Введите номер и дату документа.';
 if((m.start&&!memoDateOK(m.start))||(m.until&&!memoDateOK(m.until))||(m.start&&m.until&&m.start>m.until))return 'Проверьте даты начала и окончания действия.';
 if(m.state!=='signed')return m.approval!=='none'?'Сначала укажите статус «Подписан».':'';
 if(!memoDateOK(m.signed)||m.signed>day()||m.signed<m.created)return 'Укажите фактическую дату подписания между датой документа и сегодняшним днём.';
 if(!m.ref)return 'Укажите ссылку, номер дела или место хранения подписанного экземпляра.';
 if(m.approval==='yes'){
  if(!m.reviewer)return 'Укажите, кто проверил разрешение на сбор.';
  if(!m.our||!m.partner||!m.ourRep||!m.partnerRep||!m.scope)return 'Заполните стороны, представителей и согласованный объём сбора.';
  if(!m.site.address&&!m.site.gps)return 'Уточните адрес или GPS в карточке локации и создайте новую версию документа.';
 }
 return ''
}
function permitState(l){
 let m=l.memo;if(!m||m.state!=='signed')return 'none';
 if(m.approval==='revoked')return 'revoked';
 if(m.approval!=='yes')return 'none';
 if(m.until&&m.until<day())return 'expired';
 if(memoCheck(m)||!m.checked||m.checked>day()||memoChanged(l,m))return 'review';
 return m.start&&m.start>day()?'future':'yes'
}
function validMemo(l){
 if(l.memo==null)return true;
 const m=l.memo, keys='state num created start until our ourRep partner partnerRep scope terms signed ref approval reviewer checked'.split(' ');
 function ok(d){
  return d&&d.site&&d.site.id===l.id&&keys.every(k=>typeof d[k]==='string'&&d[k]===d[k].trim()&&d[k].length<=5000)
   &&'id name org city country address point gps cats task contact'.split(' ').every(k=>typeof d.site[k]==='string')
   &&allCodes.includes(d.site.country)&&Object.hasOwn(memoNames,d.state)&&d.state!=='none'&&['none','yes','revoked'].includes(d.approval)
   &&(d.state==='signed'||(d.signed===''&&d.ref===''))
   &&(d.approval==='yes'?memoDateOK(d.checked)&&d.checked>=d.signed:d.checked===''&&d.reviewer==='')&&!memoCheck(d)
 }
 return ok(m)&&Array.isArray(m.archive)&&m.archive.every(ok)
}
function memoBlock(l){
 const m=l.memo,p=permitState(l),s=memoState(l);
 return '<div class="block memoBlock">'+lineTitle('Юридическое соглашение',m?ib('memoOpen',l.id,'pencil','Изменить меморандум'):'')+
 snip('Меморандум',btn('memoOpen',l.id,memoNames[s]+ico('chevron-down',13),'propbtn'))+
 snip('Право на сбор',dotStatus(p==='yes'?'green':['revoked','expired'].includes(p)?'red':['review','future'].includes(p)?'yellow':'none')+permitNames[p])+
 (m?.signed?'<p class="muted">№ '+esc(m.num)+' · '+esc(dt(m.signed))+(m.until?' · до '+esc(dt(m.until)):'')+'</p>':'')+
 (s==='signed'&&p==='none'?'<p class="memoWarn">Меморандум подписан. Проверьте право на сбор по оригиналу.</p>':'')+
 (m&&memoChanged(l)?'<p class="memoWarn">Данные площадки изменились. Сверьте документ с карточкой.</p>':'')+
 '<div class="actions">'+(m?btn('memoPreview',l.id,ico('file-text',14)+'Документ','btn')+btn('memoOpen',l.id,'Подписание','txt link'):btn('memoCreate',l.id,ico('file-plus',14)+'Сформировать меморандум','btn'))+'</div></div>'
}
function memoDraft(l,old){
 return {num:'M-'+l.id.toUpperCase()+'-'+String((old?.archive?.length||0)+(old?2:1)).padStart(2,'0'),created:day(),state:'draft',site:memoSite(l),
   our:old?.our||'',ourRep:old?.ourRep||'',partner:(l.org||'').trim(),partnerRep:'',start:'',until:'',scope:(l.task||'').trim(),terms:'',signed:'',ref:'',approval:'none',reviewer:'',checked:'',archive:old?[...old.archive,{...old,archive:undefined}]:[]}
}
function memoPlace(s){return [countryName(s.country),s.city,s.address,s.gps].filter(Boolean).join(', ')}
function memoEditor(l,m=l.memo||memoDraft(l),renew=false){
 const locked=m.state==='signed',change=memoChanged(l,m);
 const txt=(name,label,hint='',wide=false)=>field(label,inp(name,m[name],hint,'maxlength="300"'+(locked?' readonly':'')),wide?'span2':'');
 const dateEl=(name,label,lock=locked)=>field(label,inp(name,m[name],'','type="date"'+(lock?' readonly':'')));
 const area=(name,label,hint)=>field(label,'<textarea rows="2" name="'+name+'" maxlength="3000" placeholder="'+esc(hint)+'" '+(locked?'readonly':'')+'>'+esc(m[name])+'</textarea>','span2');
 const states=Object.entries(memoNames).filter(([k])=>k!=='none'&&(!locked||k==='signed'));
 const head='<div class="memoSite"><b>'+esc(m.site.name)+'</b><span>'+esc(memoPlace(m.site))+'</span></div>';
 const msg=change?'Карточка изменилась. Для актуальных данных создайте новую версию.':renew?'После сохранения прежняя версия останется в архиве. Право сбора потребуется проверить заново.':'';
 const body='<div class="memoForm">'+head+(msg?'<p class="memoWarn">'+msg+'</p>':'')+
 '<div class="formgrid">'+field('Статус подписания',sel('state',states,m.state))+txt('num','Номер документа')+'</div>'+
 '<div id="memoProof" class="formgrid" '+(locked?'':'hidden')+'>'+dateEl('signed','Дата подписания',false)+
 field('Право на сбор данных',sel('approval',[['none','Не подтверждено'],['yes','Подтверждено'],['revoked','Отозвано']],m.approval))+
 field('Подписанный экземпляр',inp('ref',m.ref,'Ссылка или место хранения оригинала','maxlength="1500"'),'span2')+
 '<p class="muted span2">Отметьте подписание по оригиналу. Отдельно проверьте право на сбор для этой площадки и процессов. Изменить условия после подписания можно в новой версии.</p></div>'+
 '<div class="formblock">'+lineTitle('Стороны и условия',locked?'Подписанная версия':'')+
 '<div class="formgrid">'+txt('our','Инициатор','Юридическое наименование')+txt('partner','Партнёр','Юридическое наименование')+txt('ourRep','Представитель инициатора','ФИО, должность и основание')+txt('partnerRep','Представитель партнёра','ФИО, должность и основание')+
 dateEl('created','Дата документа')+'<div></div>'+dateEl('start','Действует с')+dateEl('until','Действует по')+
 area('scope','Что и где можно снимать','Процессы, зоны и ограничения')+area('terms','Дополнительные условия','Срок хранения, оплата, ограничения на передачу')+'</div></div>'+
 '<div id="memoConfirm" class="formblock" '+(m.state==='signed'&&m.approval==='yes'?'':'hidden')+'>'+field('Кто проверил разрешение',inp('reviewer',m.reviewer,'Имя и фамилия','maxlength="200"'))+
 '<label class="checkline"><input type="checkbox" name="verified" '+(m.approval==='yes'&&!change?'checked':'')+'>По оригиналу проверены полномочия сторон и разрешение на сбор по этому адресу, категориям и процессам.</label></div>'+
 (l.memo&&!renew?'<div class="memoVersion">'+btn('memoRenew',l.id,ico('plus',13)+'Новая версия из карточки','txt link')+'</div>':'')+
 (m.archive.length&&!renew?'<details><summary>Архив · '+m.archive.length+'</summary>'+m.archive.map((v,i)=>btn('memoArchive',String(i),'№ '+esc(v.num)+' · '+esc(dt(v.created))+' · '+memoNames[v.state],'txt link')).reverse().join('')+'</details>':'')+'</div>';
 modal('memo','Меморандум о партнёрстве',body,'Сохранить',true);
 edit={id:l.id,m,renew};
 $('.dfoot',menu).insertAdjacentHTML('afterbegin',btn('memoGenerate',l.id,ico('file-text',14)+'Сформировать','btn','Сохранить и открыть документ'));
}
function memoInput(x){
 if(fly!=='memo')return;
 const form=$('#modal').elements;
 $('#memoProof').hidden=form.state.value!=='signed';
 $('#memoConfirm').hidden=form.state.value!=='signed'||form.approval.value!=='yes';
 if(['approval','ref','signed','state','reviewer','scope','partner','our','num','terms','partnerRep','ourRep','start','until','created'].includes(x.name))form.verified.checked=false;
}
function memoSubmit(data,preview=false){
 const l=findLoc(edit.id),old=edit.m,m={...old};
 for(let k of ['state','signed','approval','ref','reviewer',...(old.state==='signed'?[]:['num','our','ourRep','partner','partnerRep','scope','terms','created','start','until'])])m[k]=(data[k]||'').trim();
 if(m.state!=='signed')Object.assign(m,{signed:'',ref:'',approval:'none'});
 if(m.approval!=='yes'){m.checked='';m.reviewer=''}
 else {
  if(memoChanged(l,m))return error('Изменилась площадка или программа сбора. Создайте новую версию по данным карточки.');
  if(!data.verified){$('#memoConfirm')?.scrollIntoView({block:'nearest'});return error('Подтвердите проверку права на сбор по оригиналу.')}
  m.checked=old.checked&&['approval','reviewer','signed','ref'].every(k=>old[k]===m[k])?old.checked:day();
 }
 let msg=memoCheck(m);if(msg)return error(msg);
 if(!validMemo({...l,memo:m}))return error('Проверьте поля меморандума.');
 memoSave(l,m,preview);
}
function memoSave(l,m,preview){
 const changed=JSON.stringify(m)!==JSON.stringify(l.memo);l.memo=m;
 if(changed)log('loc',l.id,l.name,'Меморандум № '+m.num,memoNames[m.state]+' · Право на сбор — '+permitNames[permitState(l)]+(m.reviewer?' · '+m.reviewer:''));
 commit('Меморандум сохранён');
 if(preview)memoView(l,m)
}
function memoText(m){
 const s=m.site,val=v=>esc(v||'____________________');
 return '<article class="memoPaper"><header><b>EGOX</b><span>№ '+esc(m.num)+' &nbsp; · &nbsp; '+esc(dt(m.created))+'</span></header>'+
 '<h1>Меморандум о партнёрстве</h1>'+
 '<p><strong>Инициатор</strong> — '+val(m.our)+', в лице '+val(m.ourRep)+'.<br><strong>Партнёр</strong> — '+val(m.partner)+', в лице '+val(m.partnerRep)+'.</p>'+
 '<h2>1. Площадка и предмет сотрудничества</h2><p>Партнёр предоставляет Инициатору доступ к площадке «'+esc(s.name)+'» для видеозаписи рабочих процессов от первого лица в целях подготовки данных для обучения и оценки моделей искусственного интеллекта.</p>'+
 '<p><strong>Место сбора</strong> — '+esc(memoPlace(s))+(!s.address&&!s.gps?', ____________________':'')+'.'+(s.contact?'<br><strong>Ответственный на площадке</strong> — '+esc(s.contact):'')+'</p>'+
 '<h2>2. Границы разрешения</h2><p><strong>Категории</strong> — '+val(s.cats)+'<br><strong>Процессы и зоны</strong> — '+val(m.scope)+'</p>'+
 '<p>Партнёр подтверждает полномочия предоставить доступ. Время работы и состав участников стороны согласуют до начала записи. Любая сторона может приостановить съёмку при нарушении согласованных условий.</p>'+
 '<h2>3. Обработка и защита данных</h2><p>До начала записи стороны согласуют порядок уведомления участников, необходимые согласия и меры защиты данных. Инициатор исключает запись посторонних лиц, конфиденциальных документов и экранов, ограничивает доступ к материалам и использует их только в согласованных целях. Передача третьим лицам требует отдельного письменного согласования.</p>'+
 '<h2>4. Срок и дополнительные условия</h2><p>Разрешение действует с '+(m.start?esc(dt(m.start)):'даты подписания обеими сторонами')+(m.until?' по '+esc(dt(m.until))+' включительно':' до письменного отзыва')+'. При получении отзыва Инициатор прекращает сбор.</p>'+
 '<p>'+val(m.terms)+'</p><div class="memoSigns">'+['Инициатор','Партнёр'].map(t=>'<div><strong>'+t+'</strong><p>Подпись __________________</p><p>Дата _____________________</p></div>').join('')+'</div></article>'
}
function memoView(l,m,archived=false){
 if(!document.getElementById("memoDocCSS"))installMemoStyle();
 const back=btn('memoOpen',l.id,ico('chevron-left',14)+(archived?'К документу':'Условия и статус'),'txt link');
 const head=archived?'Архив · '+memoNames[m.state]:memoNames[m.state];
 const notice=m.state==='signed'?'Показан текст без подписей. Сверяйте с оригиналом.':'Перед подписанием проверьте реквизиты, условия и полномочия сторон.';
 const safeLink=m.ref&&/^https:\/\/[^/\s]+/i.test(m.ref);
 const proof=m.ref?'<p class="memoOriginal">Оригинал · '+(safeLink?'<a target="_blank" rel="noopener noreferrer" href="'+esc(m.ref)+'">'+esc(m.ref)+'</a>':esc(m.ref))+'</p>':'';
 modal('memoView','Меморандум · '+head,'<div class="memoNotice">'+notice+proof+'</div>'+memoText(m),'',true);
 edit={id:l.id,m};const form=$('#modal');
 form.closest('.dialog').classList.add('memoDialog');
 form.insertAdjacentHTML('beforeend','<div class="dfoot">'+back+'<div class="spacer"></div>'+btn('memoDownload',l.id,ico('download',14)+'HTML','btn','Скачать документ в HTML')+btn('memoPrint',l.id,'Печать / PDF','btn violet')+'</div>');
}
function memoAction(a,k,el,approved=false){
 if(a==='memoPrint'&&fly==='memoView')return window.print();
 if(a==='memoDownload'&&fly==='memoView'){
   const m=edit.m;
   return download('Memorandum-'+m.num.replace(/[^a-zа-я0-9_-]+/gi,'-')+'.html','text/html;charset=utf-8','<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Меморандум № '+esc(m.num)+'</title><style>body{margin:0;background:#eef0f4}'+memoDocCSS+'</style><body>'+memoText(m)+'</body></html>')
 }
 if(a==='memoGenerate'&&fly==='memo'){
   const form=$('#modal');if(form.reportValidity())memoSubmit(Object.fromEntries(new FormData(form)),true);return
 }
 if((a==='memoArchive'||a==='memoRenew')&&fly==='memo'&&inForm&&!approved)
   return askInline(a==='memoArchive'?'При переходе в архив изменения меморандума будут потеряны.':'При создании новой версии текущие правки будут потеряны.','Не сохранять',()=>memoAction(a,k,el,true));
 const l=findLoc(a==='memoArchive'?edit?.id:k);if(!l)return;
 if(a==='memoOpen')return memoEditor(l);
 if(a==='memoRenew')return memoEditor(l,memoDraft(l,l.memo),true);
 if(a==='memoArchive'&&l.memo?.archive?.[+k])return memoView(l,l.memo.archive[+k],true);
 if(a==='memoCreate'||a==='memoPreview')return l.memo?memoView(l,l.memo):memoSave(l,memoDraft(l),true);
}
const memoDocCSS=`
.memoPaper{box-sizing:border-box;max-width:210mm;margin:0 auto;font:14px/1.43 Arial,sans-serif;letter-spacing:normal;overflow-wrap:anywhere;color:#1b2027;background:#fff;padding:8%}
.memoPaper header{display:flex;justify-content:space-between;gap:12px;align-items:center;color:#546174;border-bottom:1.5px solid #2d3946;padding:0 0 11px;font-size:.9em}
.memoPaper header b{font-weight:700;letter-spacing:.08em;color:#191c26}
.memoPaper h1{font-size:1.62em;line-height:1.15;font-weight:650;letter-spacing:-.035em;margin:1em 0 .75em}
.memoPaper h2{font-size:1.05em;font-weight:650;margin:1em 0 .32em;break-after:avoid}
.memoPaper p{white-space:pre-wrap;margin:.45em 0 0;orphans:2;widows:2}
.memoSigns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6%;margin-top:2em;break-inside:avoid}
.memoSigns div{border-top:1px solid #b8bec6;padding-top:.8em}
.memoSigns p{margin-top:1.2em}
@media(max-width:500px){.memoPaper{font-size:12px;padding:6%}.memoSigns{grid-template-columns:1fr}}
@media print{@page{size:A4;margin:16mm 18mm}body{background:#fff}.memoPaper{font-size:10.2pt;line-height:1.37;color:#111;max-width:none;padding:0}.memoSigns{grid-template-columns:1fr 1fr}}
`;
function installMemoStyle(){
 const style=document.createElement('style');style.id='memoDocCSS';style.textContent=memoDocCSS;document.head.appendChild(style)
}

