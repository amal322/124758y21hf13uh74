/* This editor emits coordinates only after a deliberate click or drag.
   Verification, the address and the final save belong to the location form. */
function startPicker(el,{lat=null,lng=null,city='',country='',onPick}={}){
  const valid=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
  const picker={coords:valid(lat,lng)?{lat,lng}:null};
  const atlas=mountAtlas(el,[],{city,country,picker});
  const map=atlas.map;
  let marker=null,disposed=false;
  const style=document.createElement('style');
  style.textContent=`
    .egx-atlas.egx-edit{cursor:crosshair;border-radius:10px;overflow:hidden}
    .egx-edit .leaflet-marker-icon.pin-edit{background:none;border:0;display:grid;place-items:center;cursor:grab;outline-offset:4px}
    .egx-edit .leaflet-marker-icon.pin-edit:active{cursor:grabbing}
    .egx-edit .pin-edit svg{display:block;filter:drop-shadow(0 2px 3px #0007)}
    .egx-edit .at-message{padding:6px 9px;bottom:28px}
    .egx-edit .at-zoom{bottom:28px}
    .egx-edit .leaflet-control-scale{margin-bottom:8px}
    .egx-edit .at-street .at-short{display:none}
    .egx-edit .at-bar .at-long{display:inline}
    .egx-edit.at-narrow .at-bar .at-long{display:none}
    .egx-edit.at-compact .at-top button span{display:inline}
    .egx-edit.at-narrow .at-top button span{display:none}
  `;
  el.appendChild(style);
  el.classList.add('egx-edit');
  const icon=L.divIcon({
    className:'pin-edit',iconSize:[34,41],iconAnchor:[17,39],
    html:'<svg viewBox="0 0 34 41" width="34" height="41" aria-hidden="true"><path d="M17 39C14 35 2 24 2 16a15 15 0 1 1 30 0c0 8-12 19-15 23Z" stroke="#fff" fill="#646bd6" stroke-width="2"/><circle cx="17" cy="16" r="5.5" fill="#fff"/></svg>'
  });
  function place(a,b,notify){
    if(disposed||!valid(a,b))return false;
    picker.coords={lat:a,lng:b};
    if(marker)marker.setLatLng([a,b]);
    else{
      marker=L.marker([a,b],{icon,draggable:true,autoPan:true,keyboard:true,title:'Перетащите метку на нужное здание'}).addTo(map);
      marker.getElement()?.setAttribute('aria-label','Перетащите метку на нужное здание');
      marker.on('dragend',()=>choose(marker.getLatLng()));
    }
    if(notify)onPick?.(a,b);
    return true;
  }
  function choose(point){
    if(disposed)return;
    const ll=point.wrap(),a=+ll.lat.toFixed(6),b=+ll.lng.toFixed(6);
    if(place(a,b,true)&&!disposed&&map.getZoom()<15)map.setView([a,b],17,{animate:false});
  }
  const chooseClick=e=>choose(e.latlng);
  map.on('click',chooseClick);
  if(picker.coords)place(lat,lng,false);
  return {
    show(a,b){
      if(disposed)return false;
      if(a==null&&b==null){picker.coords=null;marker?.remove();marker=null;return true}
      if(!place(a,b,false))return false;
      map.setView([a,b],Math.max(17,map.getZoom()),{animate:false});return true;
    },
    destroy(){
      if(disposed)return;
      disposed=true;map.off('click',chooseClick);marker?.remove();atlas.destroy();style.remove();
      el.classList.remove('egx-edit');
    }
  };
}

