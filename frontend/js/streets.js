/* A local OSM extract can paint immediately. For these same visible XYZ tiles,
   replace it with a full map as soon as one of the live sources responds. */
function egoxStreets(){
  const hosted=/^https?:$/.test(location.protocol)&&window.origin!=='null';
  const layer=L.gridLayer({tileSize:256,minZoom:7,maxZoom:20,noWrap:true,zIndex:3,keepBuffer:0,updateWhenIdle:true,updateWhenZooming:false,className:'at-osm',
    attribution:'<a target="_blank" rel="noopener" href="https://openfreemap.org/">OpenFreeMap</a> · <a target="_blank" rel="noopener" href="https://openmaptiles.org/">© OpenMapTiles</a> · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'});
  const base='https://tiles.openfreemap.org',cache=egoxStreets.cache??=new Map(),pause=egoxStreets.pause??=new Map();
  const versa='https://tiles.versatiles.org/tiles/osm/{z}/{x}/{y}.pbf';
  async function read(url,isJSON=false){
    const host=new URL(url).hostname;
    if((pause.get(host)||0)>Date.now())throw Error('Source busy');
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),isJSON?4600:5800);
    try{
      const r=await fetch(url,{mode:'cors',credentials:'omit',signal:abort.signal});
      if(r.status===429){
        const raw=r.headers.get('Retry-After');
        const until=raw&&Number.isFinite(+raw)?Date.now()+Number(raw)*1000:Date.parse(raw);
        pause.set(host,Math.max(Date.now()+60000,until||0));
      }
      if(!r.ok)throw Error('Map HTTP '+r.status);
      if(isJSON)return await r.json();
      let bytes=await r.arrayBuffer();
      if(!bytes.byteLength)throw Error('Empty tile');
      // Some intermediaries remove the gzip header without inflating the PBF.
      if(new DataView(bytes).getUint16(0)===0x1f8b&&typeof DecompressionStream==='function'){
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes=await new Response(stream).arrayBuffer();
      }
      return bytes;
    }finally{clearTimeout(timer)}
  }
  function source(){
    if(!egoxStreets.info||Date.now()>egoxStreets.expires){
      egoxStreets.expires=Date.now()+1800000;
      egoxStreets.info=read(base+'/planet',true).then(cfg=>{
        const url=cfg?.tiles?.[0];
        if(typeof url!=='string'||!url.startsWith(base+'/')||!url.includes('{z}'))throw Error('OpenFreeMap TileJSON');
        return {url,max:Math.min(14,Number(cfg.maxzoom)||14)}
      }).catch(e=>{egoxStreets.info=null;throw e});
    }
    return egoxStreets.info;
  }
  // Normalize OpenMapTiles and Shortbread to the same rendering vocabulary.
  const short={land:'landcover',sites:'landuse',buildings:'building',water_polygons:'water',water_lines:'waterway',streets:'transportation',street_labels:'transportation_name',place_labels:'place',pois:'poi',addresses:'housenumber',boundaries:'boundary'};
  const kinds={steps:'path',cycleway:'path',pedestrian:'minor',footway:'path',bridleway:'path',road:'minor',motorway_link:'motorway',trunk_link:'trunk',primary_link:'primary',secondary_link:'secondary',tertiary_link:'tertiary',parking_aisle:'service',railway:'rail'};
  function decode(buf){
    const v=new window.VectorTile(new window.Pbf(new Uint8Array(buf))), result={};
    const included=new Set(['landcover','landuse','park','water','waterway','building','transportation','transportation_name','place','poi','housenumber','boundary']);
    for(const key of Object.keys(v.layers)){
      const k=short[key]||key,l=v.layers[key];if(!included.has(k))continue;
      const rows=result[k]??=[];
      for(let i=0;i<l.length;i++){
        const f=l.feature(i),b=f.bbox(),e=f.extent||4096,p=f.properties;
        if(short[key]){
          p.class=kinds[p.kind]||p.kind||p.class;
          if(p.bridge)p.brunnel='bridge';
          if(p.name_ru)p['name:ru']=p.name_ru;
        }
        rows.push({f,e,p,x:b[0]/e,y:b[1]/e,r:b[2]/e,b:b[3]/e});
      }
    }
    if(!Object.keys(result).length)throw Error('No map features');
    return result;
  }
  function tile(url,loader){
    if(cache.has(url)){const val=cache.get(url);cache.delete(url);cache.set(url,val);return val}
    const pending=loader().catch(e=>{if(cache.get(url)===pending)cache.delete(url);throw e});
    cache.set(url,pending);
    while(cache.size>32)cache.delete(cache.keys().next().value);
    return pending;
  }
  function draw(c,data,z,N,X,Y){
    const g=c.getContext('2d'),D=256,w=D*N,ox=D*X,oy=D*Y;
    g.scale(c.width/D,c.height/D);
    g.lineJoin='round';g.lineCap='round';g.fillStyle='#e3e6eb';g.fillRect(0,0,D,D);
    const rows=key=>(data[key]||[]).filter(o=>o.r*w>=ox-25&&o.b*w>=oy-25&&o.x*w<=ox+D+25&&o.y*w<=oy+D+25);
    function geom(o){
      const part=o.f.loadGeometry();
      for(const ring of part)for(const p of ring){p.x=p.x*w/o.e-ox;p.y=p.y*w/o.e-oy}
      return part;
    }
    function path(rings,closed=false){
      const p=new Path2D();
      for(const a of rings){if(!a.length)continue;p.moveTo(a[0].x,a[0].y);for(let i=1;i<a.length;i++)p.lineTo(a[i].x,a[i].y);if(closed)p.closePath()}
      return p;
    }
    function stroke(p,col,width){g.lineWidth=width;g.strokeStyle=col;g.stroke(p)}
    const land={wood:'#c8dfcd',forest:'#c8dfcd',grass:'#d8e8d9',grassland:'#d8e8d9',park:'#d1e7d6',garden:'#d0e3d2',cemetery:'#d6e2da',farmland:'#ebeae0',sand:'#eae4d3',industrial:'#e6e3e9',commercial:'#ece7e7',residential:'#e9eaed',hospital:'#f3e1e2',school:'#eeeadf',pitch:'#d8e3dc',agriculture:'#e9e9df',railway:'#e2e1e2',retail:'#ede6e5',university:'#ede9dc',parking:'#e1e2e5'};
    for(const key of ['landuse','landcover','park','water','waterway','building']){
      if(key==='building'&&z<14)continue;
      for(const o of rows(key)){
        if(key==='waterway'){stroke(path(geom(o)),'#a7d1eb',Math.max(1.2,(z-11)*.7));continue}
        const col=key==='building'?'#cdd0d5':key==='park'?'#d2e6d7':key==='water'?'#a8d1eb':land[o.p.class];
        if(!col||o.f.type!==3)continue;
        const shape=path(geom(o),true);g.fillStyle=col;g.fill(shape,'evenodd');
        if(key==='building'&&z>=16)stroke(shape,'#aaafb8',.75);
      }
    }
    if(z<13)for(const o of rows('boundary')){
      if(Number(o.p.admin_level)>4 || o.p.maritime)continue;
      g.setLineDash([5,4]);stroke(path(geom(o)),'#9694b5',1.35);g.setLineDash([]);
    }
    const order={path:0,track:0,service:1,minor:2,street:2,unclassified:2,residential:2,living_street:2,tertiary:3,secondary:4,primary:5,trunk:6,motorway:6};
    const roads=[],boost=Math.min(5,Math.pow(2,(z-14)*.38));
    for(const o of rows('transportation')){
      const type=o.p.class;
      if(o.f.type===3){if(z>14){g.fillStyle='#f9f9fa';g.fill(path(geom(o),true),'evenodd')}continue}
      if(['rail','transit'].includes(type)){
        const rail=path(geom(o));stroke(rail,'#a6a6ae',1.8);g.setLineDash([5,6]);stroke(rail,'#e9e9ed',1.1);g.setLineDash([]);continue
      }
      const n=order[type];if(typeof n!=='number'||n===0&&z<14||n===1&&z<12)continue;
      const width=Math.max(n>=4?1.7:1,[.9,1.6,2.45,3.25,4.5,5.6,6.1][n]*boost);
      roads.push({p:path(geom(o)),n,width,bridge:o.p.brunnel==='bridge'?1:0});
    }
    roads.sort((a,b)=>a.n-b.n);
    for(const deck of [0,1]){
      for(const r of roads)if(r.bridge===deck&&r.n)stroke(r.p,r.n>=4?'#b7a995':'#a8b0bd',r.width+1.55);
      for(const r of roads)if(r.bridge===deck)stroke(r.p,r.n>=5?'#ffe2aa':r.n===4?'#fff2d2':r.n===0?'#b6bdc8':'#fff',r.width);
    }
    const names=new Set(),boxes=[];
    g.textAlign='center';g.textBaseline='middle';
    function label(txt,x,y,angle,size,col,strong=false){
      if(typeof txt!=='string'||!txt||txt.length>58)return false;
      g.font=(strong?590:480)+' '+size+'px Inter,Arial,sans-serif';
      const len=g.measureText(txt).width+5,h=size+3,ca=Math.abs(Math.cos(angle)),sa=Math.abs(Math.sin(angle)),rx=(len*ca+h*sa)/2,ry=(len*sa+h*ca)/2;
      if(x-rx<1||y-ry<1||x+rx>D-1||y+ry>D-1||boxes.some(b=>Math.abs(b.x-x)<rx+b.rx+4&&Math.abs(b.y-y)<ry+b.ry+4))return false;
      boxes.push({x,y,rx,ry});g.save();g.translate(x,y);g.rotate(angle);g.strokeStyle='#fffffff0';g.lineWidth=2.8;g.strokeText(txt,0,0);g.fillStyle=col;g.fillText(txt,0,0);g.restore();return true;
    }
    const name=p=>p['name:ru']||p.name||p.name_en||'';
    function roadText(o){
      const txt=name(o.p);if(!txt||names.has(txt))return;
      const size=(order[o.p.class]||0)>=4?12.2:11.3;
      // Clip the path to this child tile before choosing the centre and tangent.
      const lines=[];
      for(const r of geom(o)){
        let x,y,dx,dy,len=0,parts=[];
        for(let i=1;i<r.length;i++){
          x=r[i-1].x;y=r[i-1].y;dx=r[i].x-x;dy=r[i].y-y;
          if(!dx&&(x<0||x>D)||!dy&&(y<0||y>D))continue;
          const u=dx?(dx>0?-x:D-x)/dx:0,v=dx?(dx>0?D-x:-x)/dx:1;
          const a=dy?(dy>0?-y:D-y)/dy:0,b=dy?(dy>0?D-y:-y)/dy:1;
          const t=Math.max(0,u,a),end=Math.min(1,v,b);
          if(end<=t)continue;
          const n=Math.hypot(dx,dy)*(end-t);if(!n)continue;
          parts.push({x:x+dx*t,y:y+dy*t,dx:dx*(end-t),dy:dy*(end-t),len,n});len+=n;
        }
        if(len>txt.length*size*.46)lines.push({parts,len});
      }
      for(const line of lines.sort((a,b)=>b.len-a.len))for(const pos of [.5,.35,.65]){
        const dist=pos*line.len,s=line.parts.find(p=>p.len+p.n>=dist);if(!s)continue;
        const t=(dist-s.len)/s.n,angle=Math.atan2(s.dy,s.dx);
        if(label(txt,s.x+t*s.dx,s.y+t*s.dy,angle>Math.PI/2?angle-Math.PI:angle< -Math.PI/2?angle+Math.PI:angle,size,'#515963')){names.add(txt);return}
      }
    }
    if(z>=11)rows('transportation_name').sort((a,b)=>(order[b.p.class]||0)-(order[a.p.class]||0)).forEach(roadText);
    for(const key of ['place','housenumber','poi']){
      if(key==='housenumber'&&z<17||key==='poi'&&z<15)continue;
      for(const o of rows(key).sort((a,b)=>(a.p.rank||1)-(b.p.rank||1))){
        const x=(o.x+o.r)*w/2-ox,y=(o.y+o.b)*w/2-oy;
        if(x<0||y<0||x>D||y>D)continue;
        if(key==='housenumber'){if(o.p.housenumber!=null)label(String(o.p.housenumber),x,y,0,10,'#5a606d');continue}
        const txt=name(o.p);if(key==='place'&&z<13&&['neighbourhood','quarter','suburb'].includes(o.p.class))continue;
        if(!txt||names.has(txt)||key==='poi'&&o.p.rank>Math.max(2,z-13))continue;
        const town=key==='place';
        if(label(txt,x,y,0,town?12.7:10.5,town?'#424958':'#606e80',town))names.add(txt);
      }
    }
  }
  function loadImage(url){
    return new Promise((resolve,reject)=>{
      const img=new Image();
      const stop=()=>{clearTimeout(timer);img.onload=img.onerror=null};
      const timer=setTimeout(()=>{stop();img.removeAttribute('src');reject(Error('Raster timeout'))},4200);
      img.onload=()=>{stop();if(img.naturalWidth===256&&img.naturalHeight===256)resolve(img);else reject(Error('Invalid raster'))};
      img.onerror=()=>{stop();reject(Error('Raster unavailable'))};
      img.referrerPolicy='strict-origin-when-cross-origin';img.src=url;
    })
  }
  const canvas=size=>{const c=document.createElement('canvas');c.width=c.height=size;return c};
  async function remote(coords,out){
    const alive=()=>!out._egxDetached;
    // Local files have no HTTP referer. Use keyless vector sources there.
    if(hosted&&alive()){
      try{
        const z=Math.min(19,coords.z),n=2**(coords.z-z);
        const x=Math.floor(coords.x/n),y=Math.floor(coords.y/n);
        const url='https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';
        const img=await tile(url,()=>loadImage(url));
        if(!alive())return;
        const sw=256/n;
        const ctx=out.getContext('2d');
        ctx.drawImage(img,(coords.x-x*n)*sw,(coords.y-y*n)*sw,sw,sw,0,0,out.width,out.height);
        return 'osm';
      }catch{}
    }
    for(const provider of ['openfreemap','versatiles']){
      if(!alive())return;
      try{
        const {url,max}=provider==='openfreemap'?await source():{url:versa,max:14};
        if(!alive())return;
        // In the source schema, one vector tile spans 512 screen pixels.
        // Overzoom by cropping the appropriate portion, also at z19 and z20.
        const z=Math.min(max,coords.z-1),n=2**(coords.z-z);
        const x=Math.floor(coords.x/n),y=Math.floor(coords.y/n);
        const key=url.replace('{z}',z).replace('{x}',x).replace('{y}',y);
        const data=await tile(key,()=>read(key).then(decode));
        if(!alive())return;
        const c=canvas(out.width);
        draw(c,data,coords.z,n,coords.x-x*n,coords.y-y*n);
        out.getContext('2d').drawImage(c,0,0);
        return provider;
      }catch{}
    }
    throw Error('Street layers unavailable');
  }
  layer.createTile=function(coords,done){
    const out=canvas(Math.round(256*Math.min(2,window.devicePixelRatio||1)));
    let loaded=false;
    function show(src){
      if(out._egxDetached||!src)return;
      out.dataset.from=src;
      if(!loaded){loaded=true;done(null,out)}
      else layer.fire('streetstate');
    }
    const local=Promise.resolve().then(async()=>{
      if(out._egxDetached||typeof egoxOfflineTile!=='function')return;
      const c=canvas(out.width);
      if(await egoxOfflineTile(c,coords)&&!out._egxDetached&&!loaded){
        out.getContext('2d').drawImage(c,0,0);show('local');
      }
    }).catch(()=>{});
    // Wait briefly before each network request so fast zooms skip intermediate tiles.
    out._egxDelay=setTimeout(async()=>{
      if(out._egxDetached)return;
      try{
        if(navigator.onLine===false)throw Error('Offline');
        show(await remote(coords,out));
      }catch(error){
        await local;
        if(out._egxDetached)return;
        if(loaded){out.dataset.from='offline';layer.fire('streetstate')}
        else{out.classList.add('at-broken');done(error,out)}
      }
    },95);
    return out;
  };
  layer.on('tileunload',e=>{e.tile._egxDetached=true;clearTimeout(e.tile._egxDelay)});
  return layer;
}

