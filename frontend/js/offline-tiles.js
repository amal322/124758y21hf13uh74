/* Local cartography for Tashkent, Samarkand and Urgut. Data © OpenStreetMap contributors,
 * ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/  https://www.openstreetmap.org/copyright
 * Source https://download.geofabrik.de/asia/uzbekistan/uzbekistan-261214.osm.pbf
 * The derived database in streetBlocks is provided in full here under the same ODbL.
 * Key z/x/y, value base64 gzip. Unpack with unpackBlock. Coordinates in Web Mercator world width 2^27.
 */
async function egoxOfflineTile(canvas,{x,y,z}){
  if(z<7||z>20||!('DecompressionStream' in globalThis))return false;
  const D=256,w=2**(27-z),scale=D/w,left=x*w,top=y*w,right=left+w,bottom=top+w;
  const lru=egoxOfflineTile.cache??=new Map();
  async function unpackBlock(key,sx,sy){
    const binary=atob(streetBlocks[key]),raw=new Uint8Array(binary.length);for(let j=0;j<raw.length;j++)raw[j]=binary.charCodeAt(j);
    const packed=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(packed).arrayBuffer()),utf=new TextDecoder(),out=[];
    let i=0;
    function readUInt(){
      let n=0,shift=0;
      while(i<bytes.length){const b=bytes[i++];n|=(b&127)<<shift;if(!(b&128))return n;shift+=7}
      throw Error('OSM');
    }
    function readDelta(){const a=readUInt();return a&1?-(a+1)/2:a/2}
    while(i<bytes.length){
      const k=bytes[i++],size=readUInt(),name=size?utf.decode(bytes.subarray(i,i+size)):'';
      i+=size;
      const n=readUInt()*2,pts=new Int32Array(n);
      let a=sx,b=sy,l=Infinity,r=-Infinity,t=Infinity,d=-Infinity;
      for(let j=0;j<n;j+=2){
        a+=readDelta();b+=readDelta();pts[j]=a;pts[j+1]=b;
        if(l>a)l=a;if(r<a)r=a;if(t>b)t=b;if(d<b)d=b;
      }
      out.push({k,name,pts,l,r,t,d});
    }
    return out;
  }
  const jobs=[];
  for(const level of z<10?[8]:z<12?[10]:z<14?[10,13]:[10,13,14]){
    const step=2**(27-level);
    for(let xx=Math.floor(left/step);xx<=Math.floor((right-1)/step);xx++)for(let yy=Math.floor(top/step);yy<=Math.floor((bottom-1)/step);yy++){
      const key=level+'/'+xx+'/'+yy;
      if(!Object.hasOwn(streetBlocks,key))continue;
      const promise=lru.get(key)||unpackBlock(key,xx*step,yy*step);
      lru.delete(key);lru.set(key,promise);jobs.push(promise);
    }
  }
  while(lru.size>47)lru.delete(lru.keys().next().value);
  if(!jobs.length)return false;
  const blocks=await Promise.all(jobs),d=25/scale,parts=Array.from({length:16},()=>[]),minZ=[0,11,11,11,11,0,14,11,11,14,13,11,10,9,7,7],seen=blocks.length>1&&z<13?new Set:null;
  let cnt=0;
  for(const rows of blocks)for(const o of rows){
    if(z<minZ[o.k]||o.l>right+d||o.r<left-d||o.t>bottom+d||o.d<top-d)continue;
    if(seen){
      const id=o.k+'.'+o.l+'.'+o.r+'.'+o.t+'.'+o.d;
      if(seen.has(id))continue;
      seen.add(id);
    }
    parts[o.k].push(o);cnt++;
  }
  if(!cnt)return false;
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(canvas.width/D,0,0,canvas.height/D,0,0);
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.fillStyle='#e9ecee';ctx.fillRect(0,0,D,D);
  const px=a=>(a-left)*scale,py=b=>(b-top)*scale;
  const floors=['','#cfdfd0','#e2dfe6','#e7e4d8','#afd2e4','','#c9cdd2'];
  const roadWidths=[0,0,0,0,0,0,0,0,0,.85,1.55,2.7,3.7,4.5,5.45,6.3],boost=Math.min(7,2**((z-14)*.5));
  function trace(k,close){
    ctx.beginPath();
    for(let o of parts[k]){
      const p=o.pts;
      ctx.moveTo(px(p[0]),py(p[1]));
      for(let h=2;h<p.length;h+=2)ctx.lineTo(px(p[h]),py(p[h+1]));
      if(close)ctx.closePath();
    }
  }
  function line(col,width){ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke()}
  for(const k of [2,3,1,4,6]){
    if(!parts[k].length)continue;
    trace(k,true);ctx.fillStyle=floors[k];ctx.fill();
    if(k===6&&z>=16)line('#a8b0b8',Math.min(1.55,.6*boost/2));
  }
  if(parts[7].length){trace(7);line('#a6cde3',Math.max(1,1.25*boost))}
  if(parts[8].length){
    trace(8);line('#a1a7ae',Math.max(1,1.7*boost));
    ctx.setLineDash([5,5]);line('#e5e7eb',Math.max(.6,.9*boost));ctx.setLineDash([]);
  }
  for(let pass=0;pass<2;pass++)for(let k=9;k<=15;k++){
    if(!parts[k].length)continue;
    const width=Math.max(k>12?1.4:.9,roadWidths[k]*boost);
    trace(k);line(pass?k>=14?'#ffe0aa':k===13?'#fff1d4':k===9?'#f5f6f8':'#fff':k>=13?'#cfbfa5':'#c3c9d2',pass?width:width+Math.min(2.3,z>=13?1.2:1));
  }
  const labels=new Set(),occupied=[];
  ctx.textAlign='center';ctx.textBaseline='middle';
  function putLabel(name,x,y,angle,font,color,weight=500){
    if(!name||x<3||x>D-3||y<3||y>D-3)return false;
    ctx.font=weight+' '+font+'px Inter,Arial,sans-serif';
    const width=ctx.measureText(name).width+5,height=font+3,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
    const a=(cos*width+sin*height)/2,b=(sin*width+cos*height)/2;
    if(x-a<1||y-b<1||x+a>D-1||y+b>D-1||occupied.some(o=>Math.abs(o.x-x)<a+o.a+3&&Math.abs(o.y-y)<b+o.b+3))return false;
    occupied.push({x,y,a,b});
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.lineWidth=2.6;ctx.strokeStyle='#ffffffed';ctx.strokeText(name,0,0);ctx.fillStyle=color;ctx.fillText(name,0,0);ctx.restore();
    return true;
  }
  function street(o){
    if(!o.name||labels.has(o.name))return;
    const label=o.name.replace(/ улица$/i,'').replace(/^улица /i,'').replace(/ ko[‘’ʼ']chasi$/i,'');
    const p=o.pts,trace=[];
    let distance=0;
    for(let i=2;i<p.length;i+=2){
      const x=px(p[i-2]),y=py(p[i-1]),dx=px(p[i])-x,dy=py(p[i+1])-y;
      if(!dx&&(x<0||x>D)||!dy&&(y<0||y>D))continue;
      const first=Math.max(0,dx?(dx>0?-x:D-x)/dx:0,dy?(dy>0?-y:D-y)/dy:0);
      const end=Math.min(1,dx?(dx>0?D-x:-x)/dx:1,dy?(dy>0?D-y:-y)/dy:1);
      if(end<=first)continue;
      let len=Math.hypot(dx,dy)*(end-first);if(!len)continue;
      trace.push([x+first*dx,y+first*dy,dx*(end-first),dy*(end-first),distance,len]);distance+=len;
    }
    const font=o.k>=13?11.7:z>=16?11:10.5;
    if(distance<label.length*font*.43)return;
    for(const pct of [.5,.38,.62,.26,.74]){
      const target=distance*pct,seg=trace.find(v=>v[4]+v[5]>=target);
      if(!seg)continue;
      let [x,y,dx,dy,t,len]=seg,u=(target-t)/len,angle=Math.atan2(dy,dx);
      if(angle>Math.PI/2)angle-=Math.PI;if(angle< -Math.PI/2)angle+=Math.PI;
      if(putLabel(label,x+u*dx,y+u*dy,angle,font,'#4c5869',o.k>=13?600:500)){labels.add(o.name);return}
    }
  }
  if(z>=11)for(let k=15;k>=(z>=15?9:z>=13?11:13);k--)for(const o of parts[k])street(o);
  if(z>=14)for(const k of [4,1,3,2])for(const o of parts[k]){
    if(!o.name||labels.has(o.name))continue;
    if(putLabel(o.name,px((o.l+o.r)/2),py((o.t+o.d)/2),0,10.5,k===1?'#468159':'#57616d'))labels.add(o.name)
  }
  if(z>=17)for(const o of parts[6])if(o.name)putLabel(o.name,px((o.l+o.r)/2),py((o.t+o.d)/2),0,z>=18?10.5:9.5,'#59616e');
  ctx.restore();
  return true;
}
const streetBlocks=__egoxJSON("data/streets.json");

