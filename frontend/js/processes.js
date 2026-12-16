/* Local, bilingual process vocabulary. Only manual context and process
   descriptions may provide direct evidence. Inferences are never persisted. */
const ctxIndex=(()=>{
 const lex={
   metal:/^(металл|metal|метиз|чермет|цветмет)/, forge:/^(ковк|коват|куют|ковоч|кован|кузнеч|кузниц|forg(?:e|ing))/,
   weld:/^(свар(?:к|оч|щик|н|ива|енн)|варят$|электросвар|газосвар|аргонодуг|weld|tig$|mig$)/,
   steel:/^(стал(?:ь|и|ью|ей|ям|ьн)|нержаве|steel|stainless)/, copper:/^(мед(?:ь|н|ью|и$)|copper)/, aluminium:/^(алюмин|alumin)/,
   bend:/^(гибк|гибоч|листогиб|сгиб|гнут|гибают|bend)/, stamp:/^(штампо|штамп$|штампую|stamp|presswork)/, mill:/^(фрезер|milling)/,
   turn:/^(токар|turning|lathe)/, sheet:/^(листов|листа?$|лист[ыье]|sheet)/, grind:/^(шлиф|sand(?:ing|er)|grind)/,
   cut:/^(резк|режут|резать|разреза|раскро|нарезк|разрез|порезк|cut(?:ting|s)?$)/, laser:/^(лазер|laser)/, drill:/^(сверл|drill)/,
   wire:/^(проводк|электропровод|wiring|электромонтаж)/, electric:/^(электрик|электрич|electric(?:al)?$)/,
   solder:/^(пайк|паял|паяют|паяни|паять|solder|desolder)/, board:/^(плат(?:а|у|е|ой|ы|ах)?$|board|pcb)/,
   screen:/^(экран|диспле|screen|display)/, phone:/^(смартфон|телефон|smartphone|phone)/, electronics:/^(электрон|electronic)/,
   assemble:/^(сборк|сбороч|монтаж|собира|assembl|installation)/, disassemble:/^(разборк|демонтаж|разбира|disassembl)/,
   plastic:/^(пластик|пластмасс|полимер|пвх|pvc|plastic|polymer)/, press:/^(прессов|пресс$|pressing)/,
   recycle:/^(переработ|рецикли|утилиз|recycl)/, shred:/^(дроблен|дробил|измельч|shredd|crush)/, pellet:/^(гранул|pelleti)/,
   paint:/^(окраск|покраск|окрашив|маляр|paint)/, powder:/^(порошков|powder)/,
   textile:/^(текстил|ткань|ткац|ткан(?:и|е|ью|я)|fabric$|fabrics$|textile)/, sew:/^(шить|шьют|шьет|швей|пошив|сшив|простроч|sew|stitch)/,
   embroidery:/^(вышив|embroider)/, leather:/^(кож(?:а|е|и|у|ан)|leather)/, garment:/^(одежд|garment|clothing)/,
   upholster:/^(обив|перетяж|upholster|reupholster)/, furniture:/^(мебел|furniture)/, wood:/^(дерев(?:о|а|ян|у|ом|е)|древес|столяр|wood|carpentr)/,
   carve:/^(резьб|carving)/, glass:/^(стекл|glass)/, paper:/^(бумаг|paper)/, rub:/^(резин|rubber)/,
   pack:/^(упаков|фасов|упаковы|pack(?:ing|ag|ed|s|$))/, sort:/^(сортир|sort(?:ing)?$)/,
   load:/^(погруз|разгруз|loading|unloading)/, store:/^(склад|warehous)/, label:/^(маркиров|этикетир|label)/,
   diagnose:/^(диагност|diagnos)/, repair:/^(ремонт|ремонтир|repair)/, replace:/^(замен|меняю|replac)/,
   brake:/^(тормоз|brak)/, engine:/^(двигател|мотор|engine$|engines$)/, car:/^(авто(?:сервис|мобил|$)|car$|cars$|auto$)/,
   boiler:/^(кот(?:ел|л)|boiler)/, door:/^(двер|door)/, fridge:/^(холодильн|fridge|refrigerat)/,
   food:/^(пищев|продукт|food$)/, meat:/^(мяс|meat|butcher)/, butcher:/^(разделк|обвалк|butcher)/,
   dough:/^(тест(?:о|а|ом|у)$|dough)/, bake:/^(выпеч|выпека|пекар|bak(?:ing|er|e))/, bread:/^(хлеб|лепеш|bread|flatbread)/,
   grill:/^(грил|жарк|мангал|шашлы|grill)/, oven:/^(печь|печи|печах|духов|oven)/, tandoor:/^(тандыр|тандир|tandoor)/,
   pastry:/^(выпечка$|кондитер|pastry)/, cake:/^(торт|cake)/, coffee:/^(кофе|эспрессо|coffee|espresso)/,
   clean:/^(клининг|уборк|убира|очистк|чистк|чистят|clean|scrubb)/, carpet:/^(ковер|ковр|carpet)/,
   wash:/^(мыть|мойк|промыв|wash)/, laundry:/^(стирк|прачеч|laundry)/, steam:/^(пар(?:ов|ом|а$)|steam)/,
   greenhouse:/^(теплиц|greenhouse)/, plant:/^(растен|сажен|plant$|plants$)/, graft:/^(привив|привива|graft)/, prune:/^(обрезк|prun)/,
   light:/^(освещен|свет|lighting)/, sound:/^(звук|sound)/, stage:/^(сцен[аыуе]|stage)/, setup:/^(настрой|настраив|налад|установк|setup|configur)/,
   production:/^(производств|производят|изготавлива|изготовлен|выпуск|manufactur|production|making)/, manual:/^(ручн|вручн|manual|hand$)/, control:/^(контрол|провер|check|test(?:ing)?$|inspection)/
 };
 // Separate materials from process names so e.g. "сварка пластика" never
 // implies metal and "металл" never proves that a specific operation exists.
 const wordCache=new Map();
 function token(x){
   if(wordCache.has(x))return wordCache.get(x);
   let key='';for(const t in lex)if(lex[t].test(x)){key=t;break}
   if(!key)key=':'+ (x.length>4?x.replace(/(иями|ами|ями|ого|ому|ими|ыми|ого|ой|ью|их|ых|ия|ие|ую|ая|ый|ий|ые|ов|ев|ам|ям|ах|ях|ом|ем|а|о|и|ы|е|у|я)$/u,''):x);
   if(wordCache.size>4096)wordCache.clear();
   wordCache.set(x,key);return key;
 }
 const skip=new Set(('а и или в на у к из по с со для за под о об от при во над на площадке площадка место места локации локация локацию локаций меня нас мне нам типа ищут находим площадок среди ещё еще снимать снимают хотим где есть выполняют делают можно снять нужен нужна нужны нужно найти ищу ищем требуется требуются интересует клиент клиенту клиента клиентский хочет запрос запросу связанный связанные работой работа работы работать процесс процессы операций операции обработка обработке обработкой обработки обработку цех цехе цеха наличие площадки площадку производства поищи покажи например оборудование the a an of with and or to in on for looking need process processing work working').split(' '));
 function tokens(text){
   return uniq(fold(text).split(' ').filter(x=>x&&!skip.has(x)).map(token));
 }
 function expand(words){
   const res=new Set(words),any=(...a)=>a.some(t=>res.has(t));
   if(any('steel','aluminium','copper','forge')||any('weld','turn','stamp')&&!any('plastic','wood','glass','rub','textile','leather','paper','pack'))res.add('metal');
   if(any('solder','board','wire'))res.add('electronics');
   if(any('embroidery','upholster','sew'))res.add('textile');
   if(any('butcher'))res.add('meat');
   if(any('shred','pellet')&&any('plastic','paper'))res.add('recycle');
   if(any('carpet')&&any('wash'))res.add('clean');
   return res;
 }
 const negative=/(?:^| )(?:без|нет|никак(?:ой|ого|их)|не|запрещ\S*|запрет\S*|нельзя|отсутств\S*|исключен\S*|нету|аутсорс\S*|подрядчик\S*|no|not|never|none|without|outsourc\S*|unavailable|isn t|don t|doesn t)(?: |$)/;
 const uncertain=/(?:^| )(?:уточнить|вероятно|возможно|гипотеза|возможн\S*|предполож\S*|проверить|если|планируется|в будущем|будут|будет|предстоит|требует уточнения|maybe|potential|possibly|possible|might)(?: |$)/;
 function parts(s){
   const clauses=[];
   for(const part of String(s||'').split(/[\n;.!|]+|(?:^|\s)(?:но|зато|однако|but)\s+/iu)){
     const bits=part.split(/,|\s+(?=без\s+|without\s+)|(?:^|\s)(?:и|and)\s+(?=(?:нет|не |без|no |not ))/iu).map(x=>x.trim()).filter(Boolean);
     if(!bits.length)continue;
     // Keep hedged statements tentative even after a comma, e.g. "Возможно, там есть ковка".
     if(uncertain.test(fold(bits[0]))||part.includes('?'))clauses.push(part.trim());
     else for(const bit of bits)clauses.push(bit);
   }
   return clauses
 }
 // Match cues only in positive information about the site. No chain of
 // inference from one unverified suggestion to another.
 const rules=[
   [/холодильн|refrigerat|fridge/,['Раскрой и гибка листового металла для корпуса холодильника','Штамповка металлических панелей','Ковка металлической фурнитуры','Пайка медных трубок','Сборка жгутов проводки']],
   [/кот(?:ел|л[аоуыве])|boiler/,['Резка и гибка листового металла для корпуса котла','Сварка стальных деталей','Порошковая окраска корпуса','Проверка герметичности соединений']],
   [/сборк\S* двер|дверн\S* (?:цех|производств)|door assembl/,['Монтаж дверной фурнитуры','Врезка замков в двери']],
   [/металлическ\S* (?:детал|издел|цех)|metal fabrication|metal hardware|metalworking|металлообработ|металлоиздел|металлоконструк|кузниц/,['Лазерная резка листового металла','Гибка стального профиля','Сварка металлических рам','Шлифовка сварных швов']],
   [/machine shop|mechanical workshop|механическ\S* цех|токарн|фрезерн/,['Токарная обработка металла','Фрезеровка заготовок','Проверка размеров штангенциркулем']],
   [/auto repair|car repair|автосервис|авторемонт|brake system/,['Проточка металлических тормозных дисков','Замена тормозных колодок','Разборка узлов двигателя','Проверка автомобильной проводки']],
   [/мебельн\S* цех|перетяжк|мягк\S* мебел|upholster/,['Раскрой обивочной ткани','Шитьё мебельных чехлов','Ремонт деревянного каркаса','Резка поролона']],
   [/woodwork|wood carving|carpentry|столяр|резьб\S* по дереву/,['Шлифовка древесины','Нанесение лака на дерево']],
   [/craft studio|traditional crafts|ремесл/,['Художественная ковка металла','Ручная отделка изделий']],
   [/textile|sewing factory|текстил|швейн\S* (?:цех|фабрик)/,['Пошив деталей из ткани','Обработка краёв ткани на оверлоке','Проверка качества швов']],
   [/ателье|alterations|ремонт одежды/,['Подгонка одежды по фигуре','Замена молний','Шитьё и подшив ткани']],
   [/leather workshop|leather goods|кожевенн/,['Раскрой кожи','Прошивка и окраска краёв кожи']],
   [/phone repair|ремонт телефон|ремонт смартфон|electronics repair|electronics factory|computer repair|board solder|electronics workshop|производств\S* электроник/,['Диагностика электронных плат','Работа с микроскопом при пайке','Проверка разъёмов и питания']],
   [/пластик|plastic|polymer|полимер/,['Сортировка пластика по типу полимера','Экструзия пластика','Контроль качества пластиковых гранул']],
   [/гостиниц|хостел|hotel room|guest room|bed and breakfast/,['Замена постельного белья','Стирка и глажка белья','Подготовка номера к заселению']],
   [/cleaning service|мойка ковр|carpet clean|клининг/,['Химчистка мягкой мебели','Удаление пятен с ткани','Сушка ковров']],
   [/lighting and sound|банкетн|event and banquet/,['Монтаж сценических декораций','Прокладка кабелей освещения','Настройка звукового пульта']],
   [/greenhouse|plant nursery|теплиц|питомник/,['Высадка рассады в теплице','Настройка капельного полива','Подвязка растений']],
   [/cafe counter|espresso|бариста|кофейн/,['Помол кофе и настройка кофемолки','Взбивание молока паром','Очистка кофемашины']],
   [/bread bakery|bakery kitchen|baking area|пекарн|tandoor|тандыр|baking flatbread/,['Замес теста для хлеба','Ручная формовка лепёшек','Подготовка начинки для выпечки']],
   [/cake shop|cake decorat|кондитер|pastry shop/,['Замес теста для коржей','Приготовление крема','Сборка многослойных тортов']],
   [/grilling|шашлы|барбекю/,['Нарезка и маринование мяса','Подготовка овощей к грилю']],
   [/butcher|мясн|разделк\S* туш/,['Обвалка и жиловка мяса','Порционная нарезка мяса','Вакуумная упаковка мясной продукции']],
   [/commercial kitchen|restaurant|cafe kitchen|ресторан/,['Разделка и нарезка продуктов','Приготовление горячих блюд','Сервировка блюд']],
   [/warehouse|warehousing|logistics center|складск|логистическ/,['Приёмка и сканирование товара','Комплектация заказов','Маркировка и упаковка отправлений']],
   [/print shop|типограф|полиграф/,['Подготовка печатных форм','Резка и ламинирование бумаги','Переплёт изделий']],
   [/construction site|стройплощад|строительн\S* площадк/,['Монтаж опалубки','Вязка стальной арматуры','Укладка бетона']]
 ];
 const cache=new WeakMap();
 function build(l){
   const tags=Array.isArray(l.cats)&&l.cats.every(k=>TAX[k])?pairTags(l):'';
   const key=JSON.stringify([l.name,l.org,tags,l.task,l.context,l.ideas,l.processes?.map(p=>p.name)]);
   const old=cache.get(l);if(old?.key===key)return old;
   const known=[],possible=[],forbidden=new Set,positive=[];
   for(const [str,source] of [...(l.processes||[]).map(p=>[p.name,'Работники площадки']),[l.context,'Контекст'],[l.task,'Процессы']]){
     for(const text of parts(str)){
       const norm=fold(text), words=tokens(text);
       if(!words.length)continue;
       if(negative.test(norm)){
         // Negating a method ("нет сварки металла") does not ban the material.
         const methods=words.filter(k=>!k.startsWith(':')&&!['metal','plastic','wood','textile','steel','paper','glass','leather','electronics'].includes(k));
         for(const w of methods.length?methods:words)forbidden.add(w);
         continue;
       }
       if(uncertain.test(norm)||text.includes('?'))possible.push(text);
       else{known.push({text,source,terms:expand(words),kind:'known'});positive.push(norm)}
     }
   }
   let cues=fold([l.name,l.org,tags,...positive].join(' '));
   if(/(?:ремонт|сервис|продаж)\S* холодильн|(?:fridge|refrigerator) (?:shop|repair|store)|магазин холодильн/.test(cues)&&!/производств\S* холодильн|refrigerator (?:manufactur|factory)/.test(cues))cues=cues.replace(/(?:холодильн|fridge|refrigerat)\S*/g,'');
   const hints=uniq(rules.filter(([re])=>re.test(cues)).flatMap(([,arr])=>arr));
   const allowed=terms=>![...forbidden].some(t=>terms.has(t));
   const useful=text=>{
     if(negative.test(fold(text)))return false;
     const words=tokens(text);if(!words.length)return false;
     return allowed(expand(words))&&!known.some(k=>words.every(t=>k.terms.has(t)));
   };
   const local=hints.filter(useful).slice(0,6);
   const ideas=Array.isArray(l.ideas)?l.ideas:local;
   const rows=[...known.filter(k=>allowed(k.terms)),...uniq([...possible,...ideas]).filter(text=>typeof text==='string'&&useful(text)).map(text=>({text,source:'Гипотеза',terms:expand(tokens(text)),kind:'idea'}))];
   const result={key,local,rows,forbidden,display:ideas.filter(useful)};
   cache.set(l,result);return result;
 }
 function match(l,q){
   if(!q||!l||negative.test(fold(q)))return null;
   const query=tokens(q);if(!query.length)return null;
   const data=build(l);
   if(query.some(w=>data.forbidden.has(w)))return null;
   const row=data.rows.find(r=>query.every(w=>r.terms.has(w)));
   // Keep all search terms on one process. Distinct unrelated tasks cannot
   // be combined to infer a new method, e.g. cutting wood and welding steel.
   if(!row)return null;
   const {kind,source,text}=row;
   return {kind,source,text:text.length>130?text.slice(0,129).trimEnd()+'…':text};
 }
 return {match,ideas:l=>build(l).display.slice(),local:l=>build(l).local.slice()};
})();
function ctxLocal(l){return ctxIndex.local(l)}
function ctxMatch(l,q){return ctxIndex.match(l,q)}

/* Existing processes and user-verified context are kept apart from leads. */
function validContext(l){
 return (l.context===undefined||typeof l.context==='string'&&l.context.length<=4000)&&
  (l.ideas===undefined||Array.isArray(l.ideas)&&l.ideas.length<=24&&l.ideas.every(x=>typeof x==='string'&&x.trim()&&x.length<=280))
}
function contextIdeas(l){return ctxIndex.ideas(l)}
function ctxContains(s,q){return (' '+fold(s)+' ').includes(' '+fold(q)+' ')}
function ctxRecord(l,q){
 if(!fold(q))return null;
 const hit=ctxMatch(l,q);
 if(hit?.kind==='known')return hit;
 const meta=[l.name,l.org,l.address,l.city,countryName(l.country),l.country,l.contact,l.phone,l.extraPhone,l.email,l.telegram,l.role,l.district,l.note,aname(l.agent),pairTags(l),statusNames[l.status]];
 if(fold(meta.join(' ')).includes(fold(q)))return {kind:'field',text:'',source:'Карточка'};
 return hit
}
function ctxLabel(hit){
 if(!hit||hit.kind==='field')return '';
 return (hit.kind==='idea'?'Проверить':hit.source||'В карточке')+' · '+hit.text
}
function ctxDetailHit(l){
 if(f.q)return ctxRecord(l,f.q);
 const oid=f.matchOrder||(view==='orders'?f.orderId:'');
 const o=oid&&db.orders.find(x=>x.id===oid);
 if(o)for(const r of o.requirements){
  const result=contextRequirement(l,r);
  if(result?.hit&&(l.cats.length?l.cats:[null]).some(k=>matchCategory(l,k,o,r)&&matchesCat(l,k,f)))return result.hit
 }
}
function ctxNote(hit,cls=''){
 if(!ctxLabel(hit))return '';
 return '<small class="ctxReason '+(hit.kind==='idea'?'maybe':'known')+' '+cls+'" title="'+esc(ctxLabel(hit))+'">'+esc(ctxLabel(hit))+'</small>'
}
function ctxHeader(){
 const agents=view==='agents',label=agents?'Имя, страна или телефон':'Процесс, материал, локация…';
 const ideas=!agents&&f.q?btn('query','ideas',ico('sparkles',13)+'<span>Гипотезы</span>','s5ideas',
  'Включать гипотезы в результаты поиска','aria-pressed="'+(!f.noIdeas)+'"'):'';
 return '<div class="s5search" role="search"'+attr('query')+'>'+ico('search',14)+
  inp('siteQuery',f.q,label,'id="siteQuery" data-act="query" type="search" autocomplete="off" maxlength="300" enterkeyhint="search" aria-label="'+
    (agents?'Поиск агентов':'Поиск по локациям и контексту')+'"')+ideas+
  (f.q?ib('query','clear','x','Очистить поиск','s5clear',13):'')+'</div>'
}
// Keep one history entry for a typing session. A fresh render must not interrupt typing.
let s5timer;
function s5apply(field,mode=''){
 if(!field?.isConnected||fly&&fly!=='popover')return;
 if(fly==='popover')closeFloat();
 clearTimeout(s5timer);
 const q=field.value.trim();
 const noIdeas=!q||view==='agents'?'':mode==='ideas'?(f.noIdeas?'':'1'):f.noIdeas;
 if(q!==f.q||f.noIdeas!==noIdeas){
  if(!field.dataset.tracked){track();field.dataset.tracked='1'}
  f={...f,q,noIdeas};mapFocus='';globePosition=null;groupRows=null;checked.clear();
 }
 function refresh(){
  s5timer=null;
  if(!field.isConnected||fly)return;
  if(picked?.type==='loc'&&!filtered().some(l=>l.id===picked.id))picked=null;
  if(picked?.type==='agent'&&view==='agents'&&q){
   const a=db.agents.find(a=>a.id===picked.id);
   if(!a||!fold([a.name,countryName(a.country),a.phone].join(' ')).includes(fold(q)))picked=null
  }
  const active=document.activeElement,editing=active===field,raw=field.value,tracked=field.dataset.tracked;
  const {selectionStart:start,selectionEnd:end,selectionDirection:dir}=field;
  const restoreIdeas=active?.matches('.s5ideas');
  render(true);
  const fresh=$('#siteQuery');
  if(!fresh)return;
  if(restoreIdeas&&mode!=='clear'){
   $('.s5ideas')?.focus({preventScroll:true});return
  }
  if(editing||mode==='clear'){
   fresh.value=raw;
   if(tracked)fresh.dataset.tracked='1';
   fresh.focus({preventScroll:true});
   fresh.setSelectionRange(start,end,dir)
  }
 }
 if(mode)refresh();else s5timer=setTimeout(refresh,view==='map'?175:95)
}
function ctxSearch(k=''){
 if(fly&&fly!=='popover')return;
 if(fly==='popover')closeFloat();
 const field=$('#siteQuery');
 if(!field)return;
 if(k==='clear')field.value='';
 if(k==='clear'||k==='ideas')s5apply(field,k);
 else field.focus({preventScroll:true})
}
document.addEventListener('focusin',e=>{
 if(e.target.id!=='siteQuery')return;
 if(!fly&&$('form.rate5')?.dirty5){e.target.blur();act('query','',e.target);return}
 if(!fly)closeInlineRate(false);
 if(fly==='popover')closeFloat();
 else if(fly){e.target.blur();act('query','',e.target)}
});
document.addEventListener('focusout',e=>{
 if(e.target.id==='siteQuery'&&e.target.isConnected)delete e.target.dataset.tracked
});
document.addEventListener('input',e=>{
 if(e.target.id==='siteQuery'&&!e.isComposing)s5apply(e.target)
});
document.addEventListener('compositionstart',e=>{
 if(e.target.id==='siteQuery'){clearTimeout(s5timer);s5timer=null}
});
document.addEventListener('compositionend',e=>{
 if(e.target.id==='siteQuery')s5apply(e.target)
});
document.addEventListener('keydown',e=>{
 if(!e.target.closest('.s5search')||e.isComposing)return;
 if(e.key==='Escape'){
  e.preventDefault();e.stopImmediatePropagation();
  if($('#siteQuery')?.value||f.q)act('query','clear',e.target);else e.target.blur()
 }else if(e.target.id==='siteQuery'&&e.key==='Enter'){
  e.preventDefault();s5apply(e.target,'submit');$('#siteQuery')?.blur()
 }else if(e.target.id==='siteQuery'&&e.key==='Tab'&&s5timer){
  s5apply(e.target,'tab')
 }
});
function contextBlock(l){
 const ideas=contextIdeas(l),query=ctxDetailHit(l);
 if(query?.kind==='idea')ideas.sort((a,b)=>Number(b===query.text)-Number(a===query.text));
 return '<div class="block ctxCard">'+lineTitle('Контекст локации',ib('ctxOpen',l.id,'pencil','Изменить контекст'))+
  (l.context?'<p class="bodytext ctxVerified">'+esc(l.context)+'</p>':'')+(l.task?'<p class="bodytext ctxTask">'+esc(l.task)+'</p>':'')+
  (ideas.length?'<div class="ctxCaption">'+ico('circle-dashed',13)+'Проверить на площадке</div>'+ideas.slice(0,2).map(s=>'<div class="ctxHint">'+esc(s)+'</div>').join(''):'')+
  '<div class="actions">'+btn('ctxOpen',l.id,ico(l.context?'list-checks':'plus',14)+(l.context?'Проверить идеи':'Заполнить вручную'),'btn')+
  btn('ctxAI',l.id,ico('sparkles',14)+'Через LLM','txt link')+'</div></div>'
}
function ctxSuggestion(value,i){
 return '<div class="ctxSuggestion">'+inp('candidate',value,'Например, гибка листовой стали','maxlength="280" aria-label="Гипотеза '+(i+1)+'"')+
  ib('ctxConfirm','','check','Подтвердить процесс и перенести в контекст','ctxYes',15)+ib('ctxDrop','','x','Удалить гипотезу','',15)+'</div>'
}
function ctxRows(values){
 return values.length?values.map(ctxSuggestion).join(''):'<p class="muted">Нет гипотез. Можно добавить свою или запросить идеи у модели.</p>'
}
function ctxEditor(l,standalone){
 return '<section id="site-context" class="ctxEditor '+(standalone?'':'formblock')+'">'+
  (standalone?'<div class="ctxBase"><b translate="no">'+esc(l.name)+'</b>'+(l.task?'<p class="muted">'+esc(l.task)+'</p>':'')+'</div>':lineTitle('Контекст локации'))+
  field('Что точно есть на площадке','<textarea name="context" maxlength="4000" rows="3" placeholder="Опишите цеха, материалы и операции. Например, в цехе холодильников режут и гнут листовую сталь.">'+esc(l.context)+'</textarea>')+
  '<div class="sectitle"><span class="ctxMaybe">Что ещё можно снять</span>'+btn('ctxToggleLLM','',ico('sparkles',14)+'Сгенерировать через LLM','btn ctxGenerate')+'</div>'+
  '<div id="ctxLLM" hidden></div><p class="muted ctxGuidance">Гипотезы видны в поиске. После проверки нажмите галочку, чтобы перенести процесс в подтверждённый контекст.</p>'+
  '<div id="ctxIdeas">'+ctxRows(contextIdeas(l))+'</div><div class="ctxActions">'+btn('ctxAdd','',ico('plus',13)+'Гипотеза','txt link')+
  btn('ctxLocal','',ico('list-restart',14)+'Подобрать по описанию','txt')+'</div><div id="ctxMsg" role="status"></div></section>'
}
function ctxOpen(key,ai){
 const l=findLoc(key);if(!l)return;
 modal('context','Контекст локации',ctxEditor(l,true),'Сохранить',true);
 edit={id:l.id};
 if(ai)ctxToggleLLM()
}
function currentSite(){
 const el=$('#modal').elements,l=findLoc(edit.id);
 return {...l,name:el.namedItem('name')?.value??l?.name??'',task:el.namedItem('task')?.value??l?.task??'',org:el.namedItem('org')?.value??l?.org??'',cats:edit.cats||l?.cats||[],context:el.context.value.trim()}
}
function ctxUpdateInputs(x){
 if(!['context','loc'].includes(fly)||!edit)return;
 if(x.name==='candidate')edit.changedIdeas=true;
 if(!edit.changedIdeas&&['context','name','task','catChild','org'].includes(x.name)){
   const l=currentSite();
   if(!l.ideas)$('#ctxIdeas').innerHTML=ctxRows(contextIdeas(l));
 }
}
function ctxReadRows(){
 return $$('[name=candidate]',menu).map(el=>el.value.trim()).filter(Boolean)
}
function addCtxRows(values,empty=false){
 const list=ctxReadRows(),before=list.length,l=currentSite(),seen=new Set([...list,l.context,l.task].map(fold));
 if(empty&&list.length>=24)return ctxMsg('Можно сохранить до 24 гипотез.');
 for(let s of values){
   if(list.length>=24)break;
   const t=fold(s);
   if(t&&!seen.has(t)&&!ctxContains(l.context,t)&&!ctxContains(l.task,t)){list.push(s);seen.add(t)}
 }
 if(empty)list.push('');
 if(before===list.length)return ctxMsg(list.length>=24?'Сохранено 24 гипотезы. Уберите ненужные, чтобы добавить новые.':'Новых гипотез нет.');
 $('#ctxIdeas').innerHTML=ctxRows(list);edit.changedIdeas=inForm=true;
 if(empty){ctxMsg('');$('#ctxIdeas .ctxSuggestion:last-child input').focus()}
 else ctxMsg('Добавлено гипотез · '+(list.length-before)+'. Проверьте их перед сохранением.');
}
function ctxDraftValues(d,old){
 const result={context:(d.context??old?.context??'').trim()};
 if(edit?.changedIdeas)result.ideas=uniq(ctxReadRows()).filter(s=>!ctxContains(result.context,s));
 return result
}
function ctxSubmit(d){
 const l=findLoc(edit.id);if(!l)return;
 const patch=ctxDraftValues(d,l);
 if(!validContext(patch))return error('Проверьте длину контекста и список гипотез.');
 if(patch.context!==(l.context||'')||('ideas' in patch&&JSON.stringify(patch.ideas)!==JSON.stringify(l.ideas))){
  Object.assign(l,patch);log('loc',l.id,l.name,'Контекст обновлён','Гипотез для проверки · '+contextIdeas(l).length);
 }
 commit('Контекст сохранён')
}
function ctxMsg(t,bad=false){
 const target=$('#ctxMsg',menu);if(!target)return;target.textContent=t;target.classList.toggle('ctxErr',bad)
}
function ctxAction(a,k,el){
 switch(a){
  case 'ctxOpen':case 'ctxAI':return ctxOpen(k,a==='ctxAI');
  case 'ctxToggleLLM':return ctxToggleLLM();
  case 'ctxAdd':return addCtxRows([],true);
  case 'ctxLocal':return addCtxRows(ctxLocal(currentSite()));
  case 'ctxCopy':return ctxCopy();
  case 'ctxRun':return ctxRun();
  case 'ctxPaste':return ctxPaste();
  case 'ctxConfirm':case 'ctxDrop':{
   const row=el.closest('.ctxSuggestion'),value=$('input',row).value.trim();
   if(a==='ctxConfirm'){
    const x=$('[name=context]',menu);
    if(!value)return ctxMsg('Сначала заполните гипотезу.',true);
    const str=[x.value.trim(),value].filter(Boolean).join('\n');
    if(str.length>4000)return ctxMsg('Сократите описание. Максимум 4 000 знаков.',true);
    x.value=str;ctxPromptSync();
   }
   row.remove();
   if(!$('.ctxSuggestion',menu))$('#ctxIdeas').innerHTML=ctxRows([]);
   edit.changedIdeas=inForm=true;ctxMsg(a==='ctxConfirm'?'Процесс добавлен в контекст. Сохраните карточку.':'');return
  }
 }
}
