/* Environments is one inclusive selection over the taxonomy. The filter travels
   through tab history and forms as a sorted list of numeric leaf IDs. Site
   creation can still infer a single parent or a single selected leaf. */
const envFamilies14=new Map();
TAX.forEach(([name],i)=>{
 if(!envFamilies14.has(name))envFamilies14.set(name,[]);
 envFamilies14.get(name).push(i)
});
function envAll14(name){return (envFamilies14.get(name)||[]).slice()}
function envParse14(value){
 return [...new Set(String(value??'').split(',').filter(id=>/^\d+$/.test(id)&&TAX[+id]).map(Number))].sort((a,b)=>a-b)
}
function envIds14(v=f){
 if(v.environments)return envParse14(v.environments);
 if(v.l2!=null&&v.l2!=='')return envParse14(v.l2);
 return envAll14(v.l1)
}
function envPatch14(ids){
 const values=envParse14(ids),names=new Set(values.map(i=>TAX[i][0]));
 return {environments:values.join(','),l1:names.size===1?TAX[values[0]][0]:'',l2:values.length===1?String(values[0]):''}
}
function envToggle14(v,ids){
 const selected=new Set(envIds14(v)),remove=ids.every(i=>selected.has(i));
 for(const i of ids)remove?selected.delete(i):selected.add(i);
 return envPatch14([...selected])
}
let envCache14='',envSet14=new Set();
function envMatch14(value,k){
 if(value!==envCache14){envCache14=value;envSet14=new Set(envParse14(value))}
 return envSet14.has(k)
}
function envGroups14(ids){
 const selected=new Set(ids),groups=[];
 for(const [name,all] of envFamilies14){
  const chosen=all.filter(i=>selected.has(i));
  if(chosen.length)groups.push({name,chosen,full:chosen.length===all.length})
 }
 return groups
}
function envSummary14(ids){
 const groups=envGroups14(ids);
 if(!groups.length)return 'Все категории';
 if(groups.length===1){
  if(groups[0].full)return groups[0].name;
  if(ids.length===1)return TAX[ids[0]][1]
 }
 const full=groups.filter(g=>g.full).length,part=groups.reduce((n,g)=>n+(g.full?0:g.chosen.length),0);
 return [full?full+' L1':'',part?part+' L2':''].filter(Boolean).join(' · ')
}
function envChips14(){
 const groups=envGroups14(envIds14()),parts=[];
 for(const {name,chosen,full} of groups){
  const label=full?name:chosen.length===1?TAX[chosen[0]][1]:name+' · '+chosen.length+' L2';
  parts.push(btn('fltEnvRemove',chosen.join(','),'<span class="fltPre">'+(full?'L1':'L2')+'</span><span class="clip">'+esc(label)+'</span>'+ico('x',12),
   'chip fltChip','Снять фильтр · '+(full?name:chosen.map(i=>TAX[i][1]).join(', '))))
 }
 return parts.join('')
}
/* Facet counts ignore this tree's current selection, but include every other
   constraint. Never add child counts to get the parent count. */
function envCounts14(v){
 const base={...v,...envPatch14([])},counts=new Map();
 for(const site of filtered(base)){
  const keys=new Set();
  for(const i of site.cats){
   if(!matchesCat(site,i,base))continue;
   keys.add(i);keys.add(TAX[i][0])
  }
  for(const key of keys)counts.set(key,(counts.get(key)||0)+1)
 }
 return counts
}
function envTree14(v,query='',expanded=new Set()){
 const selected=new Set(envIds14(v)),counts=envCounts14(v),n=k=>counts.get(k)||0;
 const q=fold(query);
 const tick=(on)=>'<i class="envMark14">'+(on==='mixed'?ico('minus',12):on?ico('check',12):'')+'</i>';
 const check=on=>'role="checkbox" aria-checked="'+on+'"';
 const rowCount=k=>'<span class="envCount14"'+tip(sites(n(k)))+'>'+n(k)+'</span>';
 const parents=[...envFamilies14.keys()].sort((a,b)=>n(b)-n(a));
 const rows=parents.map(name=>{
  const ids=envAll14(name),[desc='',icon='layers']=families9[name]||[];
  const parentHit=!q||fold(name+' '+desc).includes(q);
  const children=ids.filter(i=>parentHit||fold(TAX[i][1]+' '+(categoryWork9[TAX[i][1]]||[]).join(' ')).includes(q));
  if(!children.length)return '';
  children.sort((a,b)=>n(b)-n(a)||TAX[a][1].localeCompare(TAX[b][1]));
  const picked=ids.filter(i=>selected.has(i)).length;
  const on=picked===ids.length|| (picked?'mixed':false);
  const open=q?!expanded.has(name):expanded.has(name);
  const indicator=(picked&&picked!==ids.length?picked+' / ':'')+ids.length+' L2';
  const control=btn('fltEnvParent',name,tick(on),'envParent14','Вся L1 · '+name,check(on));
  const disclosure=btn('fltEnvExpand',name,ico(open?'chevron-down':'chevron-right',14)+ico(icon,14,'envIcon14')+
    '<span class="envName14">'+esc(name)+'</span><span class="envDesc14 clip">'+esc(desc)+'</span>'+
    '<span class="spacer"></span><span class="envSize14">'+indicator+'</span>'+rowCount(name),
    'envExpand14',name,'aria-expanded="'+open+'"');
  const head='<div class="envHead14'+(picked?' chosen':'')+'">'+control+disclosure+'</div>';
  if(!open)return head;
  return head+'<div class="envChildren14" role="group" aria-label="'+esc(name)+'">'+children.map(i=>
   btn('fltEnvChild',i,tick(selected.has(i))+'<span class="envName14">'+esc(TAX[i][1])+'</span><span class="spacer"></span>'+rowCount(i),
     'envChild14',TAX[i][1],check(selected.has(i)))).join('')+'</div>'
 }).join('');
 return rows||'<p class="fltEmpty">Категории не найдены</p>'
}
function envEditor14(advanced=false){
 const ids=envIds14(),summary=esc(envSummary14(ids));
 const search='<div class="envSearch14">'+ico('search',14)+'<input id="envSearch14" autocomplete="off" type="search" placeholder="Найти L1 или L2…" aria-label="Поиск по категориям L1 и L2" maxlength="160"></div>';
 const result=advanced?'':btn('fltEnvApply','','Показать · '+filtered().length,'btn violet envApply14');
 const toggle=advanced?'':ib('fltPath','','chevron-left','Все фильтры','envBack14',15);
 const tools='<div class="envTools14">'+toggle+search+'<span class="envSelection14 clip">'+summary+'</span>'+
   btn('fltEnvClear','','Сбросить','txt','Сбросить Environments',ids.length?'':'disabled')+result+(advanced?'':ib('dismiss','','x','Закрыть','',15))+'</div>';
 const panel='<div class="envEditor14">'+tools+'<input name="environments" value="'+ids.join(',')+'" type="hidden">'+
  '<div class="envTree14" role="group" aria-label="Категории L1 и L2">'+envTree14(f,'',new Set(L1(ids)))+'</div></div>';
 if(!advanced)return panel;
 return '<details class="envAdvanced14"><summary>'+ico('layers',14)+'Environments <span class="envSelection14 clip">'+summary+'</span>'+ico('chevron-down',13)+'</summary>'+panel+'</details>'
}
function envEditorValue14(){
 return envPatch14($('#float [name=environments]').value)
}
function envRefresh14(focus=null,restart=false){
 const tree=$('.envTree14',menu),editor=$('.envEditor14',menu);
 if(!tree)return;
 const v=fly==='filter'?{...f,...fltData()}:{...f,...envEditorValue14()};
 const ids=envIds14(v),search=$('#envSearch14',menu),top=restart?0:tree.scrollTop;
 if(restart)editor.open14=new Set(fold(search.value)?[]:L1(ids));
 const expanded=editor.open14??=new Set(L1(ids));
 const before=focus?focus.getBoundingClientRect().top:0;
 tree.innerHTML=envTree14(v,search.value,expanded);
 tree.scrollTop=top;
 if(focus){
  const row=$$('button',tree).find(b=>b.dataset.act===focus.dataset.act&&b.dataset.key===focus.dataset.key);
  if(row){
   tree.scrollTop+=row.getBoundingClientRect().top-before;
   row.focus({preventScroll:true});
   if(focus.dataset.act==='fltEnvExpand'&&row.getAttribute('aria-expanded')==='true'){
    const bounds=tree.getBoundingClientRect(),rect=row.getBoundingClientRect();
    tree.scrollTop+=Math.max(0,Math.min(rect.top-bounds.top,rect.bottom+95-bounds.bottom))
   }
  }
 }
 $$('.envSelection14',menu).forEach(el=>el.textContent=envSummary14(ids));
 $('[data-act="fltEnvClear"]',editor).disabled=!ids.length;
 const apply=$('.envApply14',editor);
 if(apply)apply.textContent='Показать · '+filtered(v).length
}
function envAction14(a,k,el){
 if(a==='fltEnvRemove'){
  const remove=new Set(envParse14(k));
  return go(view,envPatch14(envIds14().filter(i=>!remove.has(i))),true)
 }
 const editor=$('.envEditor14',menu);
 if(!editor)return;
 const draft=envEditorValue14(),input=$('[name=environments]',editor);
 if(a==='fltEnvApply')return draft.environments===envIds14().join(',')?closeFloat():go(view,draft,true);
 const open=editor.open14??=new Set(L1(envIds14(draft)));
 if(a==='fltEnvExpand')open.has(k)?open.delete(k):open.add(k);
 if(a==='fltEnvClear'){input.value='';$('#envSearch14',menu).value=''}
 if(a==='fltEnvParent'||a==='fltEnvChild')input.value=envToggle14(draft,a==='fltEnvParent'?envAll14(k):[Number(k)]).environments;
 envRefresh14(a==='fltEnvClear'?null:el,a==='fltEnvClear');
 if(fly==='filter')fltPreview(false)
}
function envKeys14(e){
 if(e.isComposing||e.defaultPrevented)return;
 const el=e.target,search=$('#envSearch14',menu);
 if(el===search&&e.key==='Enter'){
  e.preventDefault();
  const matches=$$('.envChild14',menu);
  if(matches.length===1)matches[0].click();
  else (matches[0]||$('.envExpand14',menu))?.focus();
  return
 }
 if(el===search&&e.key==='ArrowLeft'&&!el.value&&fly==='popover'){e.preventDefault();quickFilter(fltAnchor);return}
 if(!['ArrowDown','ArrowUp'].includes(e.key))return;
 const rows=$$('.envTree14 button',menu),idx=rows.indexOf(el);
 if(el!==search&&idx===-1)return;
 e.preventDefault();
 const i=el===search?(e.key==='ArrowDown'?0:rows.length-1):idx+(e.key==='ArrowDown'?1:-1);
 (rows[i]||search).focus()
}

