/* Reference examples describe the taxonomy only. They never populate location
   evidence, permission, availability, rate or capacity. Entries use taxonomy
   names rather than the mutable display order of rows in the picker. */
const families9={
 'Food and Beverage':['Еда и напитки','utensils'],
 'Industrial Manufacturing':['Промышленное производство','factory'],
 'Construction and Hardware':['Строительство и монтаж','hammer'],
 'Repair Services':['Ремонт и обслуживание','wrench'],
 'Agriculture and Farming':['Сельское хозяйство','sprout'],
 'Cleaning and Sanitation':['Клининг и переработка','spray-can'],
 'Retail and Consumer Goods':['Розничная торговля','shopping-bag'],
 'Automotive and Transport':['Автосервис и транспорт','car-front'],
 'Creative Workshops':['Ремесленные мастерские','origami'],
 'Printing and Design':['Печать и дизайн','printer'],
 'Clothing and Fashion':['Одежда и мода','shirt'],
 'Warehousing and Logistics':['Склады и логистика','warehouse'],
 'Hospitality':['Гостиничный сервис','hotel'],
 'Energy and Utilities':['Энергетика и коммунальные услуги','zap'],
 'Entertainment and Events':['Мероприятия и банкеты','party-popper']
};
const categoryWork9={
 'Bakery':['Деление теста, формовка булочек','Работа с мягким тестом, порционирование'],
 'Bakery Kitchen':['Взвешивание ингредиентов, замес, подготовка начинок','Работа с весами и миксером'],
 'Baking Area':['Посадка заготовок в печь, проверка корочки','Перемещение противней, контроль выпечки'],
 'Bread Bakery':['Формовка хлеба и лепёшек, выпечка в тандыре','Ручная работа с тестом, выпечка самсы'],
 'Butcher Shop':['Обвалка мяса, отделение жил, порционная нарезка','Разделка туш, точные движения при нарезке'],
 'Cafe Counter':['Помол кофе, настройка эспрессо, латте-арт','Работа бариста, дозирование и взбивание молока'],
 'Cafe Kitchen':['Подготовка ингредиентов, сборка сэндвичей','Одновременное приготовление нескольких заказов'],
 'Cake Shop':['Нанесение крема, сборка торта, украшение','Точная дозировка, фигурный декор'],
 'Cheese Factory':['Формование сырного зерна, укладка в формы','Работа с прессом, проверка текстуры'],
 'Chicken Shop':['Разделка птицы, подготовка филе','Отделение мяса от костей, сортировка частей'],
 'Commercial Kitchen':['Подготовка продуктов партиями, фасовка блюд','Работа с промышленной кухонной техникой'],
 'Dry Fruit Factory':['Удаление косточек, калибровка, упаковка сухофруктов','Ручная сортировка мелких плодов'],
 'Fish Market':['Чистка рыбы, разделка филе, удаление костей','Работа с влажными и скользкими продуктами'],
 'Food Stall':['Приготовление шашлыка, гриль, сборка порции','Готовка и выдача в тесном пространстве'],
 'Market':['Взвешивание, отбор продуктов, выкладка','Работа с разными товарами в торговом зале'],
 'Market Stall':['Набор товара из ящиков, взвешивание, фасовка','Комплектация у прилавка, расчёт порций'],
 'Pastry Shop':['Раскатка слоёного теста, наполнение пирожных','Формовка небольших кондитерских изделий'],
 'Restaurant':['Приготовление блюд, нанесение соуса, подача','Сервировка и координация работы кухни'],
 'Electronics Factory':['Монтаж компонентов, пайка плат, контроль контактов','Точная сборка электроники и проверка качества'],
 'Hardware Factory':['Штамповка крепежа, сборка петель','Обработка металла, производство фурнитуры'],
 'Manufacturing Factory':['Сборка дверей, котлов или бытовой техники','На заводе холодильников уточните, есть ли гибка листового металла или ковка металлической фурнитуры'],
 'Metal Fabrication Workshop':['Раскрой, гибка и сварка металла','Изготовление рам, ковка металлических деталей'],
 'Machine Shop':['Токарная обработка, фрезеровка деталей','Металлообработка, измерение допусков'],
 'Metal Hardware Building Materials Manufacturing':['Резка стального профиля, штамповка кронштейнов','Металлоконструкции, крепёж для строительства'],
 'Packaging Factory':['Высечка картона, фальцовка и склейка коробок','Работа с листовым материалом, изготовление упаковки'],
 'Paper Mill':['Проверка полотна, намотка и нарезка рулонов','Контроль толщины и качества бумаги'],
 'Pillow Factory':['Наполнение подушек, взвешивание, зашивка чехлов','Текстиль, работа с мягким наполнителем'],
 'Plastic Bag Factory':['Раскрой плёнки, запайка швов, проверка пакетов','Тонкий пластик, гибкая упаковка'],
 'Plastic Factory':['Литьё пластика, удаление облоя, проверка формы','Работа с формами и полимерными деталями'],
 'Plastic Rubber Foam Products Manufacturing':['Резка поролона, подгонка резиновых уплотнений','Гибкие полимеры, вспененные материалы'],
 'Screens Remanufacturing':['Снятие повреждённого стекла, совмещение слоёв дисплея','Восстановление экранов, точное позиционирование'],
 'Electromechanical Workshop':['Сборка электродвигателей, соединение проводки','Катушки, обжим клемм, проверка узлов'],
 'Electronics Workshop':['Сборка прототипов, пайка, монтаж в корпус','Мелкие серии электроники, проверка схем'],
 'Mechanical Workshop':['Разборка узла, замена подшипников, центровка','Ручная подгонка металлических деталей'],
 'Leather Goods':['Сборка сумок, установка кнопок и пряжек','Кожа, монтаж металлической фурнитуры'],
 'Leather Workshop':['Раскрой кожи, прошивка и полировка кромок','Ручной шов, обработка лекал'],
 'Sewing Factory':['Стачивание деталей, обработка швов на оверлоке','Пошив одежды, подача ткани под иглу'],
 'Shoe Manufacturing':['Затяжка верха на колодку, установка подошвы','Работа с кожей, резиной и клеем'],
 'Textile Soft Goods Manufacturing':['Раскрой ткани, обработка края, проверка швов','Пошив домашнего текстиля, большие полотна'],
 'Construction Company':['Подготовка комплектов, замер и подгонка конструкций','Работа монтажной бригады в цехе и на объекте'],
 'Construction Site':['Сборка опалубки, вязка арматуры, кладка','Работа со сталью и строительными материалами на объекте'],
 'Electrician':['Разметка трасс, прокладка кабеля, установка коробок','Электромонтаж, подготовка проводки'],
 'Paint Shop':['Подготовка поверхности, маскировка и окраска','Нанесение покрытия на дерево или металл'],
 'Plumbing Company':['Нарезка труб, соединение фитингов, подгонка узлов','Монтаж трубопроводов из пластика или металла'],
 'Renovation Company':['Подготовка стен, укладка плитки, монтаж плинтусов','Отделочные работы, разметка и выравнивание'],
 'Appliance Repair':['Диагностика холодильников и стиральных машин','Разборка корпусов, замена узлов бытовой техники'],
 'Computer Repair':['Разборка ноутбука, замена памяти и накопителя','Крепёж, кабели и разъёмы компьютеров'],
 'Electronics Repair Bench':['Пайка разъёмов на плате, осмотр под микроскопом','Тонкая работа пинцетом с мелкими компонентами'],
 'Electronics Repair Station':['Подключение щупов, измерения, проверка модулей','Стендовая диагностика электроники'],
 'Electronics Repair Workshop':['Поиск неисправности, замена платы, сборка корпуса','Полный цикл ремонта устройства'],
 'Furniture Reupholstery':['Снятие обивки, раскрой ткани и перетяжка мебели','Мебельный текстиль, поролон, деревянный каркас'],
 'Instrument Repair':['Разборка прибора, регулировка механизма, проверка','Точная настройка и замена мелких деталей'],
 'Locksmith':['Разметка и установка дверной фурнитуры','Подгонка металлических деталей и ручек'],
 'Outdoor Repair Station':['Осмотр оборудования на месте, замена деталей','Выездной ремонт, работа инструментом на улице'],
 'Phone Repair Shop':['Замена экрана телефона, пайка разъёмов, проверка платы','Ремонт смартфонов, работа с хрупкими деталями'],
 'Shoe Repair Stall 01':['Замена набоек и мелкой фурнитуры обуви','Быстрый ремонт за компактным верстаком'],
 'Shoe Repair Store':['Восстановление подошвы, прошивка кожи, полировка','Ремонт обуви, сочетание ручных и машинных операций'],
 'Watch Repair Station':['Установка стрелок, сборка механизма, проверка хода','Часовая микромеханика, работа под увеличением'],
 'Agriculture Farm':['Уход за посадками, сбор и сортировка урожая','Полевые работы с растениями на открытом воздухе'],
 'Greenhouse':['Прививка, обрезка и подвязка растений в теплице','Тонкая работа с побегами, настройка полива'],
 'Plant Nursery':['Черенкование, пересадка саженцев, формирование корней','Рассада, работа с почвой и горшками'],
 'Cleaning Service':['Мойка ковров, химчистка обивки, уборка полов','Управление уборочной техникой, удаление пятен'],
 'Laundry Packing Station':['Складывание, сортировка и упаковка белья','Работа со стопками текстиля и маркировкой'],
 'Laundry Shop':['Удаление пятен, стирка, отпаривание одежды','Уход за тканями, работа с гладильным прессом'],
 'Recycling Center':['Приёмка, сортировка и прессование вторсырья','Разделение бумаги, пластика и металла'],
 'Recycling Workshop':['Дробление пластика, гранулирование, настройка оборудования','Переработка полимеров, контроль гранул'],
 'Recycling Yard':['Разборка изделий, отбор и взвешивание металлолома','Сортировка крупного вторсырья на открытой площадке'],
 'Electronics Shop':['Настройка демонстрационной техники, подбор кабелей','Подключение и проверка электроники'],
 'Flower Shop':['Подрезка стеблей, сборка и упаковка букета','Флористика, работа с хрупкими материалами'],
 'Furniture Store':['Установка полок и ручек, сборка витринных образцов','Мебельная фурнитура, подгонка деталей'],
 'Hardware Store':['Подбор метизов, отмеривание и резка материалов','Сортировка крепежа и работа с мерным товаром'],
 'Phone Accesories Store':['Наклейка защитного стекла, установка чехла','Точное совмещение аксессуаров с экраном телефона'],
 'Watch Store':['Подбор размера браслета, установка ремешка','Мелкая фурнитура и настройка часов'],
 'Auto Repair':['Диагностика двигателя, ремонт тормозов автомобиля','Сервис узлов авто, работа с металлическими деталями'],
 'Bicycle Repair':['Правка колеса, подгонка цепи, замена тросов','Настройка велосипедной механики'],
 'Car Detailing':['Мойка кузова, полировка, чистка салона','Обработка поверхностей, уход за обивкой авто'],
 'Garage':['Осмотр автомобиля, обслуживание колёс и подвески','Работа с инструментом в гаражном боксе'],
 'Scooter Repair Shop':['Проверка проводки, замена шин, регулировка тормозов','Сервис самокатов и скутеров'],
 'Candle Studio':['Установка фитиля, заливка воска, отделка свечей','Дозирование в форму, мелкий декор'],
 'Craft Studio':['Вышивка, резьба по дереву, ручной декор','В кузнечной мастерской возможна художественная ковка металла'],
 'Handcraft Workshop':['Плетение, прошивка и сборка изделий вручную','Ремесло, работа с нитями и мелкими элементами'],
 'Jewelry Handicraft':['Формовка, пайка и полировка ювелирных изделий','Драгоценные металлы, тонкая ручная работа'],
 'Marquetry':['Вырезание шпона, подбор волокон, инкрустация','Точная резка и совмещение фрагментов дерева'],
 'Mosaic Workshop':['Подгонка фрагментов и выкладка мозаики','Стекло, керамика, сборка рисунка по образцу'],
 'Pottery Studio':['Формовка глины на круге, роспись, глазурование','Керамика, управление формой мягкого материала'],
 'Woodworking Shop':['Распил, сверление, шлифовка и сборка изделий','Деревообработка, столярные соединения'],
 'Art Framing':['Подгонка багета, нарезка паспарту, сборка рам','Работа со стеклом, картоном и деревом'],
 'Clothing Printing':['Нанесение рисунка на ткань, совмещение трафарета','Печать на одежде, работа с термопрессом'],
 'Print Shop':['Печать, резка, ламинация и переплёт','Полиграфия, обработка бумаги'],
 'Sign Shop':['Сборка объёмных букв, монтаж подсветки вывесок','Гибка металла, резка акрила, проводка'],
 'Wrap Shop':['Раскрой и разглаживание виниловой плёнки','Оклейка криволинейных поверхностей'],
 'Alterations Studio':['Подгонка одежды, замена молний, подшив брюк','Ремонт одежды, работа со швейной машиной'],
 'Bridal Atelier':['Примерка, подгонка корсета, пришивание кружева','Свадебные платья, ручная вышивка и бисер'],
 'Clothing Store':['Отпаривание одежды, оформление витрин, выкладка','Складывание ткани, работа с манекенами'],
 'Department Store Distribution':['Сортировка поставок по отделам, сборка тележек','Внутренняя логистика магазина'],
 'Logistics Center':['Сканирование, сортировка и перемещение грузов','Складская приёмка, погрузка и отгрузка'],
 'Logistics Fulfillment Center':['Подбор товаров, комплектация, упаковка и маркировка','Сборка интернет-заказов, проверка состава'],
 'Bed and Breakfast Bnb':['Подготовка завтрака, сервировка, смена белья','Сочетание кухни и ухода за гостевыми комнатами'],
 'Hotel':['Комплектация тележки, смена текстиля, уборка зон общего пользования','Работа гостиничной службы на этаже'],
 'Hotel Room':['Заправка кровати, уборка номера, чистка паром','Работа горничной, пылесос и пароочиститель'],
 'Water Production':['Контроль розлива, укупорка и проверка бутылок','Фасовка воды, работа с тарой'],
 'Solar Farm':['Проверка креплений, осмотр панелей, очистка поверхности','Обслуживание солнечных модулей на открытом воздухе'],
 'Other – event and banquet venues':['Монтаж сцены, настройка света и звука','Работа с декорациями и оборудованием банкетного зала']
};

// Search the reference examples through the same bilingual vocabulary that the
// location index uses. These isolated entries contain only ideas and cannot
// change a location or appear in the order's real coverage calculation.
const categoryHints9=new Map();
function exampleHit9(title,q){
 const notes=categoryWork9[title];
 if(!notes||!q)return false;
 if((' '+fold(notes.join(' '))).includes(' '+q))return true;
 if(!categoryHints9.has(title)){
  const ideas=notes.flatMap(line=>line.split(', '));
  if(title==='Manufacturing Factory')ideas.push('Производство холодильников','Ковка металла для фурнитуры холодильников');
  categoryHints9.set(title,{cats:[],ideas})
 }
 return !!ctxMatch(categoryHints9.get(title),q)
}
function categoryHint9(row){
 const words=categoryWork9[row.title];
 const h=row.hit;
 const link=h?.kind==='known'?'В карточке':h?.kind==='idea'?'Уточнить':null;
 const details=words?'<span>'+esc(words[0])+'</span><small>'+esc(words[1])+'</small>':'';
 const match=link?'<small class="actual9">'+link+' · '+esc(h.text)+'</small>':'';
 return '<span class="example9">'+details+match+'</span>'
}
// Batch tags stay on the editing rows. They do not become part of the order.
// A manual change, explicit hours or a lock removes a row from batch undo.
function untouched11(r,row){
 const d=row?.dataset;
 return !!d?.add11&&d.frozen!=='true'&&d.req11===ordKey(r)&&d.hours11===String(r.hours||0)
}
function batchRows11(reqs,rows){
 const tags=new Map;
 reqs.forEach((r,i)=>{
  const row=rows[i],d=row?.dataset;
  if(!d?.add11)return;
  if(!untouched11(r,row)){delete d.add11;return}
  tags.set(ordKey(r),{kind:d.add11,i})
 });
 return tags
}
// Bulk L1 = one requirement per unrepresented family. Concrete child
// selections, including pinned sites and manually specified tasks, count.
function batchPlan11(entries,reqs,tags,parent='',single=false){
 const missing=[],undo=[],replace=[];
 const kind=single?'one':parent?'L2':'L1';
 for(const group of entries){
  if(parent&&parent!==group.parent)continue;
  const existing=reqs.filter(r=>r.l1===group.parent);
  if(kind!=='L2'){
   if(!existing.length){
    const topic=group.children.find(x=>x.topic)?.topic||'';
    missing.push({l1:group.parent,l2:null,topic,hours:''})
   }
   for(const r of existing){
    const tag=tags?.get(ordKey(r));
    if(tag&&(tag.kind==='L1'||single&&tag.kind==='one'))undo.push(tag.i)
   }
  }else{
   for(const r of existing){
    const tag=tags?.get(ordKey(r));
    if(r.l2==null){
     if(tag&&(!r.topic||group.children.every(c=>c.topic===r.topic)))replace.push(tag.i);
     else if(!r.topic&&!r.siteId)return {blocked:true}
    }
   }
   for(const child of group.children){
    const selected=existing.filter(r=>r.l2===child.k);
    if(!selected.length)missing.push({l1:parent,l2:child.k,topic:child.topic,hours:''});
    for(const r of selected){
     const tag=tags?.get(ordKey(r));
     if(tag?.kind==='L2')undo.push(tag.i)
    }
   }
  }
 }
 return {kind,add:missing,remove:missing.length?replace:undo}
}
function batchButton11(plan,parent=''){
 if(plan.blocked)return '<span>В заказе уже есть общая строка L1</span>';
 const {kind,add,remove}=plan;
 const active=!!(add.length||remove.length);
 const caption=add.length?(remove.length?'Заменить L1 на '+add.length+' L2':'Выбрать все '+kind):
  remove.length?'Снять выбор '+kind:'Все '+kind+' выбраны';
 const desc=add.length?(parent?'Каждая L2 отдельной строкой':'По одной строке на каждую L1, любая L2')+' · Добавится '+add.length:
  remove.length?'Убрать только добавленные вместе строки без правок · '+remove.length:'Все категории уже представлены в заказе';
 return btn('ordLiveBulk11',parent,ico(add.length?'plus':active?'x':'check',14)+caption,
  'batch11'+(add.length?' add11':''),'','title="'+esc(desc)+'"'+(active?'':' disabled'))
}
function applyBatch11(action,parent,rows){
 const reqs=orderFields8().requirements,tags=batchRows11(reqs,rows);
 const entries=edit.groups11||[],single=action==='ordLiveGroup11';
 const plan=batchPlan11(entries,reqs,tags,parent,single);
 if(plan.blocked||!plan.add.length&&!plan.remove.length)return false;
 const blanks=reqs.flatMap((r,i)=>!r.l1&&!r.topic&&!r.hours&&!r.siteId?[i]:[]);
 const slots=plan.remove.concat(blanks);
 if(rows.length+plan.add.length-slots.length>TAX.length){
  toast('В заказе до '+TAX.length+' требований. Сузьте выбор или уберите лишние строки.');return false
 }
 if(!plan.add.length)for(const i of plan.remove)rows[i].remove();
 else{
  const added=plan.add.map(r=>ordRow(r).replace('<div ','<div data-add11="'+plan.kind+'" data-req11="'+esc(ordKey(r))+'" data-hours11="0" '));
  for(const i of slots){
   if(!added.length)break;
   rows[i].outerHTML=added.shift()
  }
  if(added.length)$('#ordReqs').insertAdjacentHTML('beforeend',added.join(''))
 }
 return true
}
function groupCatalog9(o,rows,renderRow,actions){
 const q=fold(edit.query);
 const groups=new Map();
 for(const r of rows){
   if(!groups.has(r.parent))groups.set(r.parent,[]);
   groups.get(r.parent).push(r)
 }
 if(!edit.l1Open9)edit.l1Open9=new Set();
 if(edit.search9!==q){edit.search9=q;edit.l1Hidden9=new Set()}
 const entries=[...groups].map(([parent,children])=>{
   const locs=uniq(children.flatMap(r=>r.ls.map(l=>l.id))).length;
   const n=o.requirements.filter(r=>r.l1===parent).length;
   return {parent,children,locs,n}
 });
 // Do not reshuffle groups while the user is selecting multiple rows.
 entries.sort((a,b)=>b.locs-a.locs||a.parent.localeCompare(b.parent,'en'));
 edit.groups11=entries;
 const rendered=entries.map((entry,index)=>{
   const {parent,children,locs,n}=entry;
   const [label,icon]=families9[parent]||['','layers'];
   const shown=q?!edit.l1Hidden9.has(parent):edit.l1Open9.has(parent);
   const uid='l1items9-'+index;
   const toggle=btn('ordLiveBranch',parent,
    ico('chevron-right',14,'turn9')+'<span class="catIcon8">'+ico(icon,16)+'</span>'+
    '<span class="branchName9"><b>'+esc(parent)+'</b><small>'+esc(label)+'</small></span>'+
    (n?'<span class="picked9" title="Выбрано в этой категории">'+ico('check',12)+n+'</span>':'')+
    '<span class="branchMeta9"><span>'+children.length+' L2</span><small>'+sites(locs)+'</small></span>',
    'branch9',parent+' · '+children.length+' L2 · '+sites(locs)+(n?' · Выбрано '+n:''),
    'aria-controls="'+uid+'" aria-expanded="'+shown+'"');
   const pick=batchPlan11([entry],o.requirements,edit.batch11,parent,true);
   const checked=!!pick.remove.length;
   const control=checked||!n?btn('ordLiveGroup11',parent,ico(checked?'check':'plus',15),'groupPick11'+(checked?' chosen':''),
    (checked?'Убрать L1 · ':'Выбрать L1 · ')+parent,'aria-pressed="'+checked+'"'):'';
   const line='<div class="group11">'+toggle+control+'</div>';
   const sub=shown&&children.length>1?'<div class="childTools11"><small>По строке на каждую L2</small>'+
    batchButton11(batchPlan11([entry],o.requirements,edit.batch11,parent),parent)+'</div>':'';
   return line+'<div class="children9" id="'+uid+'"'+(shown?'':' hidden')+'>'+sub+(shown?children.map(renderRow).join(''):'')+'</div>'
 }).join('');
 const guide=entries.length?'<div class="catTop8 treeTop9"><span>L1 · '+entries.length+' <i></i> L2 · '+rows.length+'</span>'+
  '<span class="groupNote11">По одной строке на L1</span>'+batchButton11(batchPlan11(entries,o.requirements,edit.batch11))+'</div>':'';
 return actions+guide+rendered+(!rows.length?'<div class="ordMiss">Категории не найдены. Измените поиск или ограничения.</div>':'')
}
function toggleFamily9(key){
 const target=fold(edit.query)?edit.l1Hidden9:edit.l1Open9;
 if(target.has(key))target.delete(key);else target.add(key);
 updateLive7();
 const button=$$('.branch9',$('#live7')).find(el=>el.dataset.key===key);
 button?.focus({preventScroll:true})
}

