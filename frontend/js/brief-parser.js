/* Only editable request fields survive an import. Never accept external IDs, assignments,
   agreements, order states, plans or actual collection data as instructions. */
const briefParser8=(()=>{
 const clean=v=>typeof v==='string'||typeof v==='number'?String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim():'';
 const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const empty=x=>x==null||typeof x==='string'&&(!x.trim()||/^(?:-|—|n\/a|null|tbd|unknown|уточнить)$/i.test(x.trim()));
 const fields={
  name:'name|order|title|ordername|order title|project|project name|название|название заказа|заказ|проект',
  client:'client|client name|customer|customer name|company|buyer|клиент|заказчик|компания',
  country:'country|country code|страна',city:'city|город',
  due:'due|duedate|deadline|delivery date|deliver by|срок|срок сдачи|дедлайн|дата сдачи',
  maxRate:'max rate|maxrateusd|max hourly rate|maximum rate|rate|rate usd h|макс ставка|макс ставка ч|максимальная ставка|ставка|ставка ч|цена за час',
  siteLimit:'site limit|site cap|location cap|max hours per site|max hours per location|hours per site|hours per location|лимит на локацию|лимит на локацию ч|часов на локацию|лимит на площадку',
  hoursPerDevice:'hours per device|device hours|часов на устройство|часов на девайс|ч на устройство',
  note:'note|notes|description|comments|comment|заметки|описание|примечание|комментарий',
  totalHours:'total|total hours|order hours|общие часы|общий объем|количество|всего часов|всего|итого|суммарно',
  l1:'l1|л1|category l1|l1 category|level 1|категория l1|категория л1',
  l2:'l2|л2|category l2|l2 category|level 2|категория l2|категория л2',
  topic:'topic|material|material or process|process|process or material|task|task name|activity|environment|environment type|environment name|env|environment task|category|location type|space|категория|вид работ|процесс|материал|процесс или материал|задача|среда|пространство|тип локации|локация|энвайронмент|энвайренмент',
  hours:'h|hr|hrs|hours|target hours|required hours|collection hours|requested hours|duration hours|duration h|volume hours|volume h|quantity hours|ч|часы|часов|объем|объем ч|часы сбора|нужно ч|количество часов|требуется часов'
 };
 const key=x=>fold(x).replaceAll(' ','');
 const keys=new Map(Object.entries(fields).flatMap(([name,aliases])=>aliases.split('|').map(x=>[key(x),name])));
 const heading=x=>keys.get(key(x));
 const select=obj=>{
  const out={};
  if(record(obj))for(const [k,v] of Object.entries(obj)){
   const name=heading(k);
   if(name&&!empty(v)&&empty(out[name]))out[name]=v
  }
  return out
 };
 const unit=String.raw`(?:ч(?:ас(?:а|ов|ы)?)?|hours?|hrs?|h)(?![\p{L}\d])`;
 const num=String.raw`(?:\d{1,3}(?:[ ,\u00a0\u202f]\d{3})+|\d+)(?:[.,]\d+)?(?:\s*[kк](?![\p{L}]))?`;
 const amount=(x,money=false)=>{
  if(empty(x)||!['string','number'].includes(typeof x))return null;
  let s=clean(x).toLowerCase();
  if(money)s=s.replace(/^(?:usd|\$)\s*/iu,'').replace(/(?:usd|\$)?\s*(?:\/|per |за )\s*(?:h|hr|hour|ч|час)$/iu,'').replace(/\s*(usd|\$)$/iu,'');
  else s=s.replace(new RegExp(unit+'$','iu'),'');
  s=s.trim();if(!new RegExp('^'+num+'$','iu').test(s))return null;
  const scale=/[kк]$/i.test(s)?1000:1;
  s=s.replace(/[kк\s]/giu,'').replace(/,(?=\d{3}(?:,|\.|$))/gu,'').replace(',','.');
  const n=Number(s)*scale;
  return Number.isFinite(n)&&n<=1000000&&n>=(money?0:0.01)&&Math.abs(n*100-Math.round(n*100))<1e-6?Math.round(n*100)/100:null
 };
 const months='янв фев мар апр май июн июл авг сен окт ноя дек jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
 function dateValue(x){
   let s=clean(x).toLowerCase().replace(/(?:\s*г\.?)$/u,'');
   const slash=s.match(/^(\d{1,2})([./-])(\d{1,2})\2(\d{4})$/);
   if(slash){
    let [,d,sep,m,y]=slash;
    if(sep==='/'&&+d<=12&&+m<=12&&d!==m)return '';
    if(sep==='/'&&+m>12)[m,d]=[d,m];
    s=y+'-'+m+'-'+d
   }
   const words=s.match(/^(?:(\d{1,2})\s+)?(\p{L}{3,})\.?\s+(?:(\d{1,2})(?:st|nd|rd|th)?,?\s+)?(\d{4})$/u);
   if(words&&!!words[1]!==!!words[3]){
     const i=months.indexOf(words[2].slice(0,3).replace(/^мая$/,'май'));if(i<0)return '';
     s=words[4]+'-'+(i%12+1)+'-'+(words[1]||words[3])
   }
   const match=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(!match||!+match[1])return '';
   const date=match[1]+'-'+match[2].padStart(2,'0')+'-'+match[3].padStart(2,'0');
   return memoDateOK(date)?date:''
 }
 const knownCities={tashkent:'Ташкент',ташкент:'Ташкент',ташкенте:'Ташкент',samarkand:'Самарканд',samarqand:'Самарканд',самарканд:'Самарканд',самарканде:'Самарканд',ургут:'Ургут',ургуте:'Ургут',urgut:'Ургут',warsaw:'Варшава',варшаве:'Варшава',krakow:'Краков',кракове:'Краков'};
 let countries;
 function country(x){
  if(empty(x))return '';
  if(!countries){
   const en=new Intl.DisplayNames(['en'],{type:'region'});
   countries=new Map(allCodes.flatMap(c=>[c,countryName(c),en.of(c)].map(n=>[fold(n),c])));
   for(const [name,c] of Object.entries({"o'zbekiston":'UZ',узбекистане:'UZ',польше:'PL',казахстане:'KZ',usa:'US',uk:'GB',кыргызстан:'KG',кыргызстане:'KG'}))countries.set(fold(name),c)
  }
  return countries.get(fold(x))||''
 }
 const extraAliases={
  'ремонт машин':'Auto Repair','ремонта машин':'Auto Repair','ремонта авто':'Auto Repair','ремонта автомобилей':'Auto Repair','автосервисов':'Auto Repair','car repair':'Auto Repair','car repairs':'Auto Repair','automotive repair':'Auto Repair','auto repairs':'Auto Repair','auto repair shop':'Auto Repair','auto repair shops':'Auto Repair','автомастерская':'Auto Repair',
  'phone repair':'Phone Repair Shop','phone repairs':'Phone Repair Shop','phone repair shops':'Phone Repair Shop','smartphone repair':'Phone Repair Shop','ремонта телефонов':'Phone Repair Shop','ремонта телефона':'Phone Repair Shop','ремонта смартфонов':'Phone Repair Shop',
  'выпечки хлеба':'Bread Bakery','bread baking':'Bread Bakery','bread bakeries':'Bread Bakery','перетяжки мебели':'Furniture Reupholstery','клининга':'Cleaning Service','cleaning services':'Cleaning Service','cleaning':'Cleaning Service','теплиц':'Greenhouse','ковки металла':'ковка металла','металла':'металл'
 };
 const alias=x=>Object.hasOwn(extraAliases,fold(x))?extraAliases[fold(x)]:x;
 function identify(text,l1=''){
   const topic=alias(clean(text));return exactReq7({l1,l2:null,topic})
 }
 function resolve(r,warn){
   let p=clean(r.l1),s=clean(r.l2),topic=clean(r.topic);
   if(!p&&!s&&topic){
    const pair=topic.split(/\s*(?:\/|>|→|::)\s*/u);
    if(pair.length>=2&&TAX.some(c=>fold(c[0])===fold(pair[0]))){p=pair.shift();s=pair.shift();topic=pair.join(' / ')}
   }
   const parent=p&&TAX.find(([label])=>fold(label)===fold(p))?.[0]||'';
   let k=null;
   if(s){
    if(Number.isInteger(r.l2)&&TAX[r.l2])k=r.l2;
    else if(!/^\d+$/.test(s))k=identify(s).l2;
    if(k==null){warn('Не удалось определить L2. Проверьте процесс вручную.');topic=[s,topic].filter(Boolean).join(' ')}
   }
   if(p&&!parent){
    warn('Не удалось определить L1. Сверьте категорию с запросом.');
    if(k==null&&!topic)topic=p
   }
   if(k!=null&&parent&&TAX[k][0]!==parent)warn('L1 и L2 расходятся. Использована категория L1 из справочника L2.');
   let row=k==null?identify(topic,parent):{l1:TAX[k][0],l2:k,topic:identify(topic).l2===k?'':topic};
   if(!row.l1&&!fold(row.topic))return null;
   if(row.topic.length>140){warn('Длинное описание процесса сокращено до 140 символов.');row.topic=row.topic.slice(0,140)}
   return row
 }
 function normalize(raw,initial=[]){
  const warnings=[],warn=m=>{if(m&&warnings.length<12&&!warnings.includes(m))warnings.push(m)};
  initial.forEach(warn);
  if(record(raw?.order))raw={...raw,...raw.order,order:undefined};
  if(Array.isArray(raw))raw={requirements:raw};
  if(!record(raw))raw={};
  if(Array.isArray(raw.warnings))raw.warnings.slice(0,5).forEach(w=>warn(clean(w).slice(0,190)));
  const input=select(raw);
  const text=(k,n)=>{const s=clean(input[k]);if(s.length>n)warn('Проверьте сокращённые поля заказа.');return s.slice(0,n)};
  const numeric=(v,label,money=false)=>{
    const n=amount(v,money);
    if(n==null&&!empty(v))warn('Проверьте значение поля «'+label+'».');
    return n
  };
  const o={name:text('name',120),client:text('client',120),due:dateValue(input.due),country:country(input.country),city:text('city',90),
   maxRate:numeric(input.maxRate,'Ставка',true),siteLimit:numeric(input.siteLimit,'Лимит на локацию'),hoursPerDevice:numeric(input.hoursPerDevice,'Часов на устройство'),
   note:text('note',1600),totalHours:numeric(input.totalHours??input.hours,'Общий объём'),requirements:[],warnings};
  if(!empty(input.due)&&!o.due)warn('Уточните дату сдачи в формате ГГГГ-ММ-ДД.');
  if(!empty(input.country)&&!o.country)warn('Страна не распознана. Уточните географию.');
  if(Object.hasOwn(knownCities,fold(o.city)))o.city=knownCities[fold(o.city)];
  let rows=raw.requirements??raw.environments??raw.items??raw.tasks??raw.lines;
  if(rows==null&&(input.topic||!empty(input.l2)||input.l1))rows=[input];
  if(record(rows)){
   const metadata=select(rows);
   rows=metadata.l1||!empty(metadata.l2)||metadata.topic?[rows]:Object.entries(rows).map(([topic,hours])=>({topic,hours}))
  }
  if(typeof rows==='string')rows=rows.split(/[\n;,]/);
  const seen=new Map();
  if(Array.isArray(rows))for(const row of rows){
    if(o.requirements.length>=TAX.length){warn('Превышен лимит требований. Разбейте заказ на части.');break}
    let r=typeof row==='string'?{topic:row}:select(row);
    if(!r.topic&&!r.l1&&empty(r.l2))r.topic=r.name;
    const found=resolve(r,warn);
    if(!found){warn('Укажите процесс или категорию для строк без названия.');continue}
    found.hours=numeric(r.hours,'Часы сбора');
    const token=ordKey(found),previous=seen.get(token);
    if(previous){
     if(previous.hours!==found.hours){
      previous.hours=null;warn('Для повторяющегося требования указаны разные часы. Уточните объём.');
     }else warn('Повторяющиеся строки учтены один раз. Проверьте объём.');
     continue
    }
    seen.set(token,found);o.requirements.push(found)
  }
  const req=o.requirements;
  if(!req.length)warn('Не найдены процессы или категории. Добавьте их вручную.');
  else{
   if(req.length===1&&o.totalHours!=null&&req[0].hours==null&&!warnings.some(w=>/повторяющ|без названия|Часы сбора/i.test(w)))req[0].hours=o.totalHours;
   const sum=req.reduce((n,r)=>n+Math.round((r.hours||0)*100),0)/100;
   const missing=req.some(r=>r.hours==null);
   if(o.totalHours==null&&!missing)o.totalHours=sum;
   if(o.totalHours!=null&&(sum>o.totalHours||(!missing&&sum!==o.totalHours)))warn('Сумма часов по требованиям не совпадает с общим объёмом.');
   if(missing)warn(o.totalHours!=null?'Распределите общий объём между требованиями.':'Уточните часы по требованиям.')
  }
  return o
 }
 // CSV quotes and multiline cells. Never evaluate spreadsheet expressions.
 function csv(s,delimiter,max=1500){
   const rows=[];let value='',cells=[],quoted=false;
   function push(){cells.push(value.trim());value=''}
   function done(){
    push();if(delimiter==='|'){if(!cells[0])cells.shift();if(!cells.at(-1))cells.pop()}
    if(cells.some(Boolean))rows.push(cells);
    cells=[]
   }
   for(let i=0;i<s.length&&rows.length<max;i++){
    const c=s[i];
    if(c==='"'&&(quoted||!value.trim())){
      if(quoted&&s[i+1]==='"'){value+='"';i++}
      else quoted=!quoted
    }else if(quoted)value+=c;
    else if(c===delimiter)push();
    else if(c==='\n')done();
    else value+=c
   }
   if(value||cells.length)done();
   return {rows,quoted}
 }
 function table(text,set,warn){
  const lines=text.split('\n');
  for(let i=0;i<Math.min(20,lines.length);i++)for(const sep of ['\t',';','|',',']){
   if(!lines[i].includes(sep))continue;
   const columns=csv(lines[i],sep,1).rows[0]?.map(heading)||[];
   const rowFields=['l1','l2','topic','hours'];
   if(!columns.includes('topic')&&!columns.includes('l1')&&!columns.includes('l2')&&columns.includes('hours')&&columns.includes('name'))columns[columns.indexOf('name')]='topic';
   if(!columns.some(k=>['l1','l2','topic'].includes(k))||columns.filter(Boolean).length<2)continue;
   const body=csv(lines.slice(i+1).join('\n'),sep);
   if(body.quoted)warn('Проверьте парные кавычки в таблице.');
   if(body.rows.length>=1500)warn('Для разбора взяты первые 1500 строк.');
   if(columns.filter(k=>k==='topic').length>1)warn('Несколько колонок с описанием. Проверьте категории и процессы.');
   const requirements=[];
   for(const cells of body.rows){
    if(cells.every(x=>/^[:\s-]*$/.test(x))||cells.length===columns.length&&cells.every((x,j)=>heading(x)===columns[j]))continue;
    if(cells.length>columns.length){warn('Пропущены строки с лишними разделителями. Проверьте таблицу.');continue}
    const r={};
    cells.forEach((v,j)=>{
      const k=columns[j];if(!k||empty(v))return;
      if(rowFields.includes(k)){if(k==='topic'&&r[k])r[k]+=' / '+v;else r[k]=v}
      else set(k,v)
    });
    if([r.l1,r.l2,r.topic].some(v=>heading(v)==='totalHours'))set('totalHours',r.hours);
    else if(Object.keys(r).length)requirements.push(r)
   }
   return {requirements,preamble:lines.slice(0,i).join('\n')}
  }
 }
 function parse(input){
  if(record(input)||Array.isArray(input))return normalize(input);
  let text=clean(input).replace(/\r\n?/g,'\n').replace(/^```(?:json|csv|tsv|txt)?\s*|\s*```$/gi,'');
  if(text.length>512000)return normalize({},['Слишком большой запрос. Разделите текст на части до 512 000 символов.']);
  if(/^[\[{]/.test(text)){
   try{return normalize(JSON.parse(text))}catch{if(text.startsWith('{')||/^\[\s*[{"]/.test(text))return normalize({},['Проверьте формат JSON.'])}
  }
  const raw={requirements:[]},conflicts=new Set(),warnings=[];
  const warn=s=>{if(!warnings.includes(s))warnings.push(s)};
  const set=(k,v)=>{
   if(!k||empty(v)||conflicts.has(k))return;
   if(k==='country')v=country(v)||v;
   if(k==='city')v=Object.hasOwn(knownCities,fold(v))?knownCities[fold(v)]:v;
   if(k==='due')v=dateValue(v)||v;
   if(['siteLimit','hoursPerDevice','maxRate','totalHours'].includes(k))v=amount(v,k==='maxRate')??v;
   if(!empty(raw[k])&&clean(raw[k]).toLowerCase()!==clean(v).toLowerCase()){
    conflicts.add(k);delete raw[k];
    const labels={name:'Название',client:'Клиент',city:'Город',country:'Страна',due:'Срок',totalHours:'Общий объём',maxRate:'Ставка',siteLimit:'Лимит на локацию',hoursPerDevice:'Часов на устройство',note:'Комментарий'};
    warn('Есть разные значения поля «'+labels[k]+'». Уточните его вручную.')
   }else raw[k]=v
  };
  const data=table(text,set,warn);
  if(data){raw.requirements=data.requirements;text=data.preamble}
  parseMessage(text,raw,set,warn);
  return normalize(raw,warnings)
 }
 const hoursPattern=new RegExp('(?<![\\p{L}\\d.$])('+num+')\\s*'+unit,'giu');
 const datePattern=/(?:^|\s)(?:by|due(?: date)?|deliver by|deadline|до|срок(?: сдачи)?|дедлайн|к)\s*[:=—–-]?\s*(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{1,2}\s+\p{L}{3,12}\.?\s+\d{4}|\p{L}{3,12}\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})(?!\d)/giu;
 const ratePattern=/(?:^|\s)(?:(?:макс(?:имальная)?\.?\s*|max(?:imum)?\s*)?(?:ставка|цена|rate|cost|price)(?:\s+за час)?\s*[:=]?\s*)?(?:не более|до|up to|at most|under|max|<=|≤)?\s*(?:\$\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*(?:\$|usd))\s*(?:\/|per\s+|за\s+)\s*(?:час|ч|hours?|hrs?|h)(?![\p{L}\d])/giu;
 const limitPattern=new RegExp('(?:^|\\s)(?:(?:до|максимум|не более|max(?:imum)?|limit|up to|cap|лимит|не больше)\\s*[:=]?\\s*)?('+num+')\\s*'+unit+'\\s*(?:на|per|/|для)\\s*(?:одн(?:у|о)\\s+|an?\\s+)?(device|устройство|девайс|камеру|локацию|площадку|точку|объект|site|location|venue|environment|env|task|задачу|оператора|operator|day|день)(?![\\p{L}])','giu');
 const strip=x=>clean(x).replace(/^[\s>•:,|/.\-–—+_()]+|[\s:;,.!?)\-/–—+]+$/gu,'').trim();
 const call=/(?:^|\s)(?:нуж(?:но|ны|ен|на)|надо|требуется|требуются|ищем|добрать|собрать|снять|доснять|need|looking for|request(?:ed)?|required|capture|collect|environments?|envs?|задачи|категории|локации|запрос|список|процессы|окружения|энвайр[ое]нмент[ыа]?)(?=[\s:.,]|$)/iu;
 const intro=/^(?:(?:please|kindly|can you|could you|can we get|we are|we'd like|we|i|у нас|срочно|нам бы|нам|просим|желательно|надо|нужно|нужны|нужен|нужна|требуется|требуются|ищем|добрать|собрать|снять|доснять|заснять|записать|найти|needed|need|looking for|request(?:ed)?|required|capture|record|collect|to|of|for|in|across|по|для|на|в|из|объем|объём|объёмом|количество|категори[яию]|процесс[ы]?|задач[аи]|локаци[ия]|окружения|запрос|список|the following|the|environments?|envs?|tasks?|энвайр[ое]нмент[ыа]?|видео|съемки|съёмки)(?:\s+|\s*[:—–-]\s*|$))+/iu;
 function parseMessage(text,raw,set,warn){
  let list=false,parent='',per=null;
  const rows=raw.requirements;
  const constraint=(s,msg)=>{
   const note=strip(s);if(!note)return;
   if(!raw.note?.includes(note))raw.note=[raw.note,note].filter(Boolean).join('\n').slice(0,1600);
   warn(msg||'Некоторые условия перенесены в комментарий. Проверьте их вручную.')
  };
  const insert=(label,h,force=false)=>{
   label=strip(strip(label).replace(intro,'')).replace(/\s+(?:needed|required|please|each|всего|суммарно|total)$/iu,'').replace(/\s+/g,' ').trim();
   if(!fold(label)||!/\p{L}/u.test(label)||/^(?:всего|итого|total|часов|hours?|hrs?|h|ч)$/i.test(label)){
    if(!empty(h))set('totalHours',h);
    return
   }
   const skip=/^(?:thank(?:s| you)|hello|hi|urgent|привет|доброе|спасибо|коллеги|команда|срочно|нет|не надо|без|исключить|отмен|отказ|no|not|exclude|cancel|except|ignore|запрещено|нельзя|уже|сдали|доставлено|собрано|передано|принято|collected|submitted|delivered|accepted|available|completed|done|budget|бюджет|оплата|максимум|ограничения|cap|more|up to|no more than)(?:\s|[!,.]|$)/iu;
   if(skip.test(label)||/https?:|^[=+@]|[<>]|^\d+%/iu.test(label))return;
   if(!force&&!list&&empty(h)&&!identify(label).l1&&!/^(?:металл|пластик|дерево|шитье|шитьё|ковка|резка|обработка|пайка|ремонт|производство|выпечка|сварка|metal|wood|plastic|sewing|welding|repair|forging|soldering|assembly|machining)(?:\s|$)/iu.test(label))return;
   if(label.length>250||/^(?:max(?:imum)?|min(?:imum)?|лимит|cap|до|deadline|срок|бюджет|devices?|стоимость|time|время|дата|устройств|дней|hours available|operator|оператор)(?:\s|[:=]|$)/iu.test(label)){
    warn('Часть условий требует ручной проверки.');return
   }
   if(rows.length<=TAX.length)rows.push({l1:parent,topic:label,hours:h})
  };
  text=text.replace(/<[@#!][^>\n]+>|<https?:\/\/[^>\n]+>|:[a-z_]{2,40}:|\*|`/g,' ').replace(/&amp;/g,'&').replace(/[\u00a0\u202f]/g,' ').replace(/[ \t]+/g,' ');
  for(let line of text.split('\n')){
   if(rows.length>TAX.length)break;
   if(line.length>4096){warn('Пропущена строка длиннее 4096 символов.');continue}
   if(!line.trim())continue;
   const bullet=/^\s*(?:[-–—•●▪+](?!\d)|\d{1,3}[.)](?=\s))/u.test(line);
   line=line.replace(/^\s*(?:[-–—•●▪+](?!\d)|\d{1,3}[.)](?=\s))\s*/u,'').replace(datePattern,(_,d)=>{set('due',d);return ' '})
     .replace(/^(?:для клиента|for client)\s+(.{1,80}?)\s+(?=нужно|требуется|снять|we need|need )/iu,(_,name)=>{set('client',name);return ' '})
     .replace(/\s+(?:for client|and client|для клиента)\s+([^;,.!?]{1,120})(?=$|[;,.!?])/iu,(_,name)=>{set('client',name);return ' '})
     .replace(/(\d\s*(?:ч(?:ас(?:а|ов|ы)?)?|hours?|hrs?|h))\s*(?:по категориям|по локациям|by environment)?\s*:\s*/giu,'$1; ')
     .replace(/(^|[\s;])(?:по\s+)?((?:\d+\s*(?:часов|часа|ч|hours?|hrs?|h)))\s+(?:в|на)\s+(?:двух|трех|трёх|\d+)\s+(?:локациях|категориях|локации|категории)\s*:/giu,(all,b,n)=>b+(/по /i.test(all)?'по ':'')+n+'; ');
   let initialCount=rows.length;
   for(let part of line.split(/\s*(;|\||,(?!\d)|[.!?](?=\s+[А-ЯA-Z0-9]))\s*/u)){
    if(!part)continue;
    if(/^[;.!?]$/.test(part)){initialCount=rows.length;continue}
    if(/^[,|]$/.test(part))continue;
    if(/(?:^|[\s:=])-\d+[.,]?\d*\s*(?:ч|h)/iu.test(part)){warn('Отрицательные часы пропущены. Проверьте объём.');continue}
    const pair=part.match(/^\s*([^:=—–]{1,32})\s*(?:[:=—–]| - )\s*(.*)$/u),k=pair&&heading(pair[1]);
    if(k&&['name','client','city','country','due','note'].includes(k)){
     set(k,pair[2].replace(/[.!?]\s*$/u,''));continue
    }
    if(k&&['maxRate','hoursPerDevice','siteLimit','totalHours','hours'].includes(k)&&amount(pair[2],k==='maxRate')!=null){
     if(k==='hours'&&rows.length&&empty(rows.at(-1).hours))rows.at(-1).hours=pair[2];
     else set(k==='hours'?'totalHours':k,pair[2]);
     continue
    }
    if(k==='l1'&&TAX.some(([name])=>fold(name)===fold(pair[2]))){parent=pair[2];list=true;continue}
    if(k==='topic'||k==='l2'){part=pair[2];list=true}
    if(/\d+\s*(?:часов|часа|ч|hours?|hrs?|h)\s*(?:в|за|per|\/)\s*(?:день|сутки|неделю|месяц|смену|day|week|month|shift)(?!\p{L})/iu.test(part)){constraint(part);continue}
    if(/(?:оплат[аыу]|выплат[аыу]|платит|платят|budget|pays?|payout|billing|revenue|sales? rate|продаж[иа]|выручка|бюджет).{0,20}(?:\$|USD)/iu.test(part)){
      constraint(part,'Сверьте бюджет клиента с условиями сбора.');continue
    }
    if(/(?:\d.*(?:принят(?:ы[хе]|о|ых)|валидирован|подтвержд[её]нных часов|accepted|approved|валидных|collected|delivered|submitted|собрано|передано|собрали)|(?:accepted|approved|собрано|принято|передано|собрали|collected|delivered|submitted).*\d)/iu.test(part)){
      constraint(part,'Принятые и уже собранные часы не входят в новый план сбора.');continue
    }
    const simple=part.match(/^\s*(клиент|заказчик|client|customer|дедлайн|срок сдачи|deadline|due date|страна|город|city|country)\s+(.+)$/iu);
    if(simple){set(heading(simple[1]),strip(simple[2]));continue}
    if(/^location\s*:\s*/i.test(part))part=part.replace(/^location\s*:\s*/i,'');
    const geo=strip(part);
    if(Object.hasOwn(knownCities,fold(geo))){set('city',geo);continue}
    if(country(geo)&&geo.length>2){set('country',geo);continue}
    if(/(?:\d\s*[-–—]\s*\d+|\d+\s+to\s+\d+|\d+\s+до\s+\d+)\s*(?:ч|h)/iu.test(part)){
     warn('В запросе указан диапазон часов. Уточните точный объём.');continue
    }
    if(/^(?:(?:today|yesterday|сегодня|вчера)\s+)?(?:уже|сдали|собрали|передали|доставлено|собрано|передано|принято|accepted|submitted|collected|delivered|done|completed|we have|we collected|we delivered|we already|remaining balance|не нужно|исключить|не нужны|exclude|avoid|no longer|cancel)(?:\s|:)/iu.test(part.trim()))continue;
    part=part.replace(/(?:cap|limit|max(?:imum)?|лимит)(?:\s+(?:per|на))?\s+(?:site|location|venue|локацию|площадку)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:часов|часа|ч|hours?|hrs?|h)(?!\p{L})/giu,(_,n)=>{set('siteLimit',n);return ' '})
    .replace(limitPattern,(whole,n,desc)=>{
      if(/^(?:device|устройство|девайс|камеру)$/iu.test(desc))set('hoursPerDevice',n);
      else if(/^(?:локацию|площадку|точку|объект|site|location|venue)$/iu.test(desc))set('siteLimit',n);
      else if(/^(?:environment|env|task|задачу)$/iu.test(desc)&&!/max|cap|до |лимит|более|больше|no more than/i.test(part)&&call.test(part))per=n;
      else constraint(whole,'Проверьте дополнительные ограничения на часы.');
      return ' '
    }).replace(ratePattern,(_,a,b)=>{set('maxRate',a||b);return ' '})
      .replace(/(?:^|\s)(?:в|из|in|from)\s+(Самарканде?|Ташкенте?|Ургуте?|Варшаве|Кракове|Tashkent|Samarkand|Samarqand|Urgut|Warsaw|Krakow)(?=$|[.,?!\s])/giu,(_,v)=>{set('city',v);return ' '})
      .replace(/(?:^|\s)(?:в|из|in|from)\s+(Узбекистане?|Польше|Казахстане?|Кыргызстане?|Uzbekistan|Poland|Kyrgyzstan|Kazakhstan)(?=$|[.,?!\s])/giu,(_,v)=>{set('country',v);return ' '});
    part=strip(part.replace(/ +/g,' ')).replace(/^(?:still needed|хотим|нужно ещ[её]|нам нужно ещ[её])[:\s]+/iu,'').replace(/\s+(?:in|в течение)\s+\d+\s+(?:days?|дней|дня)$/iu,m=>{constraint(m);return ' '});
    if(!part)continue;
    if(call.test(part))list=true;
    const markers=part.match(/^(?:всего(?: часов)?|итого|общий объ[её]м|total(?: hours)?|target)\s*[:—–-]?\s*(\d[\d., ]*)\s*$/iu);
    if(markers){set('totalHours',markers[1]);continue}
    // Keep taxonomy names such as "Food and Beverage" intact.
    part=part.replace(/\b(Food|Agriculture|Clothing|Construction|Automotive|Retail|Cleaning|Printing|Warehousing|Energy|Entertainment)\s+(?:and|&)\s+/gi,'$1 ⊕ ');
    let groups=part.split(/\s+(?:и|and|&|\+)\s+/iu).map(x=>x.replaceAll('⊕','and'));
    if(groups.length>1&&groups.slice(1).some(s=>!s.match(hoursPattern)&&!identify(strip(s)).l1)&&!groups.every(s=>s.match(hoursPattern)))groups=[groups.join(' и ')];
    for(let g of groups){
     const hits=[...g.matchAll(hoursPattern)];
     if(hits.length>1){warn('Разделите требования с разным объёмом по строкам.');continue}
     let h=hits[0]?.[1]??null;
     if(h){
       const hit=hits[0],prefix=g.slice(0,hit.index),suffix=g.slice(hit.index+hit[0].length);
       if(!prefix.trim()&&!suffix.trim()&&rows.length===initialCount+1&&empty(rows.at(-1).hours)){rows.at(-1).hours=h;continue}
       if(/(?:^|\s)(?:по|each)\s*$/iu.test(prefix)||/^\s*(?:each|per\s+(?:category|task)|на каждую)/iu.test(suffix)){
         per=h;h=null;list=true;
         g=prefix.replace(/(?:^|\s)(?:по|each)\s*$/iu,' ')+' '+suffix.replace(/^\s*(each|per\s+category|на каждую категорию)/iu,'');
       }else{
         g=prefix+' '+suffix;
         if(/(?:^|\s)(?:всего|суммарно|итого|общий объ[её]м|total(?: hours)?|target|across|split evenly|поровну)(?=\s|[:—–-]|$)/iu.test(g)||groups.length>1&&groups.filter(p=>p.match(hoursPattern)).length===1){
           set('totalHours',h);h=null;list=true;
           g=g.replace(/(?:^|\s)(?:всего|суммарно|итого|общий объ[её]м|total(?: hours)?|target|split evenly|поровну)(?=\s|[:—–-]|$)/giu,' ')
         }
       }
     }else{
       const bare=g.match(/^(.+?)\s*(?:[:=—–]|\s-\s)\s*(\d[\d., ]*)\s*$/u);
       if(bare&&(list||bullet||identify(bare[1]).l1)){g=bare[1];h=bare[2]}
       else if(raw.totalHours!=null){
        const pair=g.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)$/u);
        if(pair&&identify(pair[1]).l1){g=pair[1];h=pair[2]}
       }
     }
     insert(g,h,bullet||!!k)
    }
   }
  }
  if(parent&&!rows.some(r=>r.l1===parent))rows.push({l1:parent});
  if(per!=null)for(const r of rows)if(empty(r.hours))r.hours=per
 }
 return {parse,normalize}
})();
function parseBrief8(text){return briefParser8.parse(text)}
function normalizeBrief8(raw){return briefParser8.normalize(raw)}

