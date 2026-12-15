/* Native top-layer confirmations preserve the active pane, its unsaved fields
   and its scroll position. Reversible choices stay in the inline action bar. */
const warningTitles12={
 fact15:'Подтвердить изменение?',publish15:'Опубликовать смену?',stop15:'Остановить отправку?',
 discard:'Несохранённые изменения',
 delete:'Удаление без возможности отмены',
 replace:'Замена данных',
 restore:'Восстановление из копии',
 launch:'Запустить план?',
 disconnect:'Удаление кэша Slack'
};
function warningKind12(label){
 if(label==='Не сохранять')return 'discard';
 if(/^Удалить(?: |$)/.test(label))return 'delete';
 if(label==='Заменить')return 'replace';
 return ''
}
function warningDialog12(text,label,accept,kind,extra){
 if($('#confirm12'))return;
 const before=document.activeElement,dialog=document.createElement('dialog');
 dialog.id='confirm12';
 dialog.setAttribute('role','alertdialog');
 dialog.setAttribute('aria-modal','true');
 dialog.setAttribute('aria-labelledby','warningTitle12');
 dialog.setAttribute('aria-describedby','warningDetail12');
 const option=extra&&typeof extra.action==='function'&&extra.label;
 dialog.innerHTML='<section><h2 id="warningTitle12">'+ico('circle-alert',19)+esc(warningTitles12[kind]||'Подтвердите действие')+'</h2>'+
  '<p id="warningDetail12">'+esc(text)+'</p></section>'+
  '<div class="warningActions12"><button type="button" class="btn cancel12" autofocus>Отмена</button>'+
  '<button type="button" class="btn danger12">'+esc(label)+'</button>'+
  (option?'<button type="button" class="btn violet preserve12">'+esc(option)+'</button>':'')+'</div>';
 const buttons=$$('button',dialog);
 let settled=false;
 function finish(action){
  if(settled)return;
  settled=true;
  if(dialog.open)dialog.close();
  dialog.remove();
  if(before?.isConnected&&before!==document.body&&before!==document.activeElement)before.focus({preventScroll:true});
  if(action)action()
 }
 dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
 dialog.addEventListener('close',()=>finish());
 dialog.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();finish();return}
  if(e.key==='Tab'){
   e.preventDefault();
   const n=buttons.length,i=buttons.indexOf(document.activeElement);
   buttons[i<0?0:(i+(e.shiftKey?-1:1)+n)%n].focus({preventScroll:true})
  }
 });
 dialog.addEventListener('click',e=>{
  e.stopPropagation();
  const button=e.target.closest('button');
  if(button===buttons[0])finish();
  else if(button===buttons[1])finish(accept);
  else if(option&&button===buttons[2])finish(extra.action)
 });
 document.body.append(dialog);
 dialog.showModal();
 buttons[0].focus({preventScroll:true})
}
function dismissRate12(){
 const form=$('form.rate5');
 if(!form)return false;
 if(rateGuard5(()=>form.trigger?.focus({preventScroll:true})))return true;
 return closeInlineRate()
}

