(()=>{
 const today=day(),yesterday=opPlus15(today,-1),tomorrow=opPlus15(today,1);
 const fresh={orders:[],customers:[]};
 assert.equal(financeSeed25(fresh),fresh);
 assert.equal(fresh.finance25,undefined);
 assert.ok(financeValid25(fresh));
 assert.equal(financeLedger25(fresh).length,0);
 assert.equal(finNumber25('10,20'),10.2);
 for(const bad of ['','1e2','-7.00','1,111','NaN','12.$'])assert.ok(Number.isNaN(finNumber25(bad)));
 const data={orders:[{id:'a',name:'А',client:'Клиент'}],customers:[{id:'b',name:'Клиент'}]};
 const form={kind:'income',title:'Аванс',party:'Клиент',category:'Предоплата',orderId:'a',note:'',due:yesterday,amount:0.30};
 const post={method:'card',date:yesterday,amount:.1,note:'чек'};
 const add=(d={})=>finApply25(data,'new','',{...form,...d});
 assert.ok(add({party:'Другой клиент'}).error);
 assert.ok(add({orderId:'неизвестный'}).error);
 assert.ok(add({amount:0}).error);
 assert.ok(add({payment:{...post,date:tomorrow}}).error);
 assert.ok(add({payment:{...post,amount:.31}}).error);
 assert.equal(data.finance25,undefined);
 const r=add({payment:post}).record;
 assert.equal(r.clientId,'b');
 assert.equal(r.orderName,'А');
 assert.equal(finOpen25(r),.2);
 assert.equal(finState25(r),'partial');
 assert.ok(finOverdue25(r));
 const move=(a,args,initial)=>finApply25(data,a,r.id,args,initial);
 assert.ok(move('edit',{...form,amount:.09}).error);
 assert.ok(move('edit',{...form,orderId:''}).error);
 assert.ok(move('pay',{...post,amount:.21}).error);
 const done=move('pay',{...post,amount:.2,date:today},r).record;
 assert.equal(finState25(done),'paid');
 assert.ok(!finOverdue25(done));
 assert.equal(financeTotals25(today,today,data).balanceUsd,.3);
 assert.equal(financeTotals25(today,today,data).receivedUsd,.2);
 assert.equal(financeTotals25(yesterday,yesterday,data).balanceUsd,.1);
 assert.ok(move('edit',form,r).error);
 assert.ok(move('void',{reason:'error'}).error);
 const reverse=p=>move('reverse',{paymentId:p.id,reason:'Ошибочная запись'});
 assert.equal(finState25(reverse(done.payments[0]).record),'partial');
 assert.ok(reverse(done.payments[0]).error);
 assert.equal(finState25(reverse(done.payments[1]).record),'pending');
 assert.ok(move('void',{reason:' '}).error);
 assert.equal(finState25(move('void',{reason:'Дубль'}).record),'void');
 assert.ok(move('edit',form).error);
 assert.equal(financeTotals25(today,today,data).receivableUsd,0);
 assert.equal(financeLedger25(data).length,0);
 assert.ok(financeValid25(data));
 const expense=add({kind:'expense',title:'<script>bad</script>',category:'Транспорт',party:'Поставщик',payment:post}).record;
 assert.equal(financeLedger25(data)[0].amount,-.1);
 assert.equal(financeTotals25(yesterday,today,data).overdueOutUsd,.2);
 assert.equal(financeTotals25(yesterday,today,data).expensesUsd,.1);
 assert.equal(financeTotals25(yesterday,today,data).netUsd,-.1);
 for(const corrupt of [{amount:.001},{due:'2025-02-29'},{voided:true},{kind:'__proto__'},{payments:[...expense.payments,...expense.payments]},{history:[null]},{payments:[{...expense.payments[0],date:tomorrow}]}]){
  assert.equal(financeValid25({finance25:[{...expense,...corrupt}]}),false)
 }
 db=data;view='finance';f={finPage25:'expense'};
 assert.ok(financeView25().includes('&lt;script&gt;bad'));
 assert.ok(!finDetails25(expense).includes('<script>bad'));
 assert.ok(finFields25('expense',expense).includes('disabled'));
 db=financeSeed25(trainingPayroll21(trainingTeam20(trainingDb16())));
 assert.equal(db.finance25.length,10);
 assert.ok(financeValid25(db));
 assert.equal(financeSeed25(db).finance25.length,10);
 const paid=db.payroll21.flatMap(x=>x.payments).filter(p=>!p.voided);
 assert.equal(financeLedger25().filter(x=>x.source==='payroll').length,paid.length);
 assert.equal(financeTotals25().payrollUsd,finSum25(paid,p=>p.date<=today?p.amount:0));
 assert.ok(financeLedger25().every(m=>m.source==='income'?m.amount>0:m.amount<0));
 const prev=financeTotals25().payrollUsd;
 if(paid.length){paid[0].voided=true;assert.equal(financeTotals25().payrollUsd,(pyC21(prev)-pyC21(paid[0].amount))/100)}
 assert.equal(financeFacts25().metrics.overdueInUsd,2000);
 for(const key of Object.keys(finPages25)){
  f={finPage25:key};
  assert.ok(financeView25().includes('fnResults25'));
  assert.ok(financeSide25().includes('fin25Page'));
  f.finSearch25='нет такой записи';
  assert.equal(finRows25(finModel25()).length,0)
 }
 f={finPage25:'cashflow',finOrder25:db.orders[0].id,finFrom25:opPlus15(today,-45),finTo25:today};
 assert.ok(finModel25().rows.every(x=>x.orderId===f.finOrder25));
 assert.equal(finModel25().totals.payrollUsd,0);
 f={finPage25:'income',finStatus25:'late'};
 assert.equal(finRows25(finModel25()).length,1);
 KEY=trainingKey16;storable=true;readError=false;
 localStorage.setItem(KEY,JSON.stringify(db));
 const created=finPersist25('new','',{...form,orderId:''});
 assert.ok(created.record);
 assert.equal(JSON.parse(localStorage.getItem(KEY)).finance25.length,11);
 localStorage.setItem(KEY,JSON.stringify({finance25:[]}));
 assert.ok(finPersist25('new','',{...form,orderId:''}).error);
 assert.equal(db.finance25.length,11);
 console.log('PASS Finance · cashflow, partial payments, reversals, Payroll, filters and persistence')
})();
