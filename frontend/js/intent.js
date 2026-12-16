/* A single conversational entry point. The local parser is an offline fallback,
   not a language model. Never send the employee directory to the provider. */
function nameForms25(word){
 const forms=[word];
 if(/ова$|ева$|ина$|ына$/.test(word))forms.push(word.slice(0,-1)+'ой',word.slice(0,-1)+'у');
 else if(/а$/.test(word))forms.push(word.slice(0,-1)+'е',word.slice(0,-1)+'у',word.slice(0,-1)+(/[кгхжчшщ]а$/.test(word)?'и':'ы'));
 else if(/я$/.test(word))forms.push(word.slice(0,-1)+'е',word.slice(0,-1)+'ю');
 else if(/[йь]$/.test(word))forms.push(word.slice(0,-1)+'ю',word.slice(0,-1)+'я');
 else if(/[бвгджзклмнпрстфхцчшщ]$/.test(word))forms.push(word+'у',word+'а');
 return forms
}
function resolveNames25(source,strict=false){
 const words=fold(source).split(' ').filter(Boolean),matches=[];
 for(const person of db.people){
  const names=fold(person.name).split(' ').filter(Boolean).map(nameForms25);
  if(!names.length)continue;
  for(let i=0;i<words.length;i++){
   const used=new Set();
   for(let j=i;j<words.length;j++){
    const k=names.findIndex((ns,index)=>!used.has(index)&&ns.includes(words[j]));
    if(k<0)break;
    used.add(k)
   }
   if(used.size&&(!strict||used.size===words.length))matches.push({person,start:i,end:i+used.size,name:words.slice(i,i+used.size).join(' ')})
  }
 }
 // Prefer a full name over a first name at the same position, never break ties by HR order.
 return matches.filter(t=>!matches.some(m=>m.start<=t.start&&m.end>=t.end&&m.end-m.start>t.end-t.start))
}
function localDate25(q){
 // Distinguish no deadline from an impossible date. An invalid date must not
 // silently produce an undated task or inherit a previous turn's deadline.
 const s=fold(q),date=q.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
 const parts=q.match(/(?:^|[^\d$])\b(\d\d?)[./](\d\d?)(?:[./](\d{4}|\d\d))?\b(?![./]\d|\s*(?:%|\$|ч(?:ас(?:а|ов)?)?(?!\p{L})|млн|тыс|сум|usd))/iu);
 const year=parts?.[3]||day().slice(0,4);
 const d=date||parts&&[year.length===2?'20'+year:year,parts[2].padStart(2,'0'),parts[1].padStart(2,'0')].join('-');
 if(d)return taskDate25(d)?d:null;
 if(s.includes('послезавтра'))return opPlus15(day(),2);
 if(s.includes('завтра'))return opPlus15(day(),1);
 return s.includes('сегодня')?day():''
}
function localIntent25(q,history=[]){
 const s=fold(q).replace(/^(?:пожалуйста |давай |срочно |можешь пожалуйста )+/,'');
 const prior=history.filter(m=>m.role==='user').at(-1)?.text||'';
 const question={kind:'question'},clarify=answer=>({kind:'clarify',answer});
 if(!s||/^(не |не надо |что |како|кто |когда |куда |почему |зачем |сколько |есть ли |если |как |покажи |расскажи |можно ли |объясни |пример )/.test(s)||/не (?:создавай|поручай|назначай|ставь|делегируй)/.test(s))return question;
 const replyName=history.at(-1)?.method==='clarify'&&!!prior&&resolveNames25(s,true).length>0;
 const action=/^(?:поставь|создай|создать|добавь|назначь|поручи|распредели|делегируй|попроси|раздай|дай задание|задача|проверь|сверь|оцени|подготовь|составь|проанализируй|собери отчет|сделай отчет|сравни|передай задачу|assign|create a task|check)($| )/.test(s);
 if(!action&&!replyName)return question;
 if(!replyName&&/^(создай|создать|поставь|добавь) (?!.*(?:задач|таск|проверк|отчет))/.test(s))
  return clarify('Я могу поставить задачу сотруднику или проверить данные. Уточните, кому назначить работу и что нужно сделать.');
 const context=replyName||/(?:такую|эту|такой|это|такое|то же|ему|ей)(?: |$)/.test(s)&&prior;
 const input=replyName?prior:q;
 const fromPrior=context&&!replyName&&!resolveNames25(s).length&&/(?:^| )(ему|ей)(?: |$)/.test(s);
 const stated=q.match(/(?:исполнитель|для сотрудника|для сотрудницы)\s*[-—:]?\s*([\p{L}'’ -]+)/iu)?.[1]?.trim()
  .replace(/\s+(?:(?:к|до|на)\s+)?(?:сегодня|завтра|послезавтра|срок|до|к|на)$/iu,'');
 const raw=stated||(fromPrior?prior:q);
 const matches=resolveNames25(raw,!!stated||replyName);
 if(matches.length>1)return clarify('Нашёл несколько совпадений. Укажите полное имя одного исполнителя из HR.');
 const name=matches[0]?.name;
 const explicitHuman=!!stated||/(?:^| )(?:сотрудник[уа]|исполнител[ьяю]|оператору|человеку|менеджеру|попроси|ему|ей|для [а-я]+а? [а-я]+ов[ау]?)( |$)/.test(s);
 const explicitAI=/(^| )(?:ai|ии|агенту|агентам|агента|агент|координатору)(?: |$)/.test(s);
 const assignment=/^(?:создай|создать|поставь|назначь|добавь|поручи|делегируй|попроси|передай|задача)( |$)/.test(s);
 if(explicitAI&&name&&assignment)return clarify('Уточните одного исполнителя. Выберите сотрудника или AI-агента.');
 if(!name&&(explicitHuman||/(?:задачу|таск) для /.test(s)&&!explicitAI||!explicitAI&&assignment&&/(?:задачу|поручи|попроси|назначь) (?:для |на )?[а-я]+(?:у|е|ю) (?:проверить|сверить|уточнить|подготовить|связаться|назначить)/.test(s)))
  return clarify('Не удалось однозначно определить исполнителя. Напишите имя и фамилию из HR.');
 let title=input.replace(/(?:[.,;]\s*)?исполнитель\s*[-—:]?.*$/iu,'').replace(/^(?:пожалуйста[ ,]+|срочно[ ,]+|давай )*/iu,'')
  .replace(/^(?:создай|создать|добавь|поставь|поручи|делегируй|назначь|попроси|передай)?\s*(?:(?:эту |такую )?(?:задач[ау]|таск))?\s*[:—-]?\s*/iu,'');
 if(name){
  const expr=(replyName?resolveNames25(prior)[0]?.name||name:name).split(' ').map(w=>w.replaceAll('е','[её]')).join('[\\s-]+');
  title=title.replace(new RegExp('^(?:для |на |сотруднику |оператору )?'+expr+'(?:\\s+|[,:—-]+|$)','iu'),'')
 }
 title=title.replace(/^(?:(?:на |к |до )?(?:послезавтра|завтра|сегодня)[ :,—-]+|[:,— -])+/iu,'').trim();
 if(context&&!replyName&&(!title||/^(?:это|ей|ему|такую|эту)(?: |$)/i.test(title)))title=prior.replace(/\?$/,'');
 if(!title||/^(?:для|ему|ей|это|эту|такую|задачу|задача)$/i.test(title))return clarify('Что именно нужно сделать? Напишите задачу и исполнителя вместе.');
 let due=localDate25(q);
 if(due===''&&context)due=localDate25(prior);
 if(due===null)return clarify('Проверьте срок и повторите задачу с датой в формате ДД.ММ.ГГГГ.');
 if(name&&(assignment||replyName||explicitHuman))return {kind:'human_task',title:title[0].toUpperCase()+title.slice(1,500),assignee:name,due};
 return {kind:'ai_task',title:title.slice(0,180),due}
}
function handleHuman25(intent,thread,sample,priority){
 const people=sample?[]:resolveNames25(intent.assignee,true);
 if(people.length!==1)return {method:'clarify',text:sample?'Назначение сотрудникам недоступно в примере смены.':people.length?'Есть несколько совпадений. Напишите полное имя одного сотрудника из HR.':'Такого исполнителя нет в HR. Уточните имя и фамилию. Задача не создана.'};
 const person=people[0].person;
 const task25=taskFromChat25({title:intent.title,personId:person.id,due:intent.due,thread:thread.id,priority});
 if(!task25)return {method:'clarify',text:'Не удалось сохранить задачу. Проверьте исполнителя в HR.'};
 return {method:'human',task25,text:person.name+' · '+intent.title+(intent.due?'\nСрок — '+dt(intent.due):'')+'\nЗадача добавлена в Tasks. Уведомление сотруднику не отправлялось.'}
}
// Compute the summary from the same records displayed on the board. Only
// counts reach the coordinator. Names are resolved locally from the question.
function taskSnapshot25(q){
 const words=fold(q);
 const matches=resolveNames25(q);
 const mine=/(^| )(у меня|мои|моих|мне|на мне)( |$)/.test(words);
 const owner=mine?db.tasks25?.me:matches.length===1?matches[0].person.id:'';
 const scope=!!owner;
 const rows=tasksRows25().filter(t=>!scope||t.kind==='human'&&t.personId===owner);
 const open=rows.filter(t=>!t.closed),late=open.filter(taskLate25);
 const metrics={total:rows.length,open:open.length,done:rows.length-open.length,overdue:late.length,
  humanOpen:open.filter(t=>t.kind==='human').length,agentOpen:open.filter(t=>t.kind==='ai').length,
  review:open.filter(t=>t.stage==='review').length,oneEmployee:scope?1:0};
 const needsHelp=matches.length>1?'Уточните полное имя исполнителя из HR.':mine&&!owner?'Укажите себя в профиле Tasks, чтобы увидеть свои задачи.':'';
 const focus=scope?db.people.find(p=>p.id===owner)?.name||'Сотрудник':'Команда';
 const items=(/просроч/.test(words)?late:open).slice().sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')).slice(0,5);
 const summary=focus+' · Всего '+metrics.total+', открыто '+metrics.open+', из них просрочено '+metrics.overdue+'. Закрыто '+metrics.done+'.'+
  (scope?'':'\nУ сотрудников '+metrics.humanOpen+', у AI-агентов '+metrics.agentOpen+'. На проверке '+metrics.review+'.');
 return {metrics,text:needsHelp||[summary,...items.map(r=>'• '+r.code+' · '+r.title+(r.due?' · '+dt(r.due):''))].join('\n')}
}
function taskQuestion25(q){return /(?:^| )(?:задач[а-я]*|таск[а-я]*|tasks?|поручени[а-я]*)(?: |$)/.test(fold(q))}
