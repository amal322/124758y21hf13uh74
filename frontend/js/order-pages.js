/* The order and client are always the source for structured facts.
   Only editable notes are stored in briefDoc. Never inject pasted HTML. */
const pageSections9 = [
 ['overview','Общие требования','Что хочет получить клиент и как будут использоваться записи?'],
 ['constraints','Ограничения','Исключения, условия съёмки, требования к людям и площадкам'],
 ['delivery','Передача данных','Формат, сроки по этапам и способ передачи'],
 ['acceptance','Критерии приёмки','Как заказчик проверяет качество и что считает браком?']
];
const pageLimit9 = 20000;
let pageDraft9=null;
function validBriefDoc9(o){
 if(!o||o.briefText!==undefined&&(typeof o.briefText!=='string'||o.briefText.length>100000))return false;
 for(const [k,limit] of [['briefFile',512],['briefChannel',160],['briefInput',100000]]){
  if(o[k]!==undefined&&(typeof o[k]!=='string'||o[k].length>limit))return false
 }
 const d=o.briefDoc;
 return d===undefined||!!d&&typeof d==='object'&&!Array.isArray(d)&&Object.entries(d).every(([k,v])=>
  pageSections9.some(([key])=>key===k)&&typeof v==='string'&&v.length<=pageLimit9)
}
function pageValues9(o){
 const source=(o.briefInput??o.briefText??'').trim(),note=(o.note||'').trim();
 const simple=(source.length<=1800||o.sourceSlack&&source.length<=pageLimit9)&&!/^[[{]/.test(source)&&!source.includes('\t');
 const slack=(o.briefText||'').trim();
 const overview=o.sourceSlack&&slack?(slack.length>pageLimit9?slack.slice(0,1799)+'…':slack):note||(simple?source:'');
 return Object.fromEntries(pageSections9.map(([k])=>[k,
  (o.briefDoc?.[k]??(k==='overview'?overview:'')).replace(/\r\n?/g,'\n')
 ]))
}
function pageClient9(o){
 return (db.customers||[]).find(c=>c.id===o.clientId)
}
function pageLimits9(o){
 return [
  o.country||o.city?ordRegion(o):'',
  o.maxRate!=null?'Ставка до '+ordUSD(o.maxRate)+'/ч':'',
  o.siteLimit?'До '+hr7(o.siteLimit)+' на локацию':'',
  o.hoursPerDevice?'До '+hr7(o.hoursPerDevice)+' на устройство':'',
  o.locationIds?.length?'Только выбранные локации — '+o.locationIds.map(k=>findLoc(k)?.name||'—').join(', '):''
 ].filter(Boolean)
}
function pageProps9(o){
 const c=pageClient9(o),row=(icoName,key,body)=>'<dt>'+ico(icoName,15)+esc(key)+'</dt><dd>'+body+'</dd>';
 const customer=c?btn('custOpen',c.id,'<span translate="no">'+esc(c.name)+'</span>'+ico('arrow-up-right',13),'docLink9','Открыть карточку клиента '+c.name):esc(o.client||'Не указан');
 const contact=c?[c.contact,c.role,c.email,c.phone].filter(Boolean).map(esc):[];
 return '<dl class="docProps9">'+
 row('building-2','Клиент',customer)+
 (c?row('contact-round','Контакт',contact.length?contact.join('<i>·</i>'):btn('custOpen',c.id,'Указать в карточке клиента'+ico('arrow-up-right',13),'docLink9 missing9')):'')+
 row('user-round','Владелец',esc(o.owner||'Не назначен'))+
 row('calendar-days','Срок сдачи',o.due?esc(dt(o.due)):'Не указан')+
 row('circle-dashed','Статус',esc(orderStages7[o.stage||'draft']))+'</dl>'
}
function pageTargets9(o){
 const body=o.requirements.map(r=>{
  const title=TAX[r.l2]?.[1]||r.l1||r.topic;
  const hint=[r.l2!=null?r.l1:'',r.topic&&r.topic!==title?r.topic:'',r.siteId?findLoc(r.siteId)?.name:''].filter(Boolean).join(' · ');
  return '<div role="listitem"><div>'+esc(title)+(hint?'<small>'+esc(hint)+'</small>':'')+'</div><span>'+hr7(r.hours)+'</span></div>'
 }).join('');
 return '<section class="docBlock9"><h3>Объём сбора<span>'+ordHours(o)+'</span></h3><div class="docTargets9" role="list">'+body+'</div></section>'
}
function pageInline9(line){
 return esc(line).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
}
function pageBlocks9(value,key){
 return value.split('\n').map((line,i)=>{
  const check=line.match(/^\s*(?:[-*]\s+)?\[([ xX])\]\s+(.+)$/);
  if(check){
   const done=check[1]!==' ';
   return btn('pageCheck',key+':'+i,ico(done?'square-check-big':'square',15)+'<span>'+pageInline9(check[2])+'</span>',
    'docCheck9'+(done?' complete9':''),'','role="checkbox" aria-checked="'+done+'"')
  }
  if(/^#{1,3}\s+/.test(line))return '<h4>'+pageInline9(line.replace(/^#{1,3}\s+/,''))+'</h4>';
  if(/^[-*]\s+/.test(line))return '<div class="docBullet9">'+pageInline9(line.slice(2))+'</div>';
  return '<p>'+(line?pageInline9(line):'<br>')+'</p>'
 }).join('')
}
function pageSection9(o,values,editing,[key,title,placeholder]){
 const value=values[key],limits=key==='constraints'?pageLimits9(o):[];
 const facts=limits.length?'<p class="docFacts9">'+limits.map(esc).join(' · ')+'</p>':'';
 const shortcut=editing?'':ib('pageEdit',key,'pencil','Изменить раздел «'+title+'»','docSectionEdit9',14);
 const field=editing?
  '<textarea id="docField9-'+key+'" data-field="'+key+'" aria-label="'+esc(title)+'" maxlength="'+pageLimit9+'" class="docInput9" rows="2" placeholder="'+esc(placeholder)+'">\n'+esc(value)+'</textarea>':
  value.trim()?'<div class="docCopy9">'+pageBlocks9(value,key)+'</div>':
  btn('pageEdit',key,esc(placeholder),'docBlank9','Заполнить раздел «'+title+'»');
 return '<section class="docBlock9"><h3>'+esc(title)+shortcut+'</h3>'+facts+field+'</section>'
}
function pageSource9(o,values,editing){
 const source=(o.briefText||'').trim(),note=(o.note||'').trim(),already=values.overview.trim();
 const showSource=!!source;
 const context=briefContext12(o);
 return (note&&note!==already&&note!==source?'<details class="docSource9"><summary>Комментарий к заказу</summary><p>'+esc(note)+'</p></details>':'')+
  (showSource?'<details class="docSource9" '+(!editing&&!already?'open':'')+'><summary>Исходный запрос'+(o.sourceSlack?' из Slack':'')+'</summary>'+context+'<p>'+esc(source)+'</p></details>':'')+
  (o.briefInput?.trim()&&o.briefInput.trim()!==already&&o.briefInput.trim()!==source?
   '<details class="docSource9"><summary>Текст для разбора'+(o.sourceSlack&&o.briefFile?' · '+esc(o.briefFile):'')+'</summary><p>'+esc(o.briefInput)+'</p></details>':'')
}
function pageFormatBar9(){
 return '<div class="docFormat9" role="group" aria-label="Форматирование брифа">'+
  btn('pageStyle','heading','<strong>H</strong>','ib','Подзаголовок')+
  btn('pageStyle','bold','<strong>B</strong>','ib','Выделить жирным')+
  ib('pageStyle','list','list','Маркированный список')+
  ib('pageStyle','check','list-checks','Чек-лист')+
  '<span id="docHint9" role="status"></span></div>'
}
function briefPage9(o){
 const editing=pageDraft9?.id===o.id,values=editing?pageDraft9.values:pageValues9(o);
 const actions=editing?
  btn('pageCancel','','Отмена','txt')+btn('pageSave','',ico('check',14)+'Сохранить','btn violet'):
  assistBriefButton10()+ib('pageDownload','','download','Скачать бриф в Markdown')+btn('pageEdit','overview',ico('pencil',14)+'Изменить','btn','Изменить бриф');
 const block=i=>pageSection9(o,values,editing,pageSections9[i]);
 return orderFrame10(o,'brief',actions)+'<div id="briefNotice10" role="status"></div>'+
  (editing?pageFormatBar9():'')+
  '<section class="bodyScroll docScroll9"><article class="docSheet9">'+
  '<h2>'+ico('file-text',25)+esc(o.name)+'</h2>'+
  pageProps9(o)+block(0)+pageSource9(o,values,editing)+pageTargets9(o)+block(1)+block(2)+block(3)+
  '</article></section>'
}
function pageMarkdown9(o){
 const c=pageClient9(o),values=pageValues9(o);
 const lines=['# '+o.name,'','Клиент — '+(c?.name||o.client||'Не указан')];
 if(c){const contact=[c.contact,c.role,c.email,c.phone,c.website].filter(Boolean);if(contact.length)lines.push('Контакт — '+contact.join(' · '))}
 lines.push('Владелец — '+(o.owner||'Не назначен'),'Срок сдачи — '+(dt(o.due)||'Не указан'),'Статус — '+orderStages7[o.stage||'draft']);
 for(const [k,title] of pageSections9){
  if(k==='constraints')lines.push('','## Объём сбора · '+ordHours(o),'',...o.requirements.map(r=>'- '+reqName7(r)+' — '+hr7(r.hours)));
  const text=(k==='constraints'?[...pageLimits9(o),values[k]]:[values[k]]).filter(Boolean).join('\n');
  if(text)lines.push('','## '+title,'',text)
 }
 const note=(o.note||'').trim();
 if(note&&note!==values.overview.trim())lines.push('','## Комментарий к заказу','',note);
 return lines.join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'\n'
}
function pageSize9(x){
 if(!x)return;
 x.style.height='auto';x.style.height=(x.scrollHeight+2)+'px'
}
function pageInput9(x){
 if(!pageDraft9||!x?.classList?.contains('docInput9'))return;
 const k=x.dataset.field;
 if(!Object.hasOwn(pageDraft9.values,k))return;
 pageDraft9.key=k;pageDraft9.values[k]=x.value;pageSize9(x);clearCheck5();
 const hint=$('#docHint9');
 if(hint)hint.textContent=x.value.length>=pageLimit9?'Лимит раздела — '+number(pageLimit9)+' символов':pageDirty9()?'Есть изменения':''
}
function pageDirty9(){
 const d=pageDraft9;
 return !!d&&pageSections9.some(([k])=>d.values[k]!==d.before[k])
}
function pageGuard9(a,k,el){
 if(!pageDraft9||a.startsWith('page')||a==='toggleNav'||a==='collapse')return false;
 if(!pageDirty9()){pageDraft9=null;render();return false}
 askInline('Выйти без сохранения изменений в брифе?','Не сохранять',()=>{
  pageDraft9=null;render();act(a,k,el)
 });
 return true
}
function pageStyle9(x,kind){
 const raw=x.value,start=x.selectionStart,end=x.selectionEnd;
 let l=start,r=end,next;
 if(kind==='bold'){
  if(l>=2&&raw.slice(l-2,l)==='**'&&raw.slice(r,r+2)==='**'){
   l-=2;r+=2;next=raw.slice(start,end)
  }else{
   const selected=raw.slice(l,r)||'Текст';
   next=selected.split('\n').map(s=>s?'**'+s+'**':'').join('\n')
  }
 }else{
  const mark={heading:'### ',list:'- ',check:'- [ ] '}[kind];
  if(!mark)return;
  l=start===0?0:raw.lastIndexOf('\n',start-1)+1;
  r=raw.indexOf('\n',end>start?end-1:end);if(r<0)r=raw.length;
  const lines=raw.slice(l,r).split('\n'),has=s=>kind==='check'?/^[-*]\s+\[[ xX]\]\s+/.test(s):
     kind==='list'?/^[-*]\s+(?!\[[ xX]\]\s+)/.test(s):s.startsWith(mark);
  const unset=lines.every(has);
  next=lines.map(s=>!unset&&has(s)?s:(unset?'':mark)+s.replace(/^(?:#{1,3}\s+|[-*]\s+(?:\[[ xX]\]\s+)?)/,'')).join('\n')
 }
 if(raw.length-(r-l)+next.length>pageLimit9)return toast('Слишком длинный раздел');
 x.setRangeText(next,l,r,'end');
 if(kind==='bold'&&next.startsWith('**'))x.setSelectionRange(l+2,l+next.length-2);
 x.focus({preventScroll:true});pageInput9(x)
}
function pageStore9(o,values){
 if(!validBriefDoc9({...o,briefDoc:values})){toast('Проверьте длину полей брифа');return}
 const old=pageValues9(o),changes=Object.entries(values).filter(([k,v])=>old[k]!==v),changed=changes.length>0;
 if(changed){
  o.briefDoc={...o.briefDoc,...Object.fromEntries(changes)};
  orderCommit7(o,'Бриф обновлён')
 }
 pageDraft9=null;render();
 if(changed)toast(storable?'Бриф сохранён':'Изменения только в этой вкладке. Скачайте копию данных.')
}
function pageAct9(a,k,el){
 if(view!=='orders'||f.ordersPage!=='brief')return;
 const o=orderById7(f.orderId);if(!o)return;
 if(a==='pageEdit'&&!pageDraft9){
  const before=pageValues9(o);
  const key=Object.hasOwn(before,k)?k:'overview';
  pageDraft9={id:o.id,key,before,values:{...before}};
  render();$$('.docInput9').forEach(pageSize9);
  const x=$('#docField9-'+key);x?.focus({preventScroll:true});x?.scrollIntoView({block:'nearest'});return
 }
 if(a==='pageCheck'&&!pageDraft9){
  const [key,n]=k.split(':'),values=pageValues9(o);
  if(!Object.hasOwn(values,key))return;
  const rows=values[key].split('\n');
  if(!rows[n]||!/^\s*(?:[-*]\s+)?\[([ xX])\]\s+(.+)$/.test(rows[n]))return;
  rows[n]=rows[n].replace(/\[([ xX])\]/,(_,state)=>state===' '?'[x]':'[ ]');
  values[key]=rows.join('\n');pageStore9(o,values);
  $$('.docCheck9').find(x=>x.dataset.key===k)?.focus({preventScroll:true});return
 }
 if(a==='pageDownload')return download('Brief-'+o.id+'.md','text/markdown;charset=utf-8',pageMarkdown9(o));
 if(pageDraft9?.id!==o.id)return;
 if(a==='pageStyle')return pageStyle9($('#docField9-'+pageDraft9.key),k);
 if(a==='pageSave')return pageStore9(o,pageDraft9.values);
 if(a==='pageCancel'){
  const cancel=()=>{pageDraft9=null;render()};
  return pageDirty9()?askInline('Отменить изменения в брифе?','Не сохранять',cancel):cancel()
 }
}
document.addEventListener('focusin',e=>{
 if(pageDraft9&&e.target.classList?.contains('docInput9'))pageDraft9.key=e.target.dataset.field
});
document.addEventListener('keydown',e=>{
 if(!pageDraft9||view!=='orders'||f.ordersPage!=='brief'||fly||!(e.metaKey||e.ctrlKey)||e.altKey)return;
 const key=e.key.toLowerCase();
 if(key==='s'){e.preventDefault();act('pageSave')}
 else if(key==='b'&&e.target.classList?.contains('docInput9')){e.preventDefault();act('pageStyle','bold')}
});

