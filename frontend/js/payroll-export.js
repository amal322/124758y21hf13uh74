/* Export exactly the displayed month (including frozen approvals). No HR profile
   fields or application state are copied into an employee's printable file. */
const payExportLabels21={
 status:{check:'Нужна проверка',draft:'Черновик',approved:'Утверждено',partial:'Частично выплачено',paid:'Выплачено'},
 method:{bank:'Перевод',cash:'Наличные',other:'Другое'},
 kind:{advance:'Аванс',salary:'Зарплата'},
 source:{auto:'По факту смен',manual:'Вручную'}
};
function payExportLabel21(group,key){
 const labels=payExportLabels21[group];
 return Object.hasOwn(labels,key)?labels[key]:'—'
}
function payExportTable21(records){
 const decimals=new Intl.NumberFormat('ru-RU',{useGrouping:false,maximumFractionDigits:2});
 const cell=v=>{
  if(v==null)return '';
  if(typeof v==='number')return Number.isFinite(v)?decimals.format(v):'';
  let text=String(v).replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu,' ').trim();
  // Formula markers include their compatibility-width equivalents.
  if(/^[=+@-]/.test(text.normalize('NFKC').trimStart()))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"'
 };
 return '\ufeff'+records.map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n'
}
function payCsv21(rows,month){
 const fields=['Период','ID сотрудника','Сотрудник','Отдел','Должность','Статус','Источник часов','Оклад, USD',
  'Выезды, мин','Ставка за выезд, USD/ч','За выезды, USD','Собрано, ч','Ставка за сбор, USD/ч','За сбор, USD',
  'Принято, ч','Бонус за приёмку, USD/ч','За приёмку, USD','Доплата, USD','Удержание, USD',
  'Начислено, USD','После удержаний, USD','Выплачено с авансами, USD','Остаток, USD',
  'Утверждено (ISO)','Замечания','Комментарий'];
 return payExportTable21([fields,...rows.map(r=>{
  const complete=r.status!=='check';
  return [month,r.id,r.name,r.dept,r.position,payExportLabel21('status',r.status),payExportLabel21('source',r.source),
   r.salary,r.minutes,r.wage,r.work,r.collected,r.rate,r.base,r.accepted,r.bonusRate,r.bonus,r.extra,r.deduction,
   complete?r.gross:null,complete?r.net:null,r.paid,complete?r.remaining:null,r.approvedAt,(r.issues||[]).join(' · '),r.comment]
 })])
}
function payPaymentsCsv21(rows,month){
 const fields=['Период','Дата выплаты','ID сотрудника','Сотрудник','Отдел','Тип','Способ','Статус','Учтено, USD',
  'Исходная сумма, USD','ID выплаты','Комментарий','Причина отмены'];
 const entries=rows.flatMap(r=>(r.payments||[]).map(p=>[month,p.date,r.id,r.name,r.dept,
  payExportLabel21('kind',p.kind),payExportLabel21('method',p.method),p.voided?'Отменено':'Учтено',
  p.voided?0:p.amount,p.amount,p.id,p.note,p.voidReason]));
 return payExportTable21([fields,...entries.sort((a,b)=>String(a[1]).localeCompare(String(b[1])))])
}
function paySlip21(row,month,company){
 const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{minimumFractionDigits:d,maximumFractionDigits:2}):'—';
 const usd=n=>num(n,2);
 const date=s=>e(String(s||'').split('-').reverse().join('.'));
 const duration=n=>Number.isInteger(n)?[n>=60?Math.floor(n/60)+' ч':'',n%60||!n?n%60+' мин':''].filter(Boolean).join(' '):'—';
 const byRate=(units,k)=>units+(k==null?'':' × '+usd(k)+' USD/ч');
 const companyName=e(typeof company==='string'?company:company?.name);
 const months='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
 const period=e(months[Number(month.slice(5))-1]+' '+month.slice(0,4));
 const check=row.status==='check',draft=row.status==='draft',auto=row.source==='auto';
 const payments=(row.payments||[]).filter(p=>!p.voided).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const visits=auto?row.visits||[]:[];
 const status=payExportLabel21('status',row.status);
 const approved=Date.parse(row.approvedAt);
 const stamp=Number.isFinite(approved)?'Утверждено '+new Date(approved).toLocaleDateString('ru-RU',{timeZone:'Asia/Tashkent'}):'';
 const total=(label,value)=>'<div><span>'+label+'</span><b>'+usd(value)+'</b></div>';
 const item=(name,detail,value,cls='')=>'<tr class="'+cls+'"><td>'+name+'</td><td>'+detail+'</td><td>'+usd(value)+'</td></tr>';
 const table=(title,head,body)=>'<section><h2>'+title+'</h2><table><thead><tr>'+head.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></section>';
 let details=item('Оклад',period,row.salary);
 if(row.minutes||row.work||visits.length)details+=item('Работа на выезде',byRate(duration(row.minutes),row.wage),row.work);
 if(row.collected||row.base)details+=item('Сбор данных',byRate(num(row.collected)+' ч',row.rate),row.base);
 if(row.accepted||row.bonus)details+=item('Бонус за приёмку',byRate(num(row.accepted)+' ч',row.bonusRate),row.bonus);
 if(row.extra)details+=item('Доплата','',row.extra);
 if(!check)details+=item('Начислено','',row.gross,'sum');
 if(row.deduction)details+=item('Удержание','',-row.deduction);
 if(!check)details+=item('После удержаний','',row.net,'sum');
 const issueNote=check?'<p class="notice"><b>Расчёт не завершён.</b> Сумма к выплате пока не определена.</p>':
  draft?'<p class="notice">Предварительный расчёт. Итог может измениться до утверждения.</p>':'';
 const movement=payments.length?table('Выплаты',['Дата','Тип','Способ','USD'],payments.map(p=>
  '<tr><td>'+date(p.date)+'</td><td>'+payExportLabel21('kind',p.kind)+'</td><td>'+payExportLabel21('method',p.method)+'</td><td>'+usd(p.amount)+'</td></tr>').join('')):'';
 const travel=visits.length?table('Выезды по сменам',['Дата и смена','Площадка','Время','USD/ч','USD'],visits.map(v=>
  '<tr><td>'+date(v.date)+' · '+e(v.shift)+'</td><td>'+e(v.site)+'</td><td>'+duration(v.minutes)+'</td><td>'+usd(v.rate)+'</td><td>'+usd(v.work)+'</td></tr>').join('')):'';
 return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Расчётный листок · ${e(row.name)} · ${period}</title>
<style>
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,-apple-system,Arial,sans-serif;color:#202333;background:#f2f3f7;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main,nav{max-width:840px;margin:auto}nav{text-align:right;padding:20px 0 12px}button{font:inherit;color:white;background:#4649a0;border:0;border-radius:8px;padding:9px 18px;cursor:pointer}
main{padding:clamp(20px,5vw,54px);background:white;border:1px solid #dedfe8;border-radius:14px;margin-bottom:28px}
header,article,footer{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
header{padding-bottom:16px;border-bottom:2px solid #252943}header strong{font-size:17px}
h1{font-size:clamp(22px,4vw,30px);font-weight:650;line-height:1.15;letter-spacing:-.03em;margin:22px 0 16px}
article strong{display:block;font-size:18px}article>div:last-child{text-align:right}span,small{display:block;color:#5e6377}
.status{color:#464999;font-weight:600}.notice{border-left:3px solid #ad7415;background:#fff8e9;padding:9px 14px}
.totals{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:15px 17px;margin-top:22px;border:1px solid #dcdff1;border-radius:9px;background:#f6f7fb}
.totals b{font-size:clamp(16px,3vw,22px);font-weight:600}.totals div:last-child b{color:#4548a1}
h2{font-size:16px;font-weight:620;margin:22px 0 5px;break-after:avoid}table{border-collapse:collapse;table-layout:auto;width:100%;text-align:left;font-size:13px}
th{font-weight:500;font-size:12px;color:#5e6377}th,td{border-bottom:1px solid #e3e5ee;padding:8px 6px;vertical-align:top}
th:first-child,td:first-child{padding-left:0}td:last-child,th:last-child{text-align:right;padding-right:0}tr,.totals,article{break-inside:avoid}tr.sum{font-weight:600}
footer{color:#60667a;font-size:12px;border-top:1px solid #cdd0dd;margin-top:26px;padding-top:12px}
@media screen and (max-width:620px){main{border:0;border-radius:0;padding:15px}nav{padding:12px}.totals{grid-template-columns:1fr;gap:8px}.totals>div{display:flex;align-items:center;justify-content:space-between}article>div:last-child{text-align:left}th,td{padding:6px 3px;font-size:11px}table{table-layout:fixed}}
@page{size:A4;margin:16mm}
@media print{body{background:white;font-size:10pt}main{border:0;padding:0;margin:0;max-width:none}nav{display:none}thead{display:table-header-group}table{font-size:9pt}th,td{padding:5px}h1{font-size:20pt}.totals b{font-size:15pt}}
</style></head><body>
<nav><button type="button" onclick="window.print()">Печать / PDF</button></nav>
<main><header><strong>${companyName}</strong><span>${period} · USD</span></header>
<h1>Расчётный листок</h1><article><div><strong>${e(row.name)}</strong><span>${e([row.position,row.dept].filter(Boolean).join(' · '))}</span></div>
<div><span class="status">${status}</span><small>${stamp}</small></div></article>
${issueNote}<div class="totals">${total('После удержаний',check?null:row.net)}${total('Выплачено',row.paid)}${total('Остаток',check?null:row.remaining)}</div>
${table('Расчёт',['Состав','Основание','USD'],details)}${movement}${travel}
<footer><span>${row.operator||row.minutes||row.collected?'Часы · '+payExportLabel21('source',row.source):'Суммы в USD'}</span><span>Для личного пользования</span></footer>
</main></body></html>`
}

