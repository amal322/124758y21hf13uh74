/* One selection for list and map. All grouping is by location, with a single
   matching primary category, so capacities and site counts are never doubled. */
function defaultPrefs(){return {
 group:'none',sub:'none',sort:'default',header:true,density:'normal',labels:true,mapList:true,visibleOnly14:true,
 marketV9:true,modeV11:true,roomV13:true,columns:['status','level','mode','roomSize','city','l2','agent','permit','cap','rate'],mapColumns:['status','level','mode','roomSize','address','agent','rate']
}}
const groupLabels={none:'Нет',status:'Статус',level:'Рыночный уровень',mode:'Класс партнёра',roomSize:'Размер помещения',country:'Страна',city:'Город',district:'Район',agent:'Агент',l1:'Основная L1',l2:'Основная L2',memo:'Меморандум',permit:'Юридическое соглашение',gps:'Точность GPS'};
const sortLabels={default:'По статусу',level:'Сначала Premium',mode:'Сначала класс A',crew:'Сначала меньше операторов',rate:'Сначала дешевле',cap:'По вместимости',name:'По названию',city:'По городу',agent:'По агенту',updated:'Недавние изменения',permit:'С действующим соглашением первыми'};
const columnDefs={
 status:['Статус','minmax(142px,1fr)','status'],level:['Уровень','minmax(110px,.84fr)','level'],mode:['Класс партнёра','minmax(158px,1.15fr)','mode'],roomSize:['Помещение','minmax(112px,.86fr)','crew'],city:['Город','minmax(79px,.68fr)','city'],district:['Район','minmax(104px,.9fr)'],address:['Адрес','minmax(165px,1.2fr)'],l1:['Категория L1','minmax(110px,1fr)'],l2:['Категория L2','minmax(95px,1fr)'],agent:['Агент','minmax(85px,.76fr)','agent'],
 context:['Контекст','minmax(152px,1.16fr)'],contact:['Ответственный','minmax(120px,1fr)'],phone:['Телефон','minmax(128px,1fr)'],memo:['Меморандум','minmax(112px,.89fr)'],permit:['Юридическое соглашение','minmax(145px,1fr)','permit'],gps:['GPS','minmax(94px,.8fr)'],hours:['Время работы','106px'],cap:['Устройств','72px','cap'],rate:['$/час','72px','rate']
};
function sanePrefs(data){
 let p=defaultPrefs();
 for(const key of ['columns','mapColumns'])if(Array.isArray(data[key]))p[key]=Object.keys(columnDefs).filter(k=>data[key].includes(k));
 if(!data.marketV9)for(const key of ['columns','mapColumns']){
  const active=p[key];if(active.includes('status')&&!active.includes('level'))active.splice(active.indexOf('status')+1,0,'level')
 }
 if(!data.modeV11)for(const key of ['columns','mapColumns']){
  const active=p[key];if(active.includes('level')&&!active.includes('mode'))active.splice(active.indexOf('level')+1,0,'mode')
 }
 if(!data.roomV13)for(const key of ['columns','mapColumns']){
  const active=p[key];if(active.includes('mode')&&!active.includes('roomSize'))active.splice(active.indexOf('mode')+1,0,'roomSize')
 }
 for(const key of ['group','sub'])if(Object.hasOwn(groupLabels,data[key]))p[key]=data[key];
 if(p.group==='none'||p.sub===p.group)p.sub='none';
 if(Object.hasOwn(sortLabels,data.sort))p.sort=data.sort;
 if(data.density==='dense')p.density='dense';
 for(const k of ['header','labels','mapList','visibleOnly14'])if(typeof data[k]==='boolean')p[k]=data[k];
 return p
}
function showAppearance(el){
 const isMap=view==='map',isList=!isMap,values=isMap?prefs.mapColumns:prefs.columns,keys=Object.keys(columnDefs);
 const option=(name,label,source,value,disabled=false)=>'<label class="apLine"><span>'+label+'</span>'+sel('ap_'+name,Object.entries(source),value,undefined,disabled?'disabled':'')+'</label>';
 const toggle=(k,label,on)=>btn('apToggle',k,'<span>'+label+'</span><i></i>','apLine apToggle','', 'role="switch" aria-checked="'+!!on+'"');
 const mode=(k,i,t)=>btn('apMode',k,ico(i,16)+t,view===k?'apSelected':'','', 'aria-pressed="'+(view===k)+'"');
 const list=option('group','Группировка',groupLabels,prefs.group)+option('sub','Подгруппа',Object.fromEntries(Object.entries(groupLabels).filter(([k])=>k==='none'||k!==prefs.group)),prefs.sub,prefs.group==='none');
 const props=keys.map(k=>btn('apColumn',k,k==='rate'?'Стоимость часа':k==='permit'?'Юридическое соглашение':columnDefs[k][0],values.includes(k)?'apChip lit':'apChip','', 'aria-pressed="'+values.includes(k)+'"')).join('');
 pop(el,'<div class="apMode">'+mode('list','list','Список')+mode('map','map','Карта')+'</div><div class="apBlock">'+(isList?list:'')+
 option('sort','Сортировка',sortLabels,prefs.sort==='status'?'default':prefs.sort)+
 (isMap?toggle('labels','Названия на карте',prefs.labels)+toggle('mapList','Список рядом с картой',prefs.mapList):
 toggle('header','Заголовки столбцов',prefs.header)+toggle('density','Компактные строки',prefs.density==='dense'))+'</div>'+
 (isList||prefs.mapList?'<div class="apBlock"><div class="apCaption">'+(isMap?'В списке на карте':'Видимые поля')+'</div><div class="apProps">'+props+'</div></div>':'')+
 '<div class="apFoot">'+btn('apReset','','По умолчанию','txt')+btn('dismiss','','Готово','txt link')+'</div>','apPop');
}
function applyAppearance(){
 const y=$('.apPop')?.scrollTop||0;
 savePrefs();render();let anchor=$('.barButtons [data-act="display"]');
 if(anchor){showAppearance(anchor);$('.apPop').scrollTop=y}else closeFloat();
}
function apAct(a,k){
 if(a==='apMode'){if(view!==k)go(k,{},true);else closeFloat();return}
 if(a==='apColumn'){
  const key=view==='map'?'mapColumns':'columns';
  prefs[key]=prefs[key].includes(k)?prefs[key].filter(x=>x!==k):[...prefs[key],k]
 }
 if(a==='apToggle'){
  if(k==='density')prefs.density=prefs.density==='dense'?'normal':'dense';else prefs[k]=!prefs[k];
 }
 if(a==='apReset')prefs=defaultPrefs();
 applyAppearance()
}
function apChange(el){
 const k=el.name.slice(3);prefs[k]=el.value;
 if(k==='group'&&(el.value===prefs.sub||el.value==='none'))prefs.sub='none';
 applyAppearance()
}
function groupSpec(l,g){
 let k,title;
 switch(g){
 case 'city':k=JSON.stringify([l.country,l.city]);title=flag(l.country)+esc(l.city);break;
 case 'country':k=l.country;title=flag(k)+esc(countryName(k));break;
 case 'district':k=l.district?JSON.stringify([l.country,l.city,l.district]):'';title=k?esc(l.city+' / '+l.district):'Без района';break;
 case 'agent':k=l.agent;title=aginline(k);break;
 case 'roomSize':k=l.roomSize||'unknown';title=esc(siteSize13(l)||'Размер не указан');break;
 case 'mode':{
  const modes=uniq(modeLeaves19(l,f).map(i=>partnerClass28(l,i)));
  k=modes.length>1?'mixed':modes[0]||'unknown';
  title=k==='mixed'?ico('layers',13)+'Несколько классов':ico(partnerDefs28[k][2],13)+esc(partnerDefs28[k][0]);
  break
 }
 case 'level':k=l.level||'unrated';title=levelGlyph9(k)+esc(levelLabel9(l)||'Не оценена');break;
 case 'status':k=l.status;title=status(k);break;
 case 'l1':case 'l2':k=TAX[viewedCats([l])[0]]?.[g==='l1'?0:1]||'';title=ico('layers',14)+esc(k||'Без категории');break;
 case 'memo':k=memoState(l);title=ico('file-text',14)+esc(memoNames[k]);break;
 case 'permit':k=agreement5(l);title=ico('shield-check',14)+esc(k);break;
 case 'gps':k=sOf(l);title=ico('map-pin',14)+esc(gpsLabel(l));break;
 }
 return [k,title]
}
function groupByRows(rows,cols,depth=0,parent=''){
 const g=[prefs.group,prefs.sub][depth];
 if(!g||g==='none')return rows.map(l=>rowView(l,cols)).join('');
 const groups=new Map;
 for(const l of rows){
  let [key,title]=groupSpec(l,g);
  if(!groups.has(key))groups.set(key,{key,title,items:[]});groups.get(key).items.push(l)
 }
 return [...groups.values()].map(({key,title,items})=>{
  const id=JSON.stringify([parent,g,key]), closed=collapsed.has(id);
  return '<div class="group'+(depth?' innerGroup':'')+'">'+btn('collapse',id,ico(closed?'chevron-right':'chevron-down',13)+title+'<span class="qty">'+items.length+'</span>','toggleGroup')+'<span class="spacer"></span>'+
  (!depth&&(g==='city'||g==='agent')&&key?ib('newLoc',key,'plus','Добавить в группу','',16):'')+'</div>'+
  (closed?'':groupByRows(items,cols,depth+1,id))
 }).join('')
}
function categoryText(l,g){
 const c=viewedCats([l]);return uniq(c.map(i=>TAX[i][g==='l1'?0:1])).join(', ')
}
function columnValue(l,k){
 switch(k){
 case 'l1':case 'l2':return categoryText(l,k);
 case 'context':return [l.context,l.task].filter(Boolean).join(' · ');
 case 'phone':return onsitePhones(l)?(onsitePhone(l.phone)?l.phone:l.extraPhone):'';
 case 'agent':return aname(l.agent);
 case 'memo':return memoNames[memoState(l)];
 case 'permit':return agreement5(l);
 case 'roomSize':return roomText13(l);
 case 'mode':return modeLabel11(modeSite19(l));
 case 'level':return levelLabel9(l);
 case 'status':return statusNames[l.status];
 case 'gps':return gpsLabel(l);
 case 'cap':return l.cap+' устр.';
 case 'rate':return priceLabel(l)+'/ч';
 case 'address':return l.address||l.city;
 default:return l[k]||''
 }
}
function locCell(l,k){
 const act=(a,body,c,t)=>btn(a,l.id,body,c,t);
 const val=columnValue(l,k),plain='<span class="clip">'+esc(val||'—')+'</span>';
 switch(k){
 case 'roomSize':return roomButton13(l,'siteAction');
 case 'mode':return modeButton11(modeSite19(l),'siteAction');
 case 'level':return levelButton9(l,'siteAction');
 case 'status':return act('changeStatus',status(l.status),'statusCell','Статус · '+l.name);
 case 'city':return '<span class="citycell clip" title="'+esc(l.address||gpsLabel(l))+'">'+esc(l.city)+'</span>';
 case 'l1':case 'l2':return '<span class="category" title="'+esc(pairTags(l))+'">'+plain+'</span>';
 case 'agent':return act('assign',aginline(l.agent),'agcell','Назначить агента');
 case 'hours':return '<span class="numerals">'+esc(l.hours||'—')+'</span>';
 case 'rate':return act('rate',priceLabel(l),'rateCell','Стоимость часа · '+l.name);
 case 'cap':return '<span class="capcell" title="Вместимость, устройств">'+l.cap+'</span>';
 case 'permit':{
  let code=permitState(l);
  let text=agreement5(l);
  return act('memoOpen',ico(code==='yes'?'shield-check':code==='none'?'file-text':'shield-alert',14)+'<span class="clip">'+esc(text)+'</span>','siteAction apPermit-'+code,'Юридическое соглашение · '+val+' · '+l.name);
 }
 case 'context':return act('ctxOpen',plain,'siteAction',val||'Добавить контекст');
 case 'memo':return act('memoOpen',plain,'siteAction','Меморандум · '+l.name);
 case 'phone':return val?'<a class="siteCall clip" href="tel:'+esc(onsitePhones(l))+'">'+esc(val)+'</a>':act('editContact','+ Телефон','siteAction','Телефон на локации · '+l.name);
 case 'contact':return act('editContact',plain,'siteAction',val||'Указать ответственного');
 case 'gps':return act('editGPS',plain,'siteAction',val);
 case 'address':case 'district':return act('editAddress',k==='address'&&!l.address?'Указать адрес':plain,'siteAction',val||'Уточнить адрес');
 }
 return plain
}
function rowView(l,cols){
 const why=incidentTag17(l)+ctxNote(ctxDetailHit(l));
 let first='<div class="ncell"><span class="boxIcon">'+ico(iconFor(l),16)+'<input type="checkbox" class="checkRow" name="check" aria-label="Выбрать '+esc(l.name)+'" value="'+esc(l.id)+'" '+(checked.has(l.id)?'checked':'')+'></span><div class="ctxName"><b class="clip" title="'+esc(l.name)+'">'+esc(l.name)+'</b>'+why+'</div></div>';
 const extra=cols.filter(k=>!['status','rate','permit','phone'].includes(k)).map(k=>columnValue(l,k)).filter(Boolean);
 const mobile=extra.length?'<div class="mobileProps">'+esc(uniq(extra).join(' · '))+'</div>':'';
 let end='<div class="last">'+ib('rowmenu',l.id,'ellipsis','Действия · '+l.name,'',15)+'</div>';
 return '<div class="locrow gridRow '+(incidentOpen17(l)?'affected17 ':'')+(picked?.id===l.id?'picked ':'')+(checked.has(l.id)?'ischecked ':'')+(why?'hasReason':'')+'" tabindex="0" role="button" aria-label="'+esc(l.name)+'"'+attr('loc',l.id)+'>'+first+cols.map(k=>locCell(l,k)).join('')+mobile+end+'</div>'
}
function renderList(rows){
 const keys=Object.keys(columnDefs).filter(k=>prefs.columns.includes(k));
 const cols=[['minmax(168px,1.6fr)','Локация','name'],...keys.map(k=>{let [label,width,sortKey]=columnDefs[k];return [width,label,sortKey]}),['24px','','']];
 const head=cols.map(([,label,key],i)=>(i===0?'<div class="firsthead"><input type="checkbox" id="allcheck" aria-label="Выбрать все локации" '+(rows.length&&rows.every(l=>checked.has(l.id))?'checked':'')+'>':'')+
 (key?btn('sort',key,label+(prefs.sort===key?ico(['cap','updated','permit','level','mode'].includes(key)?'arrow-down':'arrow-up',11):''),'colname '+(['cap','rate'].includes(key)?'right':''),key==='rate'?'Стоимость часа сбора':key==='permit'?'Юридическое соглашение':''):'<span>'+label+'</span>')+(i===0?'</div>':'')).join('');
 const min=cols.reduce((v,[width])=>v+parseInt(width.match(/\d+/)[0]),0)+cols.length*11+25;
 const bulk='<div class="multiBar"><b>Выбрано '+checked.size+'</b>'+btn('assignMany','','Назначить агента','btn')+btn('changeStatus','all','Статус','btn')+btn('tierChoose','all','Уровень','btn')+btn('rate','all','Стоимость часа','btn')+ib('uncheck','','x','Снять выбор')+'</div>';
 return (rows.length?'<section class="bodyScroll listBody '+prefs.density+(checked.size?' multi':'')+'"><div class="listing" style="--cols:'+cols.map(c=>c[0]).join(' ')+';min-width:'+min+'px">'+
 (prefs.header?'<div class="gridRow colheads">'+head+'</div>':'')+groupByRows(rows,keys)+'</div></section>':noLoc())+(checked.size?bulk:foot(rows))
}
function mapLine(l){
 const values=prefs.mapColumns,keys=Object.keys(columnDefs).filter(k=>k!=='status'&&values.includes(k));
 const parts=uniq(keys.map(k=>columnValue(l,k)).filter(Boolean));
 return (values.includes('status')?dotStatus(l.status):'')+'<div><b class="clip" translate="no">'+esc(l.name)+'</b>'+incidentTag17(l)+(l.lat==null&&!values.includes('gps')?'<small class="noGps14">Без координат</small>':'')+ctxNote(ctxDetailHit(l))+(parts.length?'<small class="mapInfo">'+esc(parts.join(' · '))+'</small>':'')+'</div>'
}

