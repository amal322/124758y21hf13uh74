/* One collection with sidebar facets. Disclosures are local so moving around
   the category tree never recreates the map or loses the current zoom. */
const nav4Expanded=new Map();
function nav4Facets(){
 const v=['list','map','cats'].includes(view)?f:blankFilters();
 const open=(key,initial=true)=>nav4Expanded.get(key)??initial;
 const num=n=>'<span class="nc">'+n+'</span>';
 const chevron=on=>ico(on?'chevron-down':'chevron-right',13,'n4chev');
 const title=(key,name,icon,n,initial,body,extra='',active=false)=>{
  const on=open(key,initial);
  return '<section class="n4group"><div class="n4title'+(active?' sel':'')+'">'+
   btn('nav4Expand',key,ico(icon,16)+'<span class="clip">'+name+'</span>'+chevron(on)+num(n),'navline n4head',name,'aria-expanded="'+on+'"')+
   extra+'</div>'+(on?'<div class="n4rows">'+body()+'</div>':'')+'</section>'
 };
 const toggle=(key,name,on)=>btn('nav4Expand',key,chevron(on),'n4toggle',name,'aria-expanded="'+on+'"');
 const item=(action,key,html,label,n,active,cls='')=>btn(action,key,html+num(n),'navline n4item '+cls+(active?' sel':''),label,'aria-pressed="'+active+'"');
 const twig='<i class="twig"></i>';
 const add=(m,key)=>m.set(key,(m.get(key)||0)+1);
 const allCats=new Set(cats(db.locs));
 const l1s=uniq(TAX.map(t=>t[0])),covered=L1([...allCats]);
 function categoryRows(){
  const selected=new Set(envIds14(v)),pool={...v,...fltPatch('environments','')},l1Count=new Map(),l2Count=new Map();
  for(const l of filtered(pool)){
   const ids=l.cats.filter(i=>matchesCat(l,i,pool));
   for(const i of ids)add(l2Count,i);
   for(const name of L1(ids))add(l1Count,name);
  }
  const full=open('full',false)||!allCats.size;
  const included=(i,whole)=>full||allCats.has(i)||!whole&&selected.has(i);
  const families=l1s.filter(name=>full||covered.includes(name)||envAll14(name).some(i=>selected.has(i)));
  const rows=families.map(name=>{
   const ids=envAll14(name),chosen=ids.filter(i=>selected.has(i)).length;
   const key='l1:'+name,on=open(key,chosen>0&&chosen<ids.length);
   const active=chosen===ids.length;
   const children=ids.filter(i=>included(i,active));
   const line='<div class="n4line'+(active?' sel':chosen?' partial14':'')+'">'+toggle(key,'Подкатегории · '+name,on)+
     item('nav4L1',name,'<span class="n4name">'+esc(name)+'</span>',name,l1Count.get(name)||0,active)+'</div>';
   if(!on)return line;
   return line+(children.map(i=>item('nav4L2',i,twig+'<span class="n4name">'+esc(TAX[i][1])+'</span>',TAX[i][1],l2Count.get(i)||0,selected.has(i)&&!active,'n4child')).join('')||
    btn('nav4Expand','full','Показать все L2','n4more'));
  }).join('');
  return rows+(allCats.size&&allCats.size<TAX.length?btn('nav4Expand','full',ico(full?'minus':'plus',13)+(full?'Скрыть пустые':'Показать пустые'),'n4more','','aria-expanded="'+full+'"'):'')
 }
 function agentRows(){
  const byAgent=new Map();
  for(const l of filtered({...v,agent:''}))add(byAgent,l.agent||'unassigned');
  const rows=db.agents.map(a=>{
   const active=v.agent===a.id;
   return '<div class="n4line n4person'+(active?' sel':'')+'">'+
    item('nav4Agent',a.id,aginline(a.id),a.name,byAgent.get(a.id)||0,active)+
    ib('agent',a.id,'chevron-right','Карточка агента · '+a.name,'n4profile',14)+'</div>'
  }).join('');
  return rows+(db.locs.some(l=>!l.agent)||v.agent==='unassigned'?
   item('nav4Agent','unassigned',aginline(''),'Без агента',byAgent.get('unassigned')||0,v.agent==='unassigned','n4none'):'')||
   btn('newAgent','',ico('plus',14)+'Добавить агента','n4more')
 }
 const regions=UZregions();
 function regionRows(){
  const countries=new Map(),cities=new Map();
  for(const l of filtered({...v,country:'',city:'',district:''})){
   add(countries,l.country);add(cities,JSON.stringify([l.country,l.city]));
  }
  return regions.map(c=>{
   const key='co:'+c,on=open(key),name=countryName(c),active=v.country===c&&!v.city;
   const towns=byFreq(db.locs.filter(l=>l.country===c).map(l=>l.city));
   return '<div class="n4line'+(active?' sel':'')+'">'+(towns.length?toggle(key,'Города · '+name,on):'<span class="n4toggle"></span>')+
    item('nav4Country',c,flag(c)+'<span class="clip">'+esc(name)+'</span>',name,countries.get(c)||0,active)+'</div>'+
    (on?towns.map(city=>{
     const pair=JSON.stringify([c,city]);
     return item('nav4City',pair,twig+'<span class="clip">'+esc(city)+'</span>',city,cities.get(pair)||0,v.country===c&&v.city===city,'n4child')
    }).join(''):'')
  }).join('')
 }
 return title('categories','Environments','layers',covered.length,false,categoryRows,
  ib('go','cats','table-properties','Сводка по категориям','n4overview',14),view==='cats')+
 title('people','Агенты','users-round',db.agents.length,true,agentRows,
  ib('go','agents','table-properties','Сводка по агентам','n4overview',14)+ib('newAgent','','plus','Новый агент','n4add',16),view==='agents')+
 title('regions','Регионы','globe',regions.length,true,regionRows)
}
function nav4Action(a,k,el){
 if(a==='ordAll9')return revealOrders12(el);
 if(!a.startsWith('nav4'))return false;
 if(a==='nav4Expand'){
  nav4Expanded.set(k,el.getAttribute('aria-expanded')!=='true');
  const box=$('.nav4'),scroller=$('.sideScroll'),y=scroller.scrollTop;
  box.innerHTML=nav4Facets();
  scroller.scrollTop=y;
  const anchor=$$('[data-act="nav4Expand"]',box).find(b=>b.dataset.key===k);
  anchor?.focus({preventScroll:true});
  return true;
 }
 const keep=['list','map','cats'].includes(view),v=keep?f:blankFilters();
 let patch;
 switch(a){
 case 'nav4L1':
  patch=envToggle14(v,envAll14(k));
  nav4Expanded.set('l1:'+k,envIds14(patch).some(i=>TAX[i][0]===k));
  break;
 case 'nav4L2':{
  // The sidebar navigates into a full family. The Environments checkboxes
  // additionally allow deselecting individual children of an entire family.
  const selected=envIds14(v),ids=envAll14(TAX[+k][0]);
  patch=ids.length>1&&ids.every(i=>selected.includes(i))?
   envPatch14([...selected.filter(i=>!ids.includes(i)),+k]):envToggle14(v,[+k]);
  break
 }
 case 'nav4Agent':patch=fltPatch('agent',v.agent===k?'':k);break;
 case 'nav4Country':patch=fltPatch('country',v.country===k&&!v.city?'':k);break;
 case 'nav4City':{
  const [country,city]=JSON.parse(k);
  patch={country,city:v.country===country&&v.city===city?'':city,district:''};break
 }
 default:return false
 }
 go(view==='map'?'map':'list',patch,keep);return true;
}

