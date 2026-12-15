/* v17 cloud · Доступ к системе (только владельцы). Public sign-up is off: an owner
   creates the login and password here and sends them to the person. Accounts are
   created by the Edge Function egox-ops with the admin API; the member list lives in
   egox_ops_members. A password typed here is sent once to the function and not stored
   in the browser. */
let access24={members:[],busy:false,sent:null};
async function accessOpen24(){
 try{access24.members=await cloudRpc23('egox_ops_members_list',{})}catch(e){return toast(e.message)}
 accessModal24()
}
function accessModal24(note=''){
 const me=cloudUser23?.email,site=CLOUD23.site||location.origin+location.pathname;
 const rows=access24.members.map(m=>'<div class="version23"><span><b>'+esc(m.name||m.email)+'</b><small>'+esc(m.email)+' · '+(m.role==='owner'?'владелец':'сотрудник')+'</small></span>'+
  (m.email===me?'<small>Вы</small>':btn('access24Remove',m.email,'Закрыть доступ','txt cnDanger13','Закрыть доступ · '+m.email))+'</div>').join('');
 const sent=access24.sent?'<div class="accessSent24"><p class="bodytext">Отправьте сотруднику:</p><textarea readonly rows="4" id="accessText24">'+esc(access24.sent)+'</textarea>'+
  btn('access24Copy','',ico('copy',13)+'Копировать','btn')+'</div>':'';
 modal('access24','Доступ к системе',
  '<p class="bodytext">Регистрация закрыта. Вы задаёте почту и пароль и сами отправляете их человеку. Сотрудник видит рабочую базу, но не финансы; владелец видит всё.</p>'+
  rows+sent+
  '<div class="formgrid accessForm24">'+
  field('Почта',inp('email','','name@egox.tech','type="email" required autocomplete="off" spellcheck="false"'))+
  field('Имя',inp('name','','Тимур','autocomplete="off"'))+
  field('Роль',sel('role',[['member','Сотрудник'],['owner','Владелец']],'member'))+
  field('Пароль, от 8 символов',inp('password','','','type="password" minlength="8" autocomplete="new-password"'))+'</div>'+
  '<p class="bodytext">Если у почты уже есть учётная запись (например, в WorldSense), можно оставить пароль пустым: человек войдёт своим паролем или через «Забыли пароль».</p>'+
  (note?'<p class="bodytext" role="status">'+esc(note)+'</p>':'')+
  '<input type="hidden" name="site" value="'+esc(site)+'">','Выдать доступ',true)
}
async function accessSubmit24(data){
 if(access24.busy)return;
 const email=String(data.email||'').trim().toLowerCase(),password=String(data.password||'');
 const err=$('#modal .err');const fail=m=>{if(err){err.hidden=false;err.textContent=m}};
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return fail('Проверьте почту.');
 if(password&&password.length<8)return fail('Пароль — не короче 8 символов.');
 access24.busy=true;
 try{
  const r=await cloudFn23('admin/member',{email,name:String(data.name||'').trim(),role:data.role==='owner'?'owner':'member',password:password||undefined});
  access24.members=await cloudRpc23('egox_ops_members_list',{});
  access24.sent='EGOX Operations\nСайт: '+data.site+'\nЛогин: '+email+'\n'+(password?'Пароль: '+password:'Пароль: ваш текущий пароль или «Забыли пароль» на сайте');
  accessModal24(r.created?'Учётная запись создана, доступ выдан.':'Доступ выдан.'+(r.passwordSet?' Пароль обновлён.':''))
 }catch(e){fail(e.message)}
 finally{access24.busy=false}
}
async function accessAct24(a,k){
 if(a==='access24List')return accessOpen24();
 if(a==='access24Copy'){
  const t=$('#accessText24');if(!t)return;
  try{await navigator.clipboard.writeText(t.value);toast('Скопировано')}catch{t.select();toast('Скопируйте выделенный текст')}
  return
 }
 if(a==='access24Remove')return askInline('Закрыть доступ '+k+' к EGOX Operations? Учётная запись в WorldSense останется.','Закрыть доступ',async()=>{
  try{await cloudFn23('admin/remove',{email:k});access24.members=await cloudRpc23('egox_ops_members_list',{});access24.sent=null;accessModal24('Доступ закрыт: '+k)}
  catch(e){toast(e.message)}
 },'discard')
}
