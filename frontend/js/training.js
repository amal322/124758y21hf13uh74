/* Isolated workspace fixture. Only the public shape, taxonomy, site labels,
   city and IDs come from the original seed. Never read the operator's db. */
function trainingDb16(){
 const data=normalize(clone(SEED)),today=day(),until=opPlus15(today,90);
 const customer={id:'train16_client',name:'Учебная студия',contact:'Учебный координатор',role:'Заказчик',
  email:'orders@training.invalid',notes:'Учебный профиль. Все задания, контакты и документы вымышлены.'};
 data.training16=true;data.customers=[customer];
 data.events=[];data.runs15=[];data.scenarios15=[];data.drafts12=[];
 data.agents=data.agents.map((a,i)=>({id:a.id,country:a.country,name:'Учебный агент '+(i+1),phone:'',note:'Тренировочная команда'}));

 // Windows, workers and per-device output are independent of the market tier.
 // Both tasks describe the same workshop. Staff counts must not be added.
 const sites={
  soro:[39.6508,66.9836,'09:00','18:00',9,4,'green','normal',3,'Уборка номеров','Чистка текстиля паром','Сортировка белья и работа с ручным пылесосом'],
  assahih:[39.3912,67.2453,'10:00','22:00',14,4,'yellow','normal',3.5,'Сервировка столов','Подготовка зала','Раскладка посуды, складывание салфеток и сборка декора',true],
  isbon:[39.6367,66.9324,'08:00','17:30',18,6,'green','high',4.5,'Сортировка макулатуры','Упаковка вторсырья','Разделение бумаги и картона, укладка и маркировка тюков'],
  fresco:[39.6934,66.9905,'08:00','20:00',5,3,'yellow','normal',3,'Работа за стойкой','Приготовление напитков','Взвешивание кофе, работа с кофемашиной и выдача заказов'],
  moyka:[39.6362,66.9615,'08:30','18:00',9,5,'green','high',3.25,'Мойка ковров','Подготовка к сушке','Очистка ворса щётками, промывка и скручивание рулонов'],
  avto:[39.6615,66.9304,'08:00','18:00',6,5,'yellow','high',4,'Ремонт автомобилей','Диагностика узлов','Работа ручным инструментом, разборка и сборка деталей',true],
  mebel:[39.6519,66.9368,'11:30','18:30',10,3,'green','high',3.5,'Перетяжка мебели','Раскрой обивки','Снятие обивки и крепление мебельной ткани к каркасу',true],
  teplica:[39.6141,66.8917,'08:30','18:00',8,5,'green','normal',2.75,'Уход за растениями','Сортировка урожая','Подвязка стеблей, осмотр листьев и ручной сбор плодов'],
  samsa:[39.6552,66.9524,'08:00','19:00',20,5,'green','high',3,'Выпечка хлеба','Формовка теста','Подготовка теста, раскатка, выпечка и укладка изделий на подносы'],
  phones:[39.6648,66.9462,'10:00','19:00',4,4,'green','high',4,'Ремонт телефонов','Замена экранов','Разборка корпуса, мелкие разъёмы и проверка дисплеев',true],
  shash:[39.6724,66.9878,'10:00','20:30',5,3,'yellow','low',2.5,'Приготовление блюд','Упаковка заказов','Порционирование, сборка блюд и работа на выдаче'],
  tandyr:[39.6573,66.9492,'08:00','19:00',9,5,'yellow','normal',3,'Выпечка хлеба','Формовка теста','Тандырные лепёшки, формовка, выпечка и сортировка по размеру'],
  atelie:[39.6481,66.9586,'09:00','18:00',6,4,'green','normal',3.25,'Подгонка одежды','Обработка края','Измерение, разметка ткани и машинная строчка'],
  ideal:[41.3105,69.2408,'08:30','18:30',22,6,'green','premium',5.5,'Сборка холодильников','Гибка листового металла','Производство бытовой техники, металлические панели и установка фурнитуры',true],
  textile:[41.2703,69.2111,'08:00','18:30',16,6,'green','high',4,'Пошив текстиля','Раскрой ткани','Большие полотна, обработка кромки и контроль швов'],
  shohi:[39.6638,66.9892,'10:00','17:00',7,3,'yellow','high',4.25,'Работа с керамикой','Роспись посуды','Ручная лепка, формовка глины и нанесение орнамента',true],
  kondit:[39.6586,66.9346,'10:00','18:30',6,3,'green','normal',3,'Украшение тортов','Сборка десертов','Нанесение крема и декора кондитерским мешком'],
  halal:[39.6557,66.9203,'08:00','18:00',6,4,'yellow','normal',3.5,'Фасовка мяса','Взвешивание порций','Порционирование, упаковка и этикетирование продуктов',true],
  avtonew:[39.6608,66.9279,'08:00','18:00',7,5,'yellow','normal',4,'Ремонт автомобилей','Диагностика узлов','Замена комплектующих и проверка работы механизмов'],
  cleanmach:[41.2239,69.2217,'08:00','18:00',8,5,'yellow','normal',3.5,'Уборка помещений','Чистка полов','Работа с инвентарём и обслуживание поломоечной машины'],
  gulobod:[39.6836,66.9378,'09:00','19:00',11,4,'yellow','normal',3.75,'Перетяжка мебели','Раскрой обивки','Раскрой материалов, натяжка ткани и сборка мягкой мебели']
 };
 // Separate nearby yellow venues for each process, including three further
 // bread alternatives after devices move to the first contingency site.
 const extras=[
  ['bread2','Пекарня у сквера','tandyr',39.6596,66.9558],
  ['bread3','Хлебный цех «Юг»','tandyr',39.6485,66.9532],
  ['bread4','Пекарня «Восток»','tandyr',39.6541,66.9651],
  ['auto2','Автомастерская «Запад»','avtonew',39.6642,66.9293],
  ['auto3','Автосервис на кольце','avtonew',39.6671,66.9358],
  ['cake2','Кондитерский цех','kondit',39.6615,66.9343],
  ['garden2','Теплица у канала','teplica',39.6181,66.8968]
 ];
 for(const [id,name,source,lat,lng] of extras){
  const copy=clone(data.locs.find(l=>l.id===source));
  data.locs.push({...copy,id,name});
  sites[id]=[lat,lng,...sites[source].slice(2)];sites[id][6]='yellow'
 }
 const serial=i=>String(i+1).padStart(2,'0');
 data.locs=data.locs.map((original,i)=>{
  const {id,city,country,agent,cats}=original;
  const [lat,lng,open,close,workers,hours,status,level,rate,task,other,context,assisted=false]=sites[id];
  const code=serial(i),roomSize=workers>=14?'large':workers>=7?'medium':'small';
  const zone=city==='Ташкент'?lat>41.29?'Центр':'Юг':city==='Ургут'?'Центр':
   lng<66.94?'Запад':lng>66.98?'Восток':lat>39.67?'Север':lat<39.64?'Юг':'Центр';
  const l={id,city,country,agent,cats,name:original.name+' · Демо',org:'Учебная площадка '+code,
   region:city==='Ташкент'?'Ташкент':'Самаркандская область',district:'Участок «'+zone+'»',street:'Учебная улица',house:code,entrance:'1',floor:'1',
   lat,lng,exact:true,io:'Indoor',fav:false,origin:'Учебный набор',
   contact:'Дежурный № '+code,role:'Координатор площадки',phone:'Тест · 000-'+code,email:'site'+code+'@training.invalid',
   task,context,ideas:[],status,level,rate,rates:{},cap:workers,hours:open+'–'+close,roomSize,crew:roomSize==='large'?2:1,
   collection:{type:assisted?'assisted':'self',hours,band:''},
   processes:[{id:id+'_main',name:task,l2:cats[0],workers,hours},
    {id:id+'_extra',name:other,l2:cats[0],workers:Math.max(1,Math.floor(workers/2)),hours:2}],
   note:'Учебные данные. Адрес, координаты, контакты, условия и разрешения вымышлены.'};
  l.address=siteAddress(l);
  l.memo={...memoDraft(l),num:'УЧЕБНЫЙ-'+code,state:'signed',our:'Учебная студия',ourRep:'Учебный координатор',
   partnerRep:l.contact,start:today,until,signed:today,ref:'Учебный пример '+code,approval:'yes',checked:today,reviewer:'Учебная проверка',
   scope:task+'\n'+other,terms:'Учебный образец для симуляции. Юридическая сила отсутствует.'};
  return l
 });
 const bases=[['Самарканд · Центр',39.6547,66.9521],['Самарканд · Запад',39.6612,66.9316],
  ['Самарканд · Юг',39.6155,66.8931],['Самарканд · Север',39.6832,66.9411],['Ташкент · Центр',41.3011,69.2333]];
 data.people=[0,0,1,2,3,1,4,4].map((b,i)=>{
  const [base,lat,lng]=bases[b];
  return {id:'train16_op'+serial(i),name:'Оператор '+serial(i)+' · '+base.split(' · ')[1],
   week:[0,1,2,3,4,5,6],capacity:48,external:0,night:0,paused:false,tasks:0,onTime:0,pay:{},
   dispatch:{base,lat,lng,start:480,end:1140,rate:[4,4.5,4,4,5,4,5,4.5][i]}}
 });
 function order(id,stage,city,lines,overview){
  const requirements=lines.map(([key,hours])=>{
   const l2=data.locs.find(l=>l.id===key).cats[0];
   return {l1:TAX[l2][0],l2,topic:'',hours,preferredIds:[key]}
  });
  const hours=lines.reduce((a,[,h])=>a+h,0);
  return {id,stage,owner:data.agents[stage==='review'?0:2].name,country:'UZ',city,
   clientId:customer.id,client:customer.name,name:customer.name+' · '+hours+' ч',requirements,
   locationIds:[],due:opPlus15(today,stage==='review'?5:2),maxRate:null,siteLimit:null,hoursPerDevice:null,
   note:overview,briefDoc:{overview,constraints:'Предпочтительные площадки можно менять. Замены выбирайте в том же городе и категории.',
    delivery:'Ежедневно сверять часы по каждой площадке и процессу в учебном журнале.',
    acceptance:'Засчитывать часы записи по факту. Проверять полноту данных и исключать повторы.'}}
 }
 const main=order('train16_main','review','Самарканд',[['samsa',100],['avto',30],['teplica',40],['kondit',18],['mebel',30]],
  'Собрать пять процессов в Самарканде. В самсушной запланировано 20 работников. Если вышли 15, перенесите 5 устройств в резервную пекарню.');
 const draft=order('train16_draft','draft','Ташкент',[['ideal',30],['textile',18]],
  'Оценить сбор на производстве бытовой техники и в текстильном цехе. Проверить количество бригад и запасных площадок в Ташкенте.');
 data.orders=[main,draft];
 data.contracts=[{id:'train16_contract',orderId:main.id,clientId:customer.id,title:'Учебный договор на сбор данных',number:'УЧЕБНЫЙ-218',
  date:today,until,signed:today,status:'signed',summary:'Учебная симуляция сбора по пяти процессам в Самарканде.',
  body:'Учебный образец. Юридическая сила отсутствует.',url:'',source:'Учебный набор'}];
 return data
}

// The mode is fixed for one document lifetime. An edited hash alone must
// never enable a connector or change the persistence target of an open form.
// Keep training resets local to the selected workspace. A reset is also
// a boundary for previous versions of that database and its preferences.
function previousStorage19(training,suffix){
 if(training&&localStorage.getItem(trainingKey16+'-reset17'))return null;
 for(const version of [16,15,14,13,12,11,10]){
  const key='egox.network.01-'+version+(training?'-training':'');
  const value=localStorage.getItem(key+suffix);
  if(value)return value;
  if(training&&localStorage.getItem(key+'-reset17'))break
 }
 return null
}
function trainingMode16(){return KEY===trainingKey16}
function initialize16(){
 if(typeof location==='undefined'||typeof location.hash!=='string')return;
 const route=location.hash;
 const training=route==='#training'||(!hadWorkspace16&&(!route||route==='#planning'||route==='#hr'||route==='#payroll'||route==='#reviews'));
 if(training){
  KEY=trainingKey16;pref=KEY+'-view';readError=false;storable=true;
  db=trainingPayroll21(trainingTeam20(trainingDb16()));prefs=defaultPrefs();
  try{
   const raw=onCloud23?null:localStorage.getItem(KEY)||previousStorage19(true,'');
   if(raw){
    const previous=normalize(JSON.parse(raw));
    if(previous?.training16!==true||!valid(previous))throw Error('data');
    db=previous
   }
  }catch{readError=true;storable=false}
  try{
   const stored=JSON.parse(localStorage.getItem(pref)||previousStorage19(true,'-view')||'null');
   if(stored)prefs=sanePrefs(stored)
  }catch{}
 }
 restoreRegistry23(training)
}
function restoreRegistry23(training){
 // The registry initializes before the startup route. Keep its layout local
 // to the chosen database as well, including the preceding workspace version.
 if(typeof registerPrefs9!=='undefined'){
  if(training)Object.assign(registerPrefs9,{mode:'list',sort:''});
  try{
   const settings=JSON.parse(localStorage.getItem(pref+'-registry9')||
    previousStorage19(training,'-view-registry9')||(!training&&localStorage.getItem('egox.network.01-9-view-registry9'))||'null');
   if(settings)Object.assign(registerPrefs9,{mode:settings.mode==='board'?'board':'list',sort:['due','gap','volume','name'].includes(settings.sort)?settings.sort:''})
  }catch{}
 }
}
function trainingAction16(a,k,el){
 const training=trainingMode16();
 if(a==='training16Toggle'){
  const switchMode=()=>{location.hash=training?'#workspace':'#training';location.reload()};
  if(!storable)return askInline('При переключении страницы изменения, которые остались только в этой вкладке, будут потеряны. Сначала можно скачать резервную копию.','Переключить без сохранения',switchMode,'discard');
  return switchMode()
 }
 if(a!=='training16Reset'||!training)return;
 return askInline('Учебные заказы, смены и отметки будут заменены исходным примером. Рабочая база останется без изменений.',
  'Сбросить учебную базу',()=>{
   if(!trainingMode16())return;
   if(onServer23){
    const fresh=trainingPayroll21(trainingTeam20(trainingDb16()));
    return replace23({db:fresh,reviews:{entries:{}}})
   }
   try{
    localStorage.setItem(trainingKey16+'-reset17','1');
    localStorage.removeItem(trainingKey16+'-reviews17');
    localStorage.removeItem(trainingKey16);
    localStorage.removeItem(trainingKey16+'-view');
    localStorage.removeItem(trainingKey16+'-view-registry9')
   }catch{
    if(storable)return toast('Не удалось сбросить учебную базу. Проверьте доступ к хранилищу.')
   }
   location.hash='#training';location.reload()
  },'replace')
}

