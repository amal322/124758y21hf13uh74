/* EGOX 01 • Leaflet and world-atlas are bundled. Street tiles are requested only for the visible map. */
function mountAtlas(el, rows, opts = {}) {
  const accent = '#878cf6', colors = {green:'#57ca8e',yellow:'#e5b857',red:'#e27775',none:'#a8a9b2'};
  const words = {green:'Уже снимали',yellow:'Готовы к съёмке',red:'Недоступна',none:'Статус не задан'};
  const isPicker=Boolean(opts.picker), streetZoom=7;
  const valid = r => !!r && Number.isFinite(r.lat) && Number.isFinite(r.lng) && Math.abs(r.lat)<=90 && Math.abs(r.lng)<=180;
  const sites = rows.filter(valid), here = r => [r.lat, r.lng];
  const viewport=!isPicker&&opts.onViewport?atlasViewport14(sites,opts.onViewport,opts.locationFilter):null;
  const groupKey = r=>JSON.stringify([r.country,r.city]), cityGroups=new Map();
  for(const r of sites){
    const k=groupKey(r);
    if(!cityGroups.has(k))cityGroups.set(k,[]);
    cityGroups.get(k).push(r);
  }
  const cities=[...cityGroups.values()].sort((a,b)=>b.length-a.length||a[0].city.localeCompare(b[0].city,'ru'));
  const country = (opts.country || '').toUpperCase(), selected = new Set(rows.map(r=>r.country));
  if(country) selected.add(country);
  const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['ru'], {type:'region'}) : null;
  function countryName(code) {
    try { return regionNames?.of(code) || code; } catch {return code;}
  }
  const make = (tag,cls,txt) => {
    const v = document.createElement(tag);
    if(cls) v.className = cls;
    if(txt!==undefined) v.textContent = txt;
    return v;
  };
  const style = make('style');
  style.textContent = `
  .egx-atlas.leaflet-container{position:relative;isolation:isolate;background:#101011;color:#aaa;font:var(--type-caption) var(--type-family);letter-spacing:0;outline-offset:-2px;--at-edge:14px}
  .egx-atlas .leaflet-tile{max-width:none!important;max-height:none!important}
  .egx-atlas .leaflet-control-attribution{font:var(--type-micro)/1.5 var(--type-family);background:#101011eb;color:#abb0b9;padding:2px 7px;border-radius:5px 0 0 0}
  .egx-atlas .leaflet-control-attribution a{color:#d0d2d8;text-decoration:none}
  .egx-atlas .leaflet-control-attribution a:hover{text-decoration:underline}
  .egx-atlas .leaflet-control-scale{margin:0 0 12px var(--at-edge)}
  .egx-atlas .leaflet-control-scale-line{font:var(--type-micro)/1.4 var(--type-family);background:none;text-shadow:0 1px 3px #000;color:#b5b6bd;border-width:0 1px 1px;border-color:#8a8b92;text-align:center}
  .egx-atlas .at-bar{position:absolute;display:flex;white-space:nowrap;align-items:stretch;z-index:900;border:1px solid #ffffff18;background:#19191bf2;box-shadow:0 2px 8px #0002;border-radius:10px;overflow:hidden;backdrop-filter:blur(12px)}
  .egx-atlas .at-top{top:var(--at-edge);left:var(--at-edge)}
  .egx-atlas .at-street{top:var(--at-edge);right:var(--at-edge)}
  .egx-atlas .at-zoom{bottom:34px;right:var(--at-edge);flex-direction:column}
  .egx-atlas .at-bar button{display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer;min-width:33px;min-height:33px;flex:none;white-space:nowrap;margin:0;padding:0 10px;background:transparent;border:0;border-radius:0;color:#c8c9cf;font:500 var(--type-caption)/1.3 var(--type-family);box-shadow:none}
  .egx-atlas .at-bar button+button,.egx-atlas .at-bar button+a,.egx-atlas .at-bar select+button{border-left:1px solid #ffffff12}
  .egx-atlas .at-bar a{display:flex;align-items:center;gap:5px;font:500 var(--type-caption)/1.3 var(--type-family);color:#cccdd4;min-height:33px;padding:0 10px;text-decoration:none}
  .egx-atlas .at-bar a:hover{background:#ffffff0f;color:white}
  .egx-atlas .at-bar select{max-width:152px;background:#19191b;color:#ebebf0;min-width:0;cursor:pointer;border:0;font:500 var(--type-caption)/1.3 var(--type-family);padding:0 2px 0 10px;border-right:4px solid transparent}
  .egx-atlas .at-bar select:hover,.egx-atlas .at-bar select:focus{background:#222226}
  .egx-atlas .at-bar option{background:#1d1d21;color:#dfdfec}
  .egx-atlas .at-message button{display:inline;color:#b8bcff;pointer-events:auto;font:500 var(--type-micro)/1.45 var(--type-family);margin-left:5px}
  .egx-atlas .at-message button:hover{text-decoration:underline}
  .egx-atlas .at-message a{pointer-events:auto;color:#c5c9ff}
  .egx-atlas .at-leader{position:absolute;border-top:1px solid #cfcfdeaa;pointer-events:none;transform-origin:left center}
  .egx-atlas .at-leader:before{content:"";position:absolute;left:-3px;top:-3px;width:6px;height:6px;border:1px solid #171718;border-radius:50%;background:var(--true-pin,#d8d9da);box-sizing:border-box}
  .egx-atlas .leaflet-tile:not(.leaflet-tile-loaded),.egx-atlas .leaflet-tile.at-broken{visibility:hidden}
  .egx-atlas:not(.at-light) .leaflet-tile-pane .at-osm .leaflet-tile{filter:invert(1) hue-rotate(180deg) saturate(.35) brightness(1.62) contrast(.92)}
  .egx-atlas .at-marker.at-single .at-pin{width:15px;height:15px;box-shadow:0 1px 5px #000a,0 0 0 2px #1b1b1d55}
  .egx-atlas .at-pin.at-rough:after{opacity:.95}
  .egx-atlas .at-marker.at-single .at-pin.at-rough:after{inset:-5px;border-color:#caced6aa}
  .egx-atlas.at-light .at-marker .at-pin.at-rough:after{border-color:#16161699}
  .egx-atlas.at-light .at-leader{border-color:#242428aa}
  .egx-atlas.at-light .at-focused{box-shadow:0 0 0 8px #17171acc!important}
  .egx-atlas.at-light .at-text.at-place{background:#1b1b1fee}
  .egx-atlas .at-bar .at-short{display:none}
  .egx-atlas.at-compact .at-bar .at-short{display:inline}
  .egx-atlas.at-compact .at-bar .at-long,.egx-atlas.at-compact .at-top button span{display:none}
  .egx-atlas.at-compact .at-bar select{max-width:124px}
  .egx-atlas.at-narrow .at-street .at-short{display:none}
  .egx-atlas.at-narrow .at-bar select{max-width:min(111px,34vw)}
  .egx-atlas.at-narrow .at-bar button,.egx-atlas.at-narrow .at-bar a{padding:0 7px;min-width:30px}
  .egx-atlas.at-xs .at-street{top:53px}
  .egx-atlas.at-xs .at-zoom{bottom:26px}
  .egx-atlas.at-xs .leaflet-control-scale{display:none}
  .egx-atlas.at-xs .leaflet-control-attribution{font-size:var(--type-micro)}
  .egx-atlas.at-light .at-text.at-place{text-shadow:none}
  .egx-atlas .at-zoom button{padding:0}
  .egx-atlas .at-zoom button+button{border:0;border-top:1px solid #ffffff12}
  .egx-atlas .at-bar button:hover{background:#ffffff0f;color:#fff}
  .egx-atlas .at-bar button[aria-pressed=true]{background:#878cf621;color:#b7baff}
  .egx-atlas .at-bar button:disabled{opacity:.34;cursor:default}
  .egx-atlas button:focus-visible,.egx-atlas .at-marker:focus-visible{outline:2px solid #bbbfff;outline-offset:-2px}
  .egx-atlas .at-marker{border:none;background:transparent;display:grid;place-items:center}
  .egx-atlas .at-pin{display:grid;place-items:center;position:relative;border-radius:50%;width:14px;height:14px;border:2px solid #18191c;background:var(--at-color);box-shadow:0 1px 6px #0008,0 0 0 4px color-mix(in srgb,var(--at-color) 19%,transparent);transition:transform .15s ease}
  .egx-atlas .at-many{width:32px;height:32px;background:#7379df;border:1.5px solid #aeb3ff;box-shadow:0 1px 8px #0005,0 0 0 5px #878cf629;color:#fff;font:600 var(--type-body)/1 var(--type-family);letter-spacing:-.2px}
  .egx-atlas .at-marker:hover .at-pin,.egx-atlas .at-marker:focus-visible .at-pin{transform:scale(1.13)}
  .egx-atlas .at-pin.at-rough:after{content:"";position:absolute;inset:-6px;border:1px dashed #cfd1dd80;border-radius:50%}
  .egx-atlas .at-focused{outline:2px solid white;outline-offset:4px}
  .egx-atlas .at-text{position:absolute;pointer-events:none;line-height:1.25;font-weight:450;white-space:nowrap;text-shadow:0 1px 3px #111,0 0 3px #1118;transform:translate(-50%,-50%);color:#a4a6ae;font-size:var(--type-micro)}
  .egx-atlas .at-text.at-state{font-size:var(--type-micro);color:#858791;letter-spacing:1px;text-transform:uppercase}
  .egx-atlas .at-text.at-territory{font-size:var(--type-micro);font-weight:550;color:#bbbded;letter-spacing:.7px;text-transform:uppercase}
  .egx-atlas .at-text.at-town{font-size:var(--type-micro);color:#aaacb5}
  .egx-atlas .at-text.at-town:before{content:"";display:inline-block;width:4px;height:4px;border-radius:50%;background:#80828d;vertical-align:middle;margin-right:5px}
  .egx-atlas .at-text.at-place{pointer-events:auto;cursor:pointer;font-size:var(--type-micro);font-weight:530;color:#f1f1f5;letter-spacing:-.1px;padding:3px 5px;border-radius:4px;background:#17171ad6;box-shadow:0 1px 3px #15151838}
  .egx-atlas .at-names{position:absolute;pointer-events:none;inset:0;z-index:430}
  .egx-atlas .at-text.at-place:hover{background:#393a44;color:white}
  .egx-atlas .at-message{position:absolute;bottom:34px;left:50%;transform:translateX(-50%);text-align:center;z-index:800;background:#1b1b1ef2;border:1px solid #ffffff15;padding:7px 12px;border-radius:10px;color:#c9cbd4;font-size:var(--type-micro);line-height:1.45;pointer-events:none;max-width:calc(100% - 120px);width:max-content}
  .egx-atlas .at-message:empty{display:none}
  .egx-atlas.at-narrow{--at-edge:8px}
  .egx-atlas.at-narrow .at-street button span,.egx-atlas.at-narrow .at-top button span{display:none}
  .egx-atlas.at-narrow .at-message{max-width:calc(100% - 76px);bottom:48px;left:8px;transform:none}
  `;
  el.classList.add('egx-atlas');
  el.appendChild(style);
  // Build projected country polygons once, even if a filter remounts the map.
  if(!mountAtlas.geometry) {
    const lookup=new Map((`004AF 008AL 010AQ 012DZ 016AS 020AD 024AO 028AG 031AZ 032AR 036AU 040AT 044BS 048BH 050BD 051AM 052BB 056BE 060BM 064BT 068BO 070BA 072BW 074BV 076BR 084BZ 086IO 090SB 092VG 096BN 100BG 104MM 108BI 112BY 116KH 120CM 124CA 132CV 136KY 140CF 144LK 148TD 152CL 156CN 158TW 162CX 166CC 170CO 174KM 175YT 178CG 180CD 184CK 188CR 191HR 192CU 196CY 203CZ 204BJ 208DK 212DM 214DO 218EC 222SV 226GQ 231ET 232ER 233EE 234FO 238FK 239GS 242FJ 246FI 248AX 250FR 254GF 258PF 260TF 262DJ 266GA 268GE 270GM 275PS 276DE 288GH 292GI 296KI 300GR 304GL 308GD 312GP 316GU 320GT 324GN 328GY 332HT 334HM 336VA 340HN 344HK 348HU 352IS 356IN 360ID 364IR 368IQ 372IE 376IL 380IT 384CI 388JM 392JP 398KZ 400JO 404KE 408KP 410KR 414KW 417KG 418LA 422LB 426LS 428LV 430LR 434LY 438LI 440LT 442LU 446MO 450MG 454MW 458MY 462MV 466ML 470MT 474MQ 478MR 480MU 484MX 492MC 496MN 498MD 499ME 500MS 504MA 508MZ 512OM 516NA 520NR 524NP 528NL 531CW 533AW 534SX 535BQ 540NC 548VU 554NZ 558NI 562NE 566NG 570NU 574NF 578NO 580MP 581UM 583FM 584MH 585PW 586PK 591PA 598PG 600PY 604PE 608PH 612PN 616PL 620PT 624GW 626TL 630PR 634QA 638RE 642RO 643RU 646RW 652BL 654SH 659KN 660AI 662LC 663MF 666PM 670VC 674SM 678ST 682SA 686SN 688RS 690SC 694SL 702SG 703SK 704VN 705SI 706SO 710ZA 716ZW 724ES 728SS 729SD 732EH 740SR 744SJ 748SZ 752SE 756CH 760SY 762TJ 764TH 768TG 772TK 776TO 780TT 784AE 788TN 792TR 795TM 796TC 798TV 800UG 804UA 807MK 818EG 826GB 831GG 832JE 833IM 834TZ 840US 850VI 854BF 858UY 860UZ 862VE 876WF 882WS 887YE 894ZM`).split(' ').map(s=>[s.slice(0,3),s.slice(3)]));
    const parts=[], regions=new Map();
    const geo=topojson.feature(WORLD,WORLD.objects.countries);
    for(const f of geo.features){
      if(!f.geometry)continue;
      const k=lookup.get(f.id);
      const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
      for(const poly of polys) {
        // Keep coastlines crossing the date line continuous on both edges of the projection.
        const rings=poly.map(ring=>{
          let prev=ring[0][0],off=0;
          return ring.map(([x,y])=>{
            if(k!=='AQ'){
              if(x-prev<-180)off+=360;
              if(x-prev>180)off-=360;
            }
            prev=x;
            return [x+off,y];
          })
        });
        const west=rings[0].some(([x])=>x < -180),east=rings[0].some(([x])=>x > 180);
        for(const shift of [0,...(west?[360]:[]),...(east?[-360]:[])]){
          const path=new Path2D();
          let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
          for(const ring of rings){
            let first=true;
            for(const [lon,lat] of ring){
              const {x,y}=L.CRS.EPSG3857.latLngToPoint(L.latLng(lat,lon+shift),0);
              minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
              if(first)path.moveTo(x,y);else path.lineTo(x,y);
              first=false;
            }
            path.closePath();
          }
          const size=(maxX-minX)*(maxY-minY);
          const part={path,k,minX,minY,maxX,maxY,size};
          parts.push(part);
          if(!shift&&k&&(!regions.has(k)||regions.get(k).size<size)) regions.set(k,part);
        }
      }
    }
    // Pick inland label anchors. Avoid placing long names on neighbouring territories or the sea.
    const test=make('canvas').getContext('2d'), labels=[];
    const fromPoint=(x,y)=>L.CRS.EPSG3857.pointToLatLng(L.point(x,y),0);
    for(const p of regions.values()){
      const {k,minX,maxX,minY,maxY,path,size}=p;
      const w=maxX-minX,h=maxY-minY;
      p.bounds=L.latLngBounds(fromPoint(minX,maxY),fromPoint(maxX,minY));
      let center;
      for(const [u,v] of [[.5,.5],[.37,.5],[.63,.5],[.5,.37],[.5,.63],[.35,.35],[.65,.65],[.35,.65],[.65,.35]]){
        const x=minX+u*w, y=minY+v*h;
        if(test.isPointInPath(path,x,y,'evenodd')){center=fromPoint(x,y);break;}
      }
      if(center && k!=='AQ') labels.push({k,name:countryName(k),center,w,h,size});
    }
    mountAtlas.geometry={parts,regions,lookup,labels:labels.sort((a,b)=>b.size-a.size)};
  }
  const {parts,regions,labels}=mountAtlas.geometry;
  const map=L.map(el,{zoomControl:false,attributionControl:false,minZoom:isPicker?0:2.5,maxZoom:20,zoomSnap:.25,zoomDelta:1,doubleClickZoom:!isPicker,
    wheelPxPerZoomLevel:92,worldCopyJump:false,maxBounds:[[-85.051129,-180],[85.051129,180]],maxBoundsViscosity:.88,
    fadeAnimation:false,zoomAnimation:false,markerZoomAnimation:false,boxZoom:true});
  const names=map.createPane('egox-names');
  names.classList.add('at-names');
  const layer=L.layerGroup().addTo(map);
  const terr=!isPicker&&typeof atlasTerritory29==='function'&&sites.length?atlasTerritory29(map,sites):null;
  const tiles=L.gridLayer({tileSize:256,noWrap:true,keepBuffer:1,attribution:'Natural Earth'});
  // Only the low-resolution background is drawn here. See egoxStreets for the OSM underlay.
  tiles.createTile=({x,y,z})=>{
    const cn=make('canvas'), px=Math.min(2,window.devicePixelRatio||1),scale=2**z;
    cn.width=cn.height=Math.round(256*px);
    const g=cn.getContext('2d'),left=x*256/scale,top=y*256/scale,side=256/scale;
    g.scale(px,px);g.fillStyle='#101011';g.fillRect(0,0,256,256);
    g.lineJoin='round';g.lineCap='round';
    g.save();g.scale(scale,scale);g.translate(-left,-top);
    for(const p of parts) {
      if(p.minX>left+side||p.maxX<left||p.minY>top+side||p.maxY<top||p.size*scale*scale<.26)continue;
      const active=selected.has(p.k);
      g.fillStyle=active&&z<9?'#2c2e40':'#222326';g.fill(p.path,'evenodd');
      g.strokeStyle='#404045';g.lineWidth=(z<3?.52:.82)/scale;g.stroke(p.path);
    }
    for(const p of parts) {
      if((!selected.has(p.k)&&!(p.k==='PL'&&!country))||p.minX>left+side||p.maxX<left||p.minY>top+side||p.maxY<top)continue;
      g.strokeStyle=selected.has(p.k)?'#777cd2':'#68697f';g.lineWidth=(z<3?1:1.35)/scale;g.stroke(p.path);
    }
    g.restore();
    for(let x=8;x<256;x+=16)for(let y=8;y<256;y+=16){
      g.fillStyle=z>=9?'#ffffff14':'#ffffff06';g.fillRect(x,y,1,1);
    }
    g.strokeStyle=z>=9?'#ffffff08':'#ffffff06';g.lineWidth=1;
    g.beginPath();
    for(let q=.5;q<256;q+=128){g.moveTo(q,0);g.lineTo(q,256);g.moveTo(0,q);g.lineTo(256,q)}
    g.stroke();
    return cn;
  };
  tiles.addTo(map);
  L.control.attribution({prefix:false}).addTo(map);
  const scaleControl=L.control.scale({position:'bottomleft',imperial:false,maxWidth:90});
  scaleControl._updateMetric=function(m){
    const meters=this._getRoundNum(m);
    this._updateScale(this._mScale,meters>=1000?(meters/1000)+' км':meters+' м',meters/m);
  };
  scaleControl.addTo(map);
  let globe=null,globePos=opts.globe||null,manualWorld=false;
  // Defer the two mesh decodes until the browser is idle, so the first trip starts promptly.
  if(!isPicker&&typeof window.requestIdleCallback==='function'&&!createGlobe.preloading6){
    createGlobe.preloading6=true;
    window.requestIdleCallback(()=>{prepareEarth6(true);
      window.requestIdleCallback(()=>prepareEarth6(false),{timeout:3500})
    },{timeout:2200})
  }
  let disposed=false,focus=opts.focus || '',online=null,streetError=false,initial=true;
  let loadingTimer=null,slow=false,light=isPicker,cityKey='',partial=false,streetFrame=0;
  const pane=make('div','at-message');pane.setAttribute('role','status');el.appendChild(pane);
  L.DomEvent.disableClickPropagation(pane);
  function osmURL(){
    const target=sites.find(s=>s.id===focus);
    const c=map.getCenter(), z=Math.min(19, Math.max(1,Math.round(map.getZoom())));
    const q=target?.exact && map.getBounds().contains(here(target))?'?mlat='+target.lat+'&mlon='+target.lng:'';
    return 'https://www.openstreetmap.org/'+q+'#map='+z+'/'+c.lat.toFixed(6)+'/'+c.lng.toFixed(6);
  }
  function message(){
    if(disposed||map.getZoom()===undefined)return;
    const z=map.getZoom(), target=sites.find(s=>s.id===focus);
    let text='';
    const err=streetError&&z>=streetZoom,limited=partial&&z>=streetZoom;
    pane.classList.toggle('worldHint6',!!globe?.active&&sites.length===rows.length&&sites.length>0);
    if(globe?.active){
      pane.textContent=!rows.length?'По выбранным условиям нет локаций':!sites.length?'Нет координат для показа':sites.length<rows.length?'Без координат · '+(rows.length-sites.length):'Вращайте глобус · Нажмите на метку страны';
      return;
    }
    if(err)text='Нет карты улиц для этой области.';
    else if(slow&&z>=streetZoom)text='Загружаем улицы…';
    else if(isPicker) text='';
    else if(!rows.length)text=country&&!opts.city?'В этой стране пока нет локаций':'По выбранным условиям нет локаций';
    else if(!sites.length)text='У выбранных локаций нет координат';
    else if(target&&!target.exact)text='Координаты приблизительные.';
    else if(sites.some(s=>!s.exact))text='Пунктиром отмечены примерные координаты';
    else if(sites.length<rows.length)text='Без координат — '+(rows.length-sites.length);
    if(limited&&!err)text=target&&!target.exact?'Карта офлайн · GPS примерный':'Карта загружена частично';
    pane.textContent=text;
    if(err||limited){
      const retry=make('button','','Обновить');retry.type='button';
      retry.addEventListener('click',reloadStreets);pane.append(retry);
    }
    if(target&&!target.exact&&opts.pick){
      const pick=make('button','','Уточнить GPS');pick.type='button';
      pick.addEventListener('click',()=>opts.pick(target.id));pane.append(pick);
    }
  }
  const bar=cls=>{
    const d=make('div','at-bar '+cls);
    el.appendChild(d);L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);return d;
  };
  function button(parent,icon,title,label,act){
    const b=make('button');b.type='button';b.title=title;b.setAttribute('aria-label',title);
    b.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg>';
    if(label)b.appendChild(make('span','',label));
    b.addEventListener('click',act);parent.appendChild(b);return b;
  }
  const viewBar=bar('at-top'),zBar=bar('at-zoom');
  const citySelect=make('select');
  citySelect.setAttribute('aria-label','Город на карте');
  citySelect.title='Перейти к городу';
  citySelect.append(new Option('Все города',''));
  for(const g of cities){
    const {city,country:cc}=g[0], dupe=cities.some(c=>c!==g&&c[0].city===city);
    citySelect.append(new Option(city+(dupe?' · '+cc:''),groupKey(g[0])));
  }
  if(cities.length&&!isPicker)viewBar.append(citySelect);
  citySelect.addEventListener('change',()=>{
    const group=cityGroups.get(citySelect.value);
    if(group)cityFrame(group);else fit();
  });
  const worldButton=button(viewBar,'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>','Показать весь мир','Мир',world);
  const fitButton=button(viewBar,'<path d="M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4m-6 0H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="3"/>',isPicker?'Вернуться к метке':'Уместить все выбранные локации',isPicker?'К метке':'Все точки',fit);
  const terrButton=terr?button(viewBar,'<path d="M12 2 22 12 12 22 2 12Z"/><path d="M12 7.5 16.5 12 12 16.5 7.5 12Z"/>','Территории: какая точка ближе','Территории',()=>terrButton.setAttribute('aria-pressed',String(terr.toggle()))):null;
  if(terrButton)terrButton.setAttribute('aria-pressed',String(terr.on));
  const plus=button(zBar,'<path d="M5 12h14M12 5v14"/>','Приблизить','',()=>globe?.active?globe.zoom():map.zoomIn());
  const minus=button(zBar,'<path d="M5 12h14"/>','Отдалить','',()=>map.zoomOut());
  const streetBar=bar('at-street');
  const streetBtn=button(streetBar,'<path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>','Сменить стиль карты','',()=>{ light=!light;loadStreets() });
  const osmLink=make('a');
  osmLink.href='https://www.openstreetmap.org/';osmLink.target='_blank';osmLink.rel='noopener noreferrer';
  osmLink.title='Открыть это место в OpenStreetMap';
  osmLink.setAttribute('aria-label',osmLink.title);
  osmLink.innerHTML='<span class="at-long">OpenStreetMap</span><span class="at-short">OSM</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>';
  streetBar.append(osmLink);
  function checkStreets(){
    if(disposed||streetFrame||!online)return;
    streetFrame=requestAnimationFrame(()=>{
      streetFrame=0;
      if(disposed||!online)return;
      // Count only tiles that still belong to this zoom and viewport. Old
      // requests must not blank a new view, or leave an obsolete alert behind.
      const current=Object.values(online._tiles||{}).filter(t=>t.current&&t.coords.z===online._tileZoom);
      const failed=current.filter(t=>t.el.classList.contains('at-broken')).length;
      const local=current.some(t=>t.el.dataset.from==='offline');
      const err=!!current.length&&current.length===failed;
      const limited=!err&&(local||failed>0)&&current.some(t=>t.el.dataset.from);
      if(streetError!==err||partial!==limited){streetError=err;partial=limited;redraw()}else message();
    });
  }
  function reloadStreets(){
    if(disposed||!online||map.getZoom()<streetZoom)return;
    clearTimeout(loadingTimer);streetError=partial=slow=false;
    online.redraw();message();
  }
  function loadStreets(){
    if(disposed)return;
    el.classList.toggle('at-light',light);
    streetBtn.title=light?'Тёмная карта улиц':'Светлая карта улиц';
    streetBtn.setAttribute('aria-label',streetBtn.title);
    if(online){redraw();return}
    clearTimeout(loadingTimer);streetError=partial=slow=false;
    const current=online=egoxStreets();
    current.on('loading',()=>{
      if(disposed||current!==online)return;
      clearTimeout(loadingTimer);streetError=partial=slow=false;
      loadingTimer=setTimeout(()=>{if(!disposed&&online===current){slow=true;message()}},2400);
    });
    current.on('streetstate tileerror tileunload tileload',checkStreets);
    current.on('load',()=>{
      if(disposed||current!==online)return;
      clearTimeout(loadingTimer);slow=false;
      checkStreets();
    });
    window.addEventListener('online',reloadStreets);
    online.addTo(map);redraw();
  }
  const towns=[
    ['Ташкент',41.3111,69.2797,5],['Самарканд',39.6545,66.9597,5],['Бухара',39.7747,64.4286,5.5],
    ['Ургут',39.4022,67.2431,7.5],['Фергана',40.3864,71.7843,6],['Нукус',42.4531,59.6103,5.25],
    ['Андижан',40.7821,72.3442,6.5],['Навои',40.1039,65.3688,6.25],['Джизак',40.1158,67.8422,6.75],
    ['Ургенч',41.55,60.63,6.25],['Карши',38.86,65.79,6],['Термез',37.23,67.28,6.25],
    ['Алматы',43.24,76.89,5],['Астана',51.1694,71.4491,5],['Бишкек',42.875,74.57,6],
    ['Душанбе',38.56,68.78,5.5],['Ашхабад',37.96,58.33,5.25],['Кабул',34.53,69.18,5.75],
    ['Варшава',52.2297,21.0122,5],['Краков',50.0614,19.9372,5.5],['Гданьск',54.35,18.65,5.5],
    ['Вроцлав',51.11,17.03,6],['Познань',52.4,16.93,6.5],['Лодзь',51.77,19.46,7],
    ['Люблин',51.25,22.57,7],['Катовице',50.26,19.02,7],['Щецин',53.43,14.55,6.75],
    ['Рига',56.95,24.1,6],['Вильнюс',54.69,25.28,6],['Минск',53.9,27.56,6],['Киев',50.45,30.52,5.25],
    ['Берлин',52.52,13.405,5],['Прага',50.08,14.43,5.5],['Вена',48.21,16.37,5.5],
    ['Москва',55.75,37.62,5],['Санкт-Петербург',59.94,30.32,5],['Стамбул',41.008,28.979,5.25],
    ['Баку',40.41,49.87,5.5],['Тбилиси',41.72,44.79,6],['Тегеран',35.69,51.39,5.5]
  ];
  function fitBox(bounds,cap){
    if(disposed||!bounds?.isValid())return;
    const size=map.getSize();
    const pad=[Math.min(68,size.x*.14),Math.min(75,size.y*.2)];
    map.fitBounds(bounds,{padding:pad,maxZoom:cap,animate:false});
  }
  function resetFocus(notify=false){
    manualWorld=false;
    focus='';cityKey='';citySelect.value='';
    if(notify&&!initial)opts.onReset?.();
  }
  function world(){
    if(disposed||globe?.active)return;
    resetFocus(true);
    if(isPicker){map.fitBounds([[-57,-180],[78,180]],{padding:[0,0],animate:false});return}
    const c=map.getZoom()===undefined?null:map.getCenter();
    const far=c&&(Math.abs(c.lng-48)>46||Math.abs(c.lat-27)>32);
    const target=globePos||(far?{lat:c.lat,lon:c.lng}:{lat:27,lon:48});
    globePos=target;
    // Keep the last street frame in place under the sphere until it becomes opaque.
    // A synthetic switch to zoom 1 would flash a flat world before the globe appears.
    manualWorld=true;
    if(!c)map.setView([target.lat,target.lon],2.5,{animate:false});
    redraw()
  }
  function knownTown(){
    let v=(opts.city||'').trim().toLowerCase();
    const aliases={tashkent:'ташкент',toshkent:'ташкент',samarkand:'самарканд',samarqand:'самарканд',urgut:'ургут',warsaw:'варшава',warszawa:'варшава',krakow:'краков','kraków':'краков',gdansk:'гданьск','gdańsk':'гданьск',wroclaw:'вроцлав','wrocław':'вроцлав',poznan:'познань','poznań':'познань'};
    if(Object.hasOwn(aliases,v))v=aliases[v];
    return towns.find(t=>t[0].toLowerCase()===v);
  }
  function fit(){
    if(disposed)return;
    resetFocus(true);
    const pin=opts.picker?.coords;
    if(isPicker&&valid(pin)){map.setView(here(pin),17,{animate:false});return}
    const b=L.latLngBounds(sites.map(here)), town=knownTown();
    if(!b.isValid()&&town){map.setView([town[1],town[2]],13,{animate:false});return}
    if(!b.isValid()&&country&&regions.has(country))b.extend(regions.get(country).bounds);
    if(!b.isValid())return world();
    if(sites.length&&cities.length===1)citySelect.value=cityKey=groupKey(sites[0]);
    fitBox(b,sites.length?17:9);
    redraw();
  }
  function cityFrame(rows){
    if(disposed||!rows?.length)return;
    resetFocus(true);
    citySelect.value=cityKey=groupKey(rows[0]);
    opts.onCity?.(rows[0]);
    fitBox(L.latLngBounds(rows.map(here)),17);
    redraw();
  }
  function show(id){
    if(disposed)return false;
    const item=sites.find(r=>r.id===id);if(!item)return false;
    manualWorld=false;focus=id;citySelect.value=cityKey=groupKey(item);
    opts.onCity?.(item);
    map.setView(here(item),Math.max(map.getZoom()||0,17),{animate:false});
    redraw();
    return true;
  }
  function blur(){
    if(disposed||!focus)return;
    focus='';redraw();
  }
  function getCamera(){
    if(disposed||isPicker||globe?.active||!(map.getZoom()>2.5))return null;
    const {lat,lng}=map.getCenter();
    return {lat,lng,z:map.getZoom(),focus,cityKey,light};
  }
  function initialFrame(){
    const cam=opts.camera, previousCity=cityGroups.get(cam?.cityKey)?.[0];
    const sameCity=!opts.city||!cam?.cityKey||(previousCity?.city===opts.city&&(!country||previousCity.country===country));
    if(!isPicker&&!opts.globe&&valid(cam)&&Number.isFinite(cam.z)&&cam.z>2.5&&cam.z<=map.getMaxZoom()
       &&sameCity&&(!opts.focus||opts.focus===cam.focus)){
      light=cam.light===true;
      if(previousCity){citySelect.value=cityKey=cam.cityKey;opts.onCity?.(previousCity)}
      map.setView(here(cam),cam.z,{animate:false});
      redraw();return;
    }
    if(opts.focus&&show(opts.focus))return;
    if(!isPicker&&opts.globe){world();return}
    if(!isPicker&&opts.fitAll&&cities.length>1){fit();return}
    const group=cities.find(c=>c[0].city===opts.city&&(!country||c[0].country===country))||cities[0];
    if(group){cityFrame(group);return}
    fit();
  }
  // Merge nearby projected points without changing their stored coordinates.
  function clusters() {
    const items=sites.map(s=>({s,p:map.latLngToContainerPoint(here(s))})).sort((a,b)=>a.p.x-b.p.x||a.p.y-b.p.y);
    const packed=[];
    const reach=map.getZoom()<5?37:map.getZoom()<10?40:items.length>150?18:1.5;
    for(const {s,p} of items) {
      let nearest,dist=reach;
      for(const g of packed) {
        if(Math.abs(p.x-g.x)>reach)continue;
        const d=Math.hypot(g.x-p.x,g.y-p.y);
        if(d<dist){nearest=g;dist=d;}
      }
      if(!nearest)packed.push({x:p.x,y:p.y,list:[s]});
      else{
        nearest.list.push(s);
        nearest.x+=(p.x-nearest.x)/nearest.list.length;
        nearest.y+=(p.y-nearest.y)/nearest.list.length;
      }
    }
    for(let i=0;i<packed.length;i++){
      const g=packed[i];
      for(let j=i+1;j<packed.length;j++){
        const h=packed[j];if(h.x-g.x>reach*2)break;
        if(Math.hypot(h.x-g.x,h.y-g.y)>=reach)continue;
        const w=h.list.length/(g.list.length+h.list.length);
        g.x+=(h.x-g.x)*w;g.y+=(h.y-g.y)*w;
        g.list.push(...h.list);packed.splice(j--,1);
      }
    }
    // Individually selectable pins at city zoom. A short line connects displaced icons
    // to their true coordinates; the underlying coordinates and routing never move.
    if(map.getZoom()>=10&&items.length<=150){
      const placed=[];
      const sorted=packed.slice().sort((a,b)=>Number(b.list.some(s=>s.id===focus))-Number(a.list.some(s=>s.id===focus)));
      for(const g of sorted){
        const radius=g.list.length>1?21:12;
        const clear=(x,y)=>placed.every(o=>Math.hypot(o.x-x,o.y-y)>=o.radius+radius);
        if(!clear(g.x,g.y)){
          const ox=g.x,oy=g.y;
          choose:for(let d=12;d<=80;d+=6)for(let i=0;i<16;i++){
            const angle=i*Math.PI/8;
            const px=ox+Math.round(d*Math.cos(angle)),py=oy+Math.round(d*Math.sin(angle));
            if(!clear(px,py))continue;
            g.x=px;g.y=py;g.lead={x:ox,y:oy};break choose;
          }
        }
        placed.push({x:g.x,y:g.y,radius});
      }
    }
    return packed;
  }
  function useGroup(g,anchor) {
    const ids=g.list.map(s=>s.id);
    const b=L.latLngBounds(g.list.map(here)), same=b.getNorthEast().equals(b.getSouthWest());
    resetFocus();
    const prev=map.getZoom();
    if(!same&&prev<map.getMaxZoom()){
      fitBox(b,Math.min(map.getMaxZoom(),prev+5));
      if(map.getZoom()<=prev)map.setView(anchor,Math.min(map.getMaxZoom(),prev+1),{animate:false});
    }
    if(same||prev>=map.getMaxZoom())redraw();
    opts.onGroup?.(ids,same||prev>=map.getMaxZoom());
  }
  function groupCaption(list,z) {
    if(list.length===1&&z>=9)return list[0].name;
    const cities=new Set(list.map(s=>s.city)), countries=new Set(list.map(s=>s.country));
    if(cities.size===1&&z>=4.75)return list[0].city;
    if(countries.size===1&&list[0].country)return countryName(list[0].country);
    return '';
  }
  function globeLink6(){
    if(globePos)osmLink.href='https://www.openstreetmap.org/#map=2/'+globePos.lat.toFixed(5)+'/'+globePos.lon.toFixed(5)
  }
  function showEarth(){
    if(!globe)globe=createGlobe(el,sites,colors,labels,opts.labels!==false,
      ls=>{
        if(ls.length===1){show(ls[0].id);opts.onSelect?.(ls[0].id);return}
        if(ls.every(l=>groupKey(l)===groupKey(ls[0]))){
          cityFrame(ls);
          if(ls.every(l=>l.lat===ls[0].lat&&l.lng===ls[0].lng))opts.onGroup?.(ls.map(l=>l.id));
        }
        else{resetFocus(true);fitBox(L.latLngBounds(ls.map(here)),12);if(map.getZoom()<=2.5)map.setView(here(ls[0]),4,{animate:false});opts.onGroup?.(ls.map(l=>l.id),false)}
      },
      point=>{resetFocus(true);map.setView([Math.max(-78,Math.min(78,point[1])),point[0]],4,{animate:false});},
      (point,visibleCountries)=>{
        globePos=point;opts.onGlobe?.(point);globeLink6();
        viewport?.update(2,true,l=>visibleCountries.has(l.country))
      },opts.summary
    );
    if(!globe.active){
      const c=map.getCenter();
      if(cityKey||focus){focus='';citySelect.value=cityKey='';opts.onReset?.()}
      const base=el.querySelector('.leaflet-map-pane');
      if(base){
        base.inert=true;
        const pivot=map.latLngToLayerPoint?.(c);
        if(pivot)base.style.transformOrigin=pivot.x+'px '+pivot.y+'px'
      }
      el.classList.add('onGlobe');worldButton.setAttribute('aria-pressed','true');
      globe.show(globePos||{lat:c.lat,lon:c.lng},!initial);
    }else globe.resize();
    globeLink6();streetBtn.hidden=true;streetBtn.style.display='none';
    minus.disabled=true;plus.disabled=false;
    message();
  }
  function redraw() {
    if(disposed || map.getZoom()===undefined)return;
    const z=map.getZoom(),size=map.getSize(),W=size.x,H=size.y;
    el.classList.toggle('at-compact',W<530);
    el.classList.toggle('at-narrow',W<376);
    el.classList.toggle('at-xs',W<282);
    osmLink.href=osmURL();
    if(cityKey&&cityGroups.has(cityKey)&&!cityGroups.get(cityKey).some(r=>map.getBounds().contains(here(r)))){citySelect.value=cityKey='';opts.onReset?.()}
    streetBtn.hidden=z<streetZoom;streetBtn.style.display=streetBtn.hidden?'none':'';
    if(focus&&!sites.some(r=>r.id===focus&&map.getBounds().contains(here(r))))focus='';
    plus.disabled=z>=map.getMaxZoom();minus.disabled=z<=map.getMinZoom();
    fitButton.disabled=!isPicker&&!sites.length&&!regions.has(country);
    if(!isPicker&&(manualWorld||z<=2.5)){terr?.hide(true);showEarth();return}
    if(!isPicker){
      if(globe?.active){
        const c=map.getCenter();globe.hide([c.lng,c.lat]);
        const base=el.querySelector('.leaflet-map-pane');if(base)base.inert=false
      }
      globePos=null;opts.onGlobe?.(null);
      el.classList.remove('onGlobe');worldButton.setAttribute('aria-pressed','false')
    }
    publishBounds();
    terr?.hide(false);terr?.update();
    layer.clearLayers();names.replaceChildren();
    message();
    const pending=[],printed=new Set(),bounds=[];
    const within=(x,y,pad=0)=>x>=-pad&&y>=-pad&&x<=W+pad&&y<=H+pad;
    const occupy=(x,y,w,h)=>bounds.push([x-w/2,y-h/2,x+w/2,y+h/2]);
    const left=viewBar.offsetWidth+18,right=streetBar.offsetWidth+18;
    occupy(left/2,32,left,58);occupy(W-right/2,W<282?69:32,right,58);occupy(W-30,H-58,65,116);
    if(pane.textContent)occupy(W/2,H-51,Math.min(W-40,365),38);
    function nameAt(text,cl,x,y,positions=[[0,0]],isTown=false,activate=null){
      if(!text||printed.has(text)||!within(x,y,30))return;
      const visible=text.length>31?text.slice(0,29)+'…':text;
      const width=visible.length*(cl==='at-state'||cl==='at-territory'?8:7.3)+10+(isTown?7:0);
      const h=20;
      for(const [dx,dy] of positions){
        const cx=x+dx,cy=y+dy;
        if(cx-width/2<5||cx+width/2>W-5||cy<10||cy>H-24)continue;
        if(bounds.some(r=>cx+width/2>=r[0]&&cx-width/2<=r[2]&&cy+h/2>=r[1]&&cy-h/2<=r[3]))continue;
        const pt=map.containerPointToLayerPoint([cx,cy]);
        const node=make('span','at-text '+cl,visible);
        if(activate){
          // The pin is the keyboard-accessible button. Its text extends the same hit area.
          node.setAttribute('aria-hidden','true');
          L.DomEvent.disableClickPropagation(node);
          node.addEventListener('click',ev=>{ev.stopPropagation();activate()});
        }
        node.style.left=Math.round(pt.x)+'px';node.style.top=Math.round(pt.y)+'px';names.appendChild(node);
        printed.add(text);occupy(cx,cy,width,h);
        return;
      }
    }
    for(const g of clusters()){
      if(!within(g.x,g.y,90))continue;
      const count=g.list.length,many=count>1,r=g.list[0],rough=g.list.some(r=>!r.exact);
      const target=g.list.find(r=>r.id===focus),anchor=many||g.lead?map.containerPointToLatLng([g.x,g.y]):L.latLng(r.lat,r.lng);
      if(g.lead){
        const p=map.containerPointToLayerPoint([g.lead.x,g.lead.y]),line=make('i','at-leader');
        line.style.setProperty('--true-pin',many?accent:colors[r.status]||colors.none);
        line.style.left=p.x+'px';line.style.top=p.y+'px';
        line.style.width=Math.hypot(g.y-g.lead.y,g.x-g.lead.x)+'px';
        line.style.transform='rotate('+Math.atan2(g.y-g.lead.y,g.x-g.lead.x)+'rad)';
        names.append(line);
      }
      const pin=make('span','at-pin'+(many?' at-many':'')+(rough?' at-rough':'')+(target?' at-focused':''),many?String(count):'');
      const shade=Object.hasOwn(colors,r.status)?colors[r.status]:colors.none;
      pin.style.setProperty('--at-color',many?accent:shade);
      if(count>=100){pin.style.fontSize='11px';pin.style.width='36px';pin.style.height='36px'}
      const marker=L.marker(anchor,{icon:L.divIcon({className:'at-marker'+(many?'':' at-single'),html:pin,iconSize:many?[38,38]:[24,24],iconAnchor:many?[19,19]:[12,12]}),
        keyboard:true,riseOnHover:true,zIndexOffset:target?1000:0}).addTo(layer);
      const label=target&&!many?target.name:groupCaption(g.list,z);
      const summary='Локаций — '+count;
      const act=()=>{if(!disposed){if(many)useGroup(g,anchor);else opts.onSelect?.(r.id)}};
      marker.on('click',act);
      const elem=marker.getElement();
      if(!many)elem.setAttribute('aria-description',[words[r.status]||words.none,rough?'Примерные координаты':''].filter(Boolean).join('. '));
      elem.setAttribute('aria-label',many?[label,summary,'Раскрыть группу'].filter(Boolean).join('. '):'Открыть локацию '+r.name);
      elem.addEventListener('keydown',ev=>{if(ev.key===' '||ev.key==='Enter'){ev.stopPropagation();ev.preventDefault();act()}});
      const rad=many?22:14;
      occupy(g.x,g.y,rad*2,rad*2);
      pending.push({g,txt:label,rad,target:!!target,act});
    }
    for(const {g,txt,rad,target,act} of pending.sort((a,b)=>+b.target-+a.target||b.g.list.length-a.g.list.length)){
      if(opts.labels===false&&!target||online&&g.list.length===1&&!focus&&z<9)continue;
      const span=Math.min(31,txt?.length||0)*3.7+rad+11;
      nameAt(txt,'at-place',g.x,g.y,[[0,-rad-14],[0,rad+14],[span,0],[-span,0]],false,act);
    }
    if(online&&z>=streetZoom&&!streetError&&(!partial||z>=12))return;
    for(const l of labels) {
      if(!selected.has(l.k)&&l.k!=='PL')continue;
      const p=map.latLngToContainerPoint(l.center);
      nameAt(l.name,'at-territory',p.x,p.y,[[0,0],[0,-22],[0,22]]);
    }
    if(z>=4.75&&!isPicker)for(const [name,lt,ln,min] of towns){
      if(z<min)continue;
      const p=map.latLngToContainerPoint([lt,ln]);
      nameAt(name,'at-town',p.x,p.y,[[name.length*3.65+6,0]],true);
    }
    for(const l of labels){
      if(selected.has(l.k)||l.w*2**z<l.name.length*7+18||l.h*2**z<30)continue;
      const p=map.latLngToContainerPoint(l.center);
      nameAt(l.name,'at-state',p.x,p.y);
    }
  }
  function publishBounds(){
    if(!viewport||disposed||manualWorld||globe?.active||map.getZoom()<=2.5)return;
    const bounds=map.getBounds();
    viewport.update(map.getZoom(),false,l=>bounds.contains(here(l)))
  }
  let viewFrame14=0;
  function pan14(){
    if(disposed||viewFrame14)return;
    viewFrame14=requestAnimationFrame(()=>{viewFrame14=0;publishBounds()})
  }
  initialFrame();
  initial=false;
  map.on('moveend',redraw);
  if(viewport)map.on('move',pan14);
  if(opts.onManualMove)map.on('movestart',opts.onManualMove);
  loadStreets();
  const resize=()=>{
    if(disposed||!el.clientWidth||!el.clientHeight)return;
    map.invalidateSize({pan:true,animate:false});
    redraw();
  };
  const watcher=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  watcher?.observe(el);
  if(!watcher)window.addEventListener('resize',resize);
  return {fit,show,blur,getCamera,getAnalysis:()=>viewport?.current()?.analysis,map:isPicker?map:undefined,destroy(){
    if(disposed)return;
    disposed=true;terr?.destroy();globe?.destroy();clearTimeout(loadingTimer);watcher?.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('online',reloadStreets);if(streetFrame)cancelAnimationFrame(streetFrame);
    if(viewFrame14)cancelAnimationFrame(viewFrame14);
    if(viewport)map.off('move',pan14);
    if(opts.onManualMove)map.off('movestart',opts.onManualMove);
    map.off('moveend',redraw);map.remove();
    style.remove();viewBar.remove();zBar.remove();streetBtn.parentElement?.remove();pane.remove();
    el.classList.remove('egx-atlas','at-narrow','at-compact','at-light','at-xs','onGlobe','globeCompact6');
  }};
}

