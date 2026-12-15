/* Offline attachment intake. No file or file contents leave the browser in this function. */
const briefAccept8='.txt,.md,.csv,.tsv,.json,.docx,.xlsx,.pdf';
async function readBriefFile8(file){
 const maxBytes=8*1024*1024,maxChars=100000;
 const fail=msg=>{throw new Error(msg)};
 const wrong='Файл повреждён или не соответствует расширению.';
 const tooLong='В файле больше 100 000 символов. Оставьте только требования к заказу.';
 const complex='Слишком большой документ. Оставьте только страницы или строки с требованиями.';
 const encrypted='Загрузите копию без пароля или вставьте текст.';
 const ext=/\.[^.]+$/.exec(file?.name?.toLowerCase()||'')?.[0];
 if(!briefAccept8.split(',').includes(ext))fail('Поддерживаются TXT, MD, CSV, TSV, JSON, DOCX, XLSX и PDF.');
 if(!file.size)fail('Файл пуст.');
 if(file.size>maxBytes)fail('Размер файла больше 8 МБ.');
 let raw;
 try{raw=new Uint8Array(await file.arrayBuffer())}catch{fail('Не удалось прочитать файл. Выберите его ещё раз.')}
 if(raw.byteLength>maxBytes)fail('Размер файла больше 8 МБ.');
 function decode(bytes,legacy=false){
  let enc=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
  try{return new TextDecoder(enc,{fatal:true}).decode(bytes)}
  catch{
   if(legacy&&enc==='utf-8')return new TextDecoder('windows-1251').decode(bytes);
   fail('Не удалось распознать кодировку. Сохраните документ в UTF-8.')
  }
 }
 function plain(s){
  if(s.length>maxChars)fail(tooLong);
  if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s))fail(wrong);
  if(!s.trim())fail('В файле нет текста. Добавьте требования или выберите другой документ.');
  return s.replace(/\r\n?/g,'\n').replace(/^\uFEFF/,'')
 }
 if(ext==='.pdf'){
  if(!new TextDecoder().decode(raw.subarray(0,1024)).includes('%PDF-'))fail(wrong);
  if(typeof briefPDFSource8!=='string'||typeof Worker!=='function'||typeof DecompressionStream!=='function')fail('Для PDF нужен современный браузер. Вставьте текст документа.');
  // Worker source is fixed at build time. PDF bytes pass solely through postMessage.
  const compressed=Uint8Array.from(atob(briefPDFSource8),c=>c.charCodeAt(0));
  const javascript=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const url=URL.createObjectURL(new Blob([javascript],{type:'text/javascript'}));
  let worker,timer;
  try{
   try{worker=new Worker(url)}catch{fail('Браузер заблокировал чтение PDF. Вставьте текст документа.')}
   const result=await new Promise((resolve,reject)=>{
    timer=setTimeout(()=>reject(new Error('Чтение PDF занимает слишком много времени. Сократите документ.')),18000);
    worker.onerror=e=>{e.preventDefault();reject(new Error('Не удалось прочитать PDF. Вставьте текст документа.'))};
    worker.onmessage=e=>resolve(e.data);
    worker.postMessage(raw,[raw.buffer])
   });
   if(result.error)fail(result.error);
   return plain(result.text)
  }finally{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)}
 }
 if(ext!=='.xlsx'&&ext!=='.docx'){
  if(raw.length>maxChars*4+4)fail(tooLong);
  const s=plain(decode(raw,true));
  if(ext==='.json'){try{JSON.parse(s)}catch{fail('JSON содержит ошибку. Проверьте структуру файла.')}}
  return s
 }
 if(raw[0]===0xd0&&raw[1]===0xcf)fail('Файл в старом формате Office или защищён паролем. Сохраните копию DOCX или XLSX без пароля.');
 // Read selected OOXML parts only. Neither directory sizes nor downloaded compressed sizes
 // can bypass the streaming budget. Never expand pictures, macros, objects or embedded archives.
 const dv=new DataView(raw.buffer),u16=i=>dv.getUint16(i,true),u32=i=>dv.getUint32(i,true);
 let eocd=raw.length-22;
 for(;eocd>=Math.max(0,raw.length-65557);eocd--){
  if(u32(eocd)===0x06054b50&&eocd+22+u16(eocd+20)===raw.length)break
 }
 if(eocd<Math.max(0,raw.length-65557)||u16(eocd+4)||u16(eocd+6))fail(wrong);
 const n=u16(eocd+10),central=u32(eocd+16),parts=new Map();
 if(n>2048)fail(complex);
 if(central+u32(eocd+12)!==eocd)fail(wrong);
 let offset=central;
 for(let i=0;i<n;i++){
  if(offset+46>eocd||u32(offset)!==0x02014b50)fail(wrong);
  if(u16(offset+8)&1)fail(encrypted);
  const len=u16(offset+28),name=decode(raw.subarray(offset+46,offset+46+len));
  if(parts.has(name))fail(wrong);
  parts.set(name,{kind:u16(offset+10),crc:u32(offset+16),size:u32(offset+24),packed:u32(offset+20),local:u32(offset+42)});
  offset+=46+len+u16(offset+30)+u16(offset+32)
 }
 if(offset!==eocd)fail(wrong);
 const crcTable=Uint32Array.from({length:256},(_,c)=>{
  for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);
  return c>>>0
 });
 let budget=12*1024*1024;
 async function xml(name,optional=false){
  const meta=parts.get(name);
  if(!meta){if(optional)return null;fail(wrong)}
  const {local,kind,size,packed,crc}=meta;
  if(size>maxBytes||size>budget)fail(complex);
  if(local+30>central||u32(local)!==0x04034b50||u16(local+8)!==kind)fail(wrong);
  if(u16(local+6)&1)fail(encrypted);
  const start=local+30+u16(local+26)+u16(local+28);
  if(start+packed>central||decode(raw.subarray(local+30,local+30+u16(local+26)))!==name)fail(wrong);
  let payload=raw.subarray(start,start+packed);
  if(kind===8){
   let reader;
   try{reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()}
   catch{fail('Для Office нужен браузер с поддержкой Deflate. Можно сохранить таблицу в CSV.')}
   payload=new Uint8Array(size);
   let used=0;
   for(;;){
    let chunk;
    try{chunk=await reader.read()}catch{fail(wrong)}
    if(chunk.done)break;
    if(used+chunk.value.length>size){reader.cancel().catch(()=>{});fail(wrong)}
    payload.set(chunk.value,used);used+=chunk.value.length
   }
   if(used!==size)fail(wrong)
  }else if(kind!==0||size!==packed)fail(wrong);
  budget-=size;
  let digest=-1;
  for(const b of payload)digest=(digest>>>8)^crcTable[(digest^b)&255];
  if(((digest^-1)>>>0)!==crc)fail(wrong);
  const text=decode(payload);
  if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))fail(wrong);
  // Bound tree complexity before allocating a parser tree.
  let depth=0,nodes=0;
  for(const tag of text.matchAll(/<([^\s<>!?][^<>]*)>/g)){
   const item=tag[1];
   if(item[0]==='/')depth--;
   else if(!item.endsWith('/'))depth++;
   if(depth>128||++nodes>160000)fail(complex)
  }
  let doc;
  try{doc=new DOMParser().parseFromString(text,'application/xml')}catch{fail(wrong)}
  if(!doc.documentElement||doc.getElementsByTagNameNS('*','parsererror').length)fail(wrong);
  return doc
 }
 const els=(node,tag)=>node?Array.from(node.getElementsByTagNameNS('*',tag)):[];
 const first=(node,tag)=>node?.getElementsByTagNameNS('*',tag)[0];
 const children=node=>Array.from(node?.childNodes||[]).filter(x=>x.nodeType===1);
 const attr=(node,name)=>node?.getAttribute(name)||'';
 const yes=s=>s==='1'||s==='true';
 const strings=node=>els(node,'t').filter(x=>x.parentNode.localName!=='rPh').map(x=>x.textContent).join('');
 const clean=x=>x.replace(/[\n\t\r]+/g,' ').trim();
 const lines=[];let chars=0;
 function emit(line){
  if(!line.trim())return;
  chars+=line.length+(lines.length?1:0);
  if(chars>maxChars)fail(tooLong);
  lines.push(line)
 }
 if(ext==='.docx'){
  const doc=await xml('word/document.xml'),body=first(doc,'body');
  if(!body)fail(wrong);
  function paragraph(node){
   let value='';
   function collect(x){
    const tag=x.localName;
    if(tag==='del'||tag==='moveFrom'||tag==='instrText'||tag==='drawing'||tag==='pict'||tag==='Fallback')return;
    if(tag==='t'){value+=x.textContent;return}
    if(tag==='tab'){value+='\t';return}
    if(tag==='br'||tag==='cr'){value+='\n';return}
    for(const c of children(x))collect(c)
   }
   collect(node);return value
  }
  function walk(node){
   const tag=node.localName;
   if(tag==='p'){emit(paragraph(node));return}
   if(tag==='tr'){
    const values=children(node).filter(x=>x.localName==='tc').map(cell=>clean(els(cell,'p').map(paragraph).join(' ')));
    emit(values.join('\t'));return
   }
   if(tag==='del'||tag==='moveFrom'||tag==='Fallback')return;
   for(const child of children(node))walk(child)
  }
  walk(body)
 }else{
  const workbook=await xml('xl/workbook.xml');
  const rels=await xml('xl/_rels/workbook.xml.rels');
  const targets=new Map(els(rels,'Relationship').filter(x=>!attr(x,'TargetMode')||attr(x,'TargetMode')==='Internal').map(x=>[attr(x,'Id'),attr(x,'Target')]));
  const shared=els(await xml('xl/sharedStrings.xml',true),'si').map(x=>clean(strings(x)));
  const styles=await xml('xl/styles.xml',true);
  const formats=new Map(els(styles,'numFmt').map(x=>[+attr(x,'numFmtId'),attr(x,'formatCode')]));
  const dateStyles=children(first(styles,'cellXfs')).map(x=>{
   const code=+attr(x,'numFmtId');
   return (code>=14&&code<=17)||code===22||(code>=27&&code<=36)||(code>=50&&code<=58)||/[yd]/i.test((formats.get(code)||'').replace(/"[^"]*"|\[[^\]]*\]|\\./g,''))
  });
  const epoch1904=yes(attr(first(workbook,'workbookPr'),'date1904'));
  function value(cell){
   const t=attr(cell,'t'),v=first(cell,'v')?.textContent??'';
   if(t==='inlineStr')return strings(cell);
   if(t==='s'){
    if(!/^\d+$/.test(v)||shared[+v]==null)fail(wrong);
    return shared[+v]
   }
   if(t==='e'||(first(cell,'f')&&!v))fail('В таблице есть ошибки или формулы без результата. Сохраните таблицу со значениями ячеек.');
   if(t==='b')return yes(v)?'TRUE':'FALSE';
   if(t==='d')return v.slice(0,10);
   if(v&&(!t||t==='n')&&dateStyles[+attr(cell,'s')]&&+v>=0&&+v<=2958465){
    const day=Math.floor(+v);
    return new Date((day-(epoch1904?24107:day<60?25568:25569))*86400000).toISOString().slice(0,10)
   }
   return v
  }
  const sheets=els(workbook,'sheet').filter(x=>!attr(x,'state')||attr(x,'state')==='visible');
  if(sheets.length>50)fail(complex);
  for(const sheet of sheets){
   const rel=Array.from(sheet.attributes).find(x=>x.localName==='id');
   const target=targets.get(rel?.value)||'',path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
   if(!path.startsWith('xl/worksheets/')||path.includes('..'))continue;
   const part=await xml(path),table=first(part,'sheetData');
   const hidden=new Set;
   for(const col of els(part,'col'))if(yes(attr(col,'hidden'))){
    if(!/^\d+$/.test(attr(col,'min'))||!/^\d+$/.test(attr(col,'max')))fail(wrong);
    for(let i=Math.max(1,+attr(col,'min'));i<=Math.min(500,+attr(col,'max'));i++)hidden.add(i-1)
   }
   if(lines.length)lines.push('');
   for(const row of children(table)){
    if(row.localName!=='row'||yes(attr(row,'hidden')))continue;
    const fields=[];let i=0,used=0;
    for(const c of children(row)){
     if(c.localName!=='c')continue;
     const label=attr(c,'r').match(/^([A-Z]{1,3})\d+$/)?.[1];
     if(label)i=Array.from(label).reduce((a,b)=>a*26+b.charCodeAt(0)-64,0)-1;
     const col=i++;
     if(hidden.has(col))continue;
     if(col>=500){if(first(c,'v')||first(c,'is'))fail(complex);continue}
     const text=value(c),v=attr(c,'t')==='s'?text:clean(text);
     used+=v.length;
     if(used+chars>maxChars)fail(tooLong);
     if(v)fields[col]=v
    }
    if(fields.length)emit(fields.join('\t'))
   }
  }
 }
 return plain(lines.join('\n'))
}

