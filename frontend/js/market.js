/* Editorial market interest is separate from availability, signed scope and rates.
   Existing records have no assessment until a person assigns one. */
const levelDefs9={
 premium:['Premium','Редкие съёмки на объектах с ограниченным доступом, например на золотом прииске.'],
 high:['High Rated','Востребованные площадки со специализированными процессами, для которых мало аналогов.'],
 normal:['Normal','Типовые площадки с устойчивым спросом и доступными аналогами.'],
 low:['Low Interest','Площадки с низким текущим спросом или большим числом похожих предложений.']
};
const levelKeys9=Object.keys(levelDefs9);
const validLevel9=l=>!!l&&(l.level===undefined||l.level===''||typeof l.level==='string'&&Object.hasOwn(levelDefs9,l.level));
const levelLabel9=l=>validLevel9(l)&&l.level?levelDefs9[l.level][0]:'';
const levelRank9=l=>levelLabel9(l)?levelKeys9.indexOf(l.level):levelKeys9.length;
const levelHint9=code=>Object.hasOwn(levelDefs9,code)?levelDefs9[code][1]:'Оцените спрос и редкость площадки. Уровень не меняет статус съёмки или юридическое соглашение.';
const levelOptions9=()=>levelKeys9.map(k=>[k,levelDefs9[k][0]]);
function levelGlyph9(code){
 const strength=4-levelRank9({level:code});
 return '<i class="lvlBars9" data-score="'+strength+'" aria-hidden="true">'+[1,2,3,4].map(n=>'<i'+(n<=strength?' class="lit"':'')+'></i>').join('')+'</i>'
}
function levelButton9(l,css){
 const value=levelLabel9(l)||'Не оценена';
 return btn('tierChoose',l.id,levelGlyph9(l.level)+'<span class="clip">'+value+'</span>'+(css==='propbtn'?ico('chevron-down',13):''),css+' levelBtn9','Уровень локации · '+value+' · '+l.name)
}
function levelField9(l){
 return field('Рыночный уровень',sel('level',levelOptions9(),l.level,'Не оценена','aria-describedby="levelHint9"')+'<small id="levelHint9">'+esc(levelHint9(l.level))+'</small>','span2')
}
function tierAct9(action,key,el){
 if(action==='tierChoose'){
  const rows=(key==='all'?[...checked]:[key]).map(findLoc).filter(Boolean);
  if(!rows.length)return;
  const choices=[...levelOptions9(),['','Не оценена']].map(([k,label])=>{
   const hint=k?'<small>'+esc(levelHint9(k))+'</small>':'';
   return choice('tierSet',key+'|'+k,levelGlyph9(k)+'<span>'+esc(label)+hint+'</span>','',rows.every(l=>(l.level||'')===k))
  });
  pop(el,choices.join(''),'statusMenu levelChoices9');return
 }
 if(action!=='tierSet')return;
 const [id,level]=key.split('|');
 if(level===undefined||!validLevel9({level}))return;
 const rows=(id==='all'?[...checked]:[id]).map(findLoc).filter(l=>l&&(l.level||'')!==level);
 if(!rows.length)return closeFloat();
 for(const l of rows){
  const prev=levelLabel9(l)||'Не оценена';
  l.level=level;
  log('loc',l.id,l.name,'Рыночный уровень изменён',prev+' → '+(levelLabel9(l)||'Не оценена'))
 }
 if(f.level&&f.level!==(level||'unrated'))f.level='';
 groupRows=null;commit('Рыночный уровень обновлён · '+sites(rows.length))
}

