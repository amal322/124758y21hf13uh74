/* A world-fixed index in normalized Web Mercator. Map and planning can
   analyse different sets of sites without sharing camera/filter state.
   One diamond spans 128 CSS pixels across at its integer Leaflet zoom.
   Half-open cells have exactly one parent and four children. */
function diamondLevel14(zoom){
 return Number.isFinite(zoom)?Math.min(20,Math.max(0,Math.floor(zoom))):13
}
function diamondIndex14(lat,lng,level){
 if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lng)||Math.abs(lng)>180)return null;
 // Offset the lattice so neither Greenwich nor the date line is a
 // permanent vertex at the equator. Latitude limits match the map.
 const n=2**(level+1),x=(lng===180?0:(lng+180)/360)-1/3;
 const y=Math.min(.5,Math.max(-.5,Math.asinh(Math.tan(lat*Math.PI/180))/(2*Math.PI)));
 const u=Math.floor(n*(x+y)),v=Math.floor(n*(x-y));
 // A full turn translates BOTH diagonal axes by n. Wrapping them
 // independently would alias sites at different latitudes.
 const turn=Math.floor(u/n)*n;
 return [u-turn,v-turn]
}
function diamondId14(level,u,v){return 'd14:'+level+':'+u+':'+v}
function diamondGeometry14(level,u,v){
 const step=1/(2**(level+2)),x=(u+v+1)*step+1/3,y=(u-v)*step;
 const lon=(x-Math.floor(x))*360-180,dx=step*360;
 const lat=t=>Math.atan(Math.sinh(2*Math.PI*t))*180/Math.PI;
 const center=[lat(y),lon],top=[lat(y+step),lon];
 // Keep longitudes continuous relative to the centre across the date
 // line. The closed ring uses Leaflet's [latitude, longitude] order.
 const ring=[top,[center[0],lon+dx],[lat(y-step),lon],[center[0],lon-dx],top.slice()];
 const parentId=level?diamondId14(level-1,Math.floor(u/2),Math.floor(v/2)):null;
 return {id:diamondId14(level,u,v),level,parentId,center,ring}
}
function diamondCell14(lat,lng,zoom){
 const level=diamondLevel14(zoom),xy=diamondIndex14(lat,lng,level);
 return xy?diamondGeometry14(level,...xy):null
}
function diamondAnalysis14(rows,zoom,filter=null){
 const level=diamondLevel14(zoom),groups=new Map(),seen=new Set(),unlocatedIds=[];
 let exactCount=0,locatedCount=0;
 for(const l of rows){
  if(l?.id==null||seen.has(l.id))continue;
  seen.add(l.id);
  const index=diamondIndex14(l.lat,l.lng,level);
  if(!index){unlocatedIds.push(l.id);continue}
  const key=diamondId14(level,...index);
  let g=groups.get(key);
  if(!g){
   g={...diamondGeometry14(level,...index),ids:[],exactIds:[],approximateIds:[],
    status:{green:0,yellow:0,red:0},capacity:0,crew:null,crewUnknown:0,
    shiftCrew:null,shiftUnknown:0,processHours:null,processUnknown:0};
   groups.set(key,g)
  }
  locatedCount++;
  g.ids.push(l.id);
  if(l.exact===true){exactCount++;g.exactIds.push(l.id)}
  else g.approximateIds.push(l.id);
  if(Object.hasOwn(g.status,l.status))g.status[l.status]++;
  // Keep unavailable sites in the geography, never in resource totals.
  // The order's permit, rate and process checks remain independent.
  if(l.status!=='green'&&l.status!=='yellow')continue;
  if(Number.isSafeInteger(l.cap)&&l.cap>=0)g.capacity+=l.cap;
  // Count crew once per site, even when several selected L2s need supervision.
  // Keep map filters out of separate planning analyses.
  const leaves=filter?modeLeaves19(l,filter):l.cats?.length?l.cats:[null];
  const crew=siteCrew13(l),modes=leaves.map(i=>modeKey11(l,i));
  const shift=modes.includes('assisted')?crew:modes.includes('unknown')?null:0;
  const hours=processCapacity12(filter&&l.cats?.length?
   {processes:l.processes?.filter(p=>leaves.includes(p.l2))}:l);
  if(crew==null)g.crewUnknown++;else g.crew=(g.crew??0)+crew;
  if(shift==null)g.shiftUnknown++;else g.shiftCrew=(g.shiftCrew??0)+shift;
  if(hours==null)g.processUnknown++;else g.processHours=(g.processHours??0)+Math.round(hours*100)
 }
 const cells=[...groups.keys()].sort().map(key=>{
  const g=groups.get(key);
  g.ids.sort();g.exactIds.sort();g.approximateIds.sort();
  g.count=g.ids.length;g.exactCount=g.exactIds.length;g.approximateCount=g.approximateIds.length;
  if(g.processHours!=null)g.processHours/=100;
  return g
 });
 return {level,cells,unlocatedIds:unlocatedIds.sort(),locatedCount,exactCount,approximateCount:locatedCount-exactCount}
}

/* Camera scope is not a business filter. The analysis uses real anchors even
   when colliding visual labels have been shifted a few pixels for legibility. */
function atlasViewport14(rows,notify,filter=null){
 let previous=null, lastKey='';
 return {
  update(zoom,globe,inside){
   const shown=rows.filter(inside);
   const key=JSON.stringify([zoom,globe,...shown.map(l=>l.id)]);
   if(key===lastKey)return;
   lastKey=key;
   const analysis=diamondAnalysis14(shown,zoom,filter);
   const keys=new Set(analysis.cells.flatMap(cell=>cell.ids));
   previous={zoom,globe,ids:shown.filter(l=>keys.delete(l.id)).map(l=>l.id),analysis};
   notify(previous)
  },
  current(){return previous}
 }
}
// Planned hours are assigned to locations, not to map pixels. Recompute from
// active plan lines at a repeatable neighbourhood scale regardless of the
// user's current viewport. Include a separate bucket for missing GPS.
function planningAreas14(rows,zoom=13){
 const byId=new Map(rows.map(row=>[row.id,row]));
 const data=diamondAnalysis14([...byId.keys()].map(id=>findLoc(id)||{id}),zoom);
 const assigned=ids=>ids.reduce((sum,id)=>sum+byId.get(id).units,0)/100;
 for(const cell of data.cells){
  cell.plannedHours=assigned(cell.ids);
  cell.exactAvailableHours=assigned(cell.exactIds.filter(id=>findLoc(id)?.status!=='red'));
  cell.checkIds=cell.ids.filter(id=>{const l=findLoc(id);return !l?.exact||l.status==='red'});
 }
 data.unlocatedHours=assigned(data.unlocatedIds);
 return data
}
let field14=null;
function scopeSet14(rows,snapshot,visible,group){
 const ids=new Set(snapshot?.ids||[]),inView=rows.filter(l=>ids.has(l.id));
 const groupSet=group?new Set(group):null;
 const items=groupSet?inView.filter(l=>groupSet.has(l.id)):visible?inView:rows;
 return {items,inView}
}
function changeScope14(key){
 if(view!=='map'||!['all','visible'].includes(key))return;
 prefs.visibleOnly14=key==='visible';savePrefs();groupRows=null;
 maplist(filtered());
 $('.maplist [data-act="mapScope14"][data-key="'+key+'"]')?.focus({preventScroll:true})
}
function panel14(rows,snapshot){
 const visible=prefs.visibleOnly14!==false;
 let {items,inView}=scopeSet14(rows,snapshot,visible,groupRows);
 if(groupRows&&!items.length){groupRows=null;items=visible?inView:rows}
 const mode=(key,label,n,title)=>btn('mapScope14',key,label+'<span>'+number(n)+'</span>','scope14',title,
  'aria-pressed="'+(!groupRows&&(key==='visible')===visible)+'" aria-controls="mapResults14"');
 const head='<div class="mapheading">'+
  '<div role="group" aria-label="Локации в списке" class="scopeTabs14">'+
  mode('all','Все',rows.length,'Все локации с учётом фильтров')+
  mode('visible','На карте',inView.length,'Только локации в видимой области карты')+
  '</div>'+ib('fit','','locate-fixed','Показать все точки на карте','fit14',15)+'</div>';
 const cities=uniq(items.map(l=>l.city)),exact=items.filter(l=>l.exact).length;
 const note=groupRows?btn('endGroup14','',ico('chevron-left',13)+'Группа · '+items.length,'txt link','Вернуться к списку'):
  (items.length?'<span class="clip">'+esc(cities.length===1?cities[0]:count(cities.length,'город','города','городов'))+'</span><i></i>'+
  '<span title="Локации с проверенными координатами">Точный GPS · '+exact+' из '+items.length+'</span>':'');
 const subtitle=note?'<div class="mapnote">'+note+'</div>':'';
 let body;
 if(items.length){
  body=items.map(l=>'<div class="maprow '+(incidentOpen17(l)?'affected17 ':'')+(mapFocus===l.id?'mfocus':'')+'">'+btn('showpin',l.id,mapLine(l)+ico('chevron-right',14),'mapbtn',l.name+' · '+gpsLabel(l))+'</div>').join('')
 }else if(rows.length){
  const pinned=rows.some(l=>l.lat!=null&&l.lng!=null);
  body='<div class="noArea14">'+ico(pinned?'scan':'map-pin-off',19)+'<b>'+(pinned?'В этой области нет локаций':'Координаты не указаны')+'</b>'+
   (pinned?btn('fit','','Показать все точки','txt link'):btn('mapScope14','all','Открыть список','txt link'))+'</div>'
 }else body=noLoc();
 return head+subtitle+'<div class="mapscroll" id="mapResults14">'+body+'</div>'
}

