/* One in-flow tool region, shared by the toolbar, rows and the inspector. */
let inlineAnchor5=null, previousScroll5=0;
function agreement5(l){
 const state=memoState(l),p=permitState(l);
 return state==='signed'?({yes:'Действует',none:'На проверке',review:'На проверке',future:'Не вступило в силу',revoked:'Отозвано',expired:'Истекло'})[p]:
 ({none:'Не заключено',draft:'Черновик',sent:'На подписании',declined:'Отказ'})[state];
}
function clearCheck5(){
 const pending=$('.check5');
 if(!pending)return false;
 pending.remove();return true
}
function askInline(text,yesLabel,callback,kind=warningKind12(yesLabel),extra){
 if(kind){
  clearCheck5();
  return warningDialog12(text,yesLabel,callback,kind,extra)
 }
 if(fly==="order"&&edit?.mobile)builderMobile8(false);
 clearCheck5();
 const block=document.createElement('div');
 block.className='check5';block.setAttribute('role','group');
 block.innerHTML='<span>'+esc(text)+'</span><div><button type="button" class="txt">Отмена</button><button type="button" class="btn violet">'+esc(yesLabel)+'</button></div>';
 const form=$('#modal',menu),price=$('form.rate5');
 if(price){price.append(block)}
 else if(form)form.insertBefore(block,$('.dfoot',form));
 else if(fly==='popover')menu.append(block);
 else $('.head').after(block);
 const [no,yes]=$$('button',block);
 no.onclick=e=>{e.stopPropagation();block.remove()};
 yes.onclick=e=>{e.stopPropagation();block.remove();callback()};
 no.focus({preventScroll:true});block.scrollIntoView({block:'nearest'})
}
function rateGuard5(accept){
 const form=$('form.rate5');
 if(!form||!form.dirty5)return false;
 askInline(form.classList.contains('roomEdit13')?'Отменить изменения размера помещения и состава выезда?':form.classList.contains('modeEdit11')?'Отменить изменения режима сбора?':'Отменить изменения ставки?','Не сохранять',()=>{closeInlineRate(false);accept()});return true
}
function leave5(next){
 if(fly==='order')return leaveEditor12(next);
 next=next||(()=>{});
 const done=()=>{closeFloat();next()};
 if(!inForm)return done();
 askInline('Отменить несохранённые изменения?','Не сохранять',done)
}
function closeFloat(){
 if(fly==='order')endEdit7();
 ctxCancel();if(picker){picker.destroy();picker=null}
 if(menu.isConnected){
  inlineAnchor5?.removeAttribute?.('aria-expanded');
  $('.window')?.classList.remove('editing5');
  if(menu.parentElement!==document.body)document.body.append(menu);
  menu.className='';
  clearCheck5()
 }
 inlineAnchor5=null;menu.innerHTML='';fly='';inForm=false;edit=null
}
function pop(el,content,css=''){
 const anchor=el?.isConnected&&!menu.contains(el)?el:inlineAnchor5;
 closeFloat();closeInlineRate(false);fly='popover';
 inlineAnchor5=anchor;
 anchor?.setAttribute?.('aria-expanded','true');
 menu.className='strip5';
 const extra=css==='fltPopup'||css==='apPop'?'':ib('dismiss','','x','Закрыть','stripClose5',14);
 menu.innerHTML='<div class="pop '+css+'">'+content+extra+'</div>';
 const row=anchor?.closest?.('.locrow,.prop'),bulk=anchor?.closest?.('.multiBar');
 if(row){row.after(menu);menu.scrollIntoView({block:'nearest'})}
 else if(bulk)bulk.before(menu);
 else if(anchor?.closest?.('.sidehead'))$('.sidehead').after(menu);
 else if(mobileNav&&$('.sidehead'))$('.sidehead').after(menu);
 else ($('.bar')||$('.head')).after(menu);
}
function modal(key,title,body,saveText='Сохранить',wide=false){
 closeFloat();closeInlineRate(false);fly=key;
 const params=key==='filter',win=$('.window');
 if(mobileNav){mobileNav=false;root.classList.remove('mobileNav')}
 menu.className=params?'advanced5':'dock5';
 menu.innerHTML='<section aria-labelledby="dock5Title" class="dialog '+(wide?'wide':'')+'"><form id="modal"><div class="dhead"><h2 id="dock5Title">'+title+'</h2><span class="spacer"></span>'+ib('dismiss','','x','Закрыть')+'</div><div class="dbody">'+body+'</div><div class="err" role="alert" hidden></div>'+(saveText?'<div class="dfoot">'+(params?btn('clear','','Сбросить','txt'):'')+'<div class="spacer"></div>'+btn('dismiss','','Отмена','txt')+'<button class="btn violet" type="submit">'+saveText+'</button></div>':'')+'</form></section>';
 if(params)$('.bar').after(menu);
 else{win.classList.add('editing5');win.append(menu)}
 const first=$('input:not([type="checkbox"]):not([type="date"]):not([type="hidden"]),textarea',menu);
 if(first&&innerWidth>650&&!params)first.focus({preventScroll:true});
}
function selectAgent5(el,keys){
 const items=keys.map(findLoc).filter(Boolean);
 if(!items.length)return;
 const list=[...db.agents.map(a=>[a.id,a.name]),['','Без агента']];
 pop(el,list.map(([id,title])=>choice('applyAgent5',JSON.stringify([keys,id]),(id?avatar(id):ico('user-round',14))+esc(title),'',items.every(l=>l.agent===id))).join(''),'agents5')
}
function applyAgent5(data,approved=false){
 const [keys,to]=JSON.parse(data);
 if(to&&!ag(to))return;
 const items=keys.map(findLoc).filter(l=>l&&l.agent!==to);
 if(!items.length)return closeFloat();
 if(!to&&items.length>1&&!approved)return askInline('Снять назначение с '+sites(items.length)+'?', 'Снять',()=>applyAgent5(data,true));
 for(const l of items){recordTransfer(l,to);l.agent=to}
 if(picked?.type==='loc'&&!filtered().includes(findLoc(picked.id)))f.agent='';
 groupRows=null;commit('Агент изменён · '+sites(items.length))
}
function setInspector5(next){
 picked=next;root.classList.toggle('detail',!!next);
 $('.inspector')?.remove();if(next)$('.window').insertAdjacentHTML('beforeend',detailPanel());
 tabSave()
}
function openPin5(key){
 const site=findLoc(key);
 if(!site)return;
 if(!mapobj||view!=='map'){track();picked={type:'loc',id:key};mapFocus=key;globePosition=null;closeFloat();render();return}
 track();closeFloat();closeInlineRate(false);checked.clear();
 if(!picked)previousScroll5=$('.mapscroll')?.scrollTop||0;
 mobileNav=false;root.classList.remove('mobileNav');
 mapFocus=key;globePosition=null;
 setInspector5({type:'loc',id:key});
 if(!mapobj.show(key)){mapFocus='';mapobj.blur?.()}
 const title=$('.inspector h2');if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
}
function openGroup5(ids){
 if(rateGuard5(()=>openGroup5(ids)))return;
 if(fly&&fly!=='popover')return leave5(()=>openGroup5(ids));
 closeFloat();closeInlineRate(false);
 if(picked){track();setInspector5(null)}
 mapFocus='';mapCity=null;groupRows=ids;maplist(filtered());
 if(ids)$('.maplist .mapbtn')?.focus({preventScroll:true})
}
function closeDetail(){
 track();closeInlineRate(false);
 if(view==='map'&&mapobj){
  mapFocus='';mapobj.blur?.();setInspector5(null);
  maplist(filtered());if($('.mapscroll'))$('.mapscroll').scrollTop=previousScroll5;
  previousScroll5=0;return
 }
 picked=null;render()
}

