/* Territories. The map is covered with the same world-fixed diamonds as
   diamonds.js; every diamond belongs to the location nearest to its centre.
   Neighbouring locations get different colours, so the borders show which
   point is closer to any street. Only located sites take part. */
const terrPalette29=['#7c83f7','#57ca8e','#e5b857','#e27775','#4fc3dc','#c58af9','#f29e4c','#9ad17c','#f7768e','#45c9b4','#b8a6ff','#ffbf70'];
function terrOn29(){try{return localStorage.getItem('egox.territories29')==='1'}catch{return false}}
function terrRemember29(on){try{localStorage.setItem('egox.territories29',on?'1':'0')}catch{/* the switch then lasts for this page */}}
function terrKm29(a,b,c,d){
 const r=Math.PI/180,x=Math.sin((c-a)*r/2),y=Math.sin((d-b)*r/2);
 return 12742*Math.asin(Math.sqrt(x*x+Math.cos(a*r)*Math.cos(c*r)*y*y))
}
// Greedy colouring: each site avoids the colours of its four nearest neighbours.
function terrColours29(sites){
 const out=new Map(),order=[...sites].sort((p,q)=>String(p.id).localeCompare(String(q.id)));
 for(const s of order){
  const near=order.filter(o=>o!==s&&out.has(o.id)).map(o=>[terrKm29(s.lat,s.lng,o.lat,o.lng),out.get(o.id)])
   .sort((p,q)=>p[0]-q[0]).slice(0,4).map(p=>p[1]);
  out.set(s.id,terrPalette29.find(c=>!near.includes(c))||terrPalette29[out.size%terrPalette29.length])
 }
 return out
}
function terrNearest29(sites,lat,lng){
 let a=null,b=null;
 for(const s of sites){
  const d=terrKm29(lat,lng,s.lat,s.lng);
  if(!a||d<a.d){b=a;a={s,d}}else if(!b||d<b.d)b={s,d}
 }
 return [a,b]
}
const terrKmText29=d=>(d<10?d.toFixed(1):Math.round(d).toString()).replace('.',',')+' км';
function terrTip29(lat,lng,sites){
 const [a,b]=terrNearest29(sites,lat,lng);
 if(!a)return '';
 const name=x=>esc(x.s.name||x.s.id)+(x.s.exact===false?' · GPS примерный':'');
 return '<b>'+name(a)+'</b> · '+terrKmText29(a.d)+(b?'<br>Следующая: '+name(b)+' · '+terrKmText29(b.d):'')
}
function atlasTerritory29(map,sites){
 const pane=map.createPane('egox-terr');pane.style.zIndex='350';pane.style.pointerEvents='none';
 const renderer=L.canvas({pane:'egox-terr',padding:.15});
 const group=L.layerGroup().addTo(map),colours=terrColours29(sites);
 const tip=L.tooltip({className:'terrTip29',direction:'top',offset:[0,-10],opacity:1});
 let on=terrOn29(),hidden=false;
 function clear(){group.clearLayers();map.closeTooltip(tip)}
 function update(){
  clear();
  if(!on||hidden||!sites.length||map.getZoom()<5)return;
  const z=map.getZoom(),bounds=map.getBounds().pad(.08);
  let level=Math.min(20,Math.floor(z)+2),box;
  // Keep about 32 px diamonds, but never more than ~9 000 on screen.
  for(;level>0;level--){
   const pts=[bounds.getNorthWest(),bounds.getNorthEast(),bounds.getSouthWest(),bounds.getSouthEast()]
    .map(p=>diamondIndex14(Math.max(-85,Math.min(85,p.lat)),Math.max(-180,Math.min(179.999,p.lng)),level)).filter(Boolean);
   if(pts.length<4)return;
   box=[Math.min(...pts.map(p=>p[0]))-1,Math.max(...pts.map(p=>p[0]))+1,Math.min(...pts.map(p=>p[1]))-1,Math.max(...pts.map(p=>p[1]))+1];
   if((box[1]-box[0]+1)*(box[3]-box[2]+1)<=18000)break
  }
  for(let u=box[0];u<=box[1];u++)for(let v=box[2];v<=box[3];v++){
   const g=diamondGeometry14(level,u,v);
   if(!bounds.contains(g.center))continue;
   const [a]=terrNearest29(sites,g.center[0],g.center[1]);
   if(!a||a.d>150)continue;
   const c=colours.get(a.s.id),fill=a.d<2?.34:a.d<10?.26:a.d<40?.18:.1;
   L.polygon(g.ring,{renderer,interactive:false,weight:.6,color:c,opacity:.45,fillColor:c,fillOpacity:fill}).addTo(group)
  }
 }
 function hover(e){
  if(!on||hidden||!sites.length)return;
  const html=terrTip29(e.latlng.lat,e.latlng.lng,sites);
  if(!html)return;
  tip.setLatLng(e.latlng).setContent(html);
  if(!map.hasLayer(tip))tip.addTo(map)
 }
 map.on('mousemove',hover);map.on('click',hover);
 map.on('mouseout',()=>map.closeTooltip(tip));
 return {
  get on(){return on},
  toggle(){on=!on;terrRemember29(on);update();return on},
  hide(flag){hidden=flag;if(flag)clear()},
  update,
  destroy(){map.off('mousemove',hover);map.off('click',hover);clear()}
 }
}
