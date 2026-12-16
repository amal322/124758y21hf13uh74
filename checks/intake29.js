// Regression checks for locations, client matching, intake drafts and order submission.
(async()=>{
 let n=0;
 const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=v=>{assert.ok(v);n++};
 KEY=trainingKey16;db=trainingDb16();f=blankFilters();view='list';fly='';storable=true;
 render=toast=closeFloat=()=>{};
 let msg='';error=m=>{msg=m;return false};
 const point=[41.311,69.279];
 for(const v of ['41,311; 69,279','41,311 69,279','41.311, 69.279',
  'https://www.google.com/maps/dir/?api=1&destination=41.311%2C69.279',
  'https://www.google.com/maps/@42,68,11z/data=!3d41.311!4d69.279',
  'https://yandex.uz/maps/?ll=69.279%2C41.311',
  'https://2gis.uz/tashkent?m=69.279%2C41.311/15',
  'https://osm.org/?mlat=41.311&mlon=69.279#map=11/42/67'])eq(gpsInput(v),point);
 eq(gpsInput('41, 69'),[41,69]);eq(gpsInput(''),[null,null]);
 for(const v of ['41,69,10','91, 69','41, -181','x'])eq(gpsInput(v),null);
 const loc={name:'Test site 29',city:'Test city',country:'UZ',status:'green',org:'',rate:'0',cap:'4',gps:'41,311; 69,279',exact:'on',phone:'',agent:'',note:'',contact:'',io:'',task:''};
 edit={id:'',cats:[0]};
 const oldCount=db.locs.length;
 saveLocation({...loc});eq(msg,'');eq(db.locs.length,oldCount+1);
 const site=db.locs[0];eq([site.lat,site.lng],point);eq(picked.id,site.id);
 saveLocation({...loc});ok(msg);eq(db.locs.length,oldCount+1);msg='';
 edit.id=site.id;saveLocation({...loc,city:'Other'});ok(msg);eq(findLoc(site.id).city,loc.city);msg='';
 saveLocation({...loc,cap:'7'});eq(msg,'');eq(findLoc(site.id).cap,7);
 const c=ensureCustomer9(' Example    Company ');
 eq(ensureCustomer9('example Company').id,c.id);
 c.companyPhone='+998 (00) 123-45-67';
 ok(custMatches9(c,'998001234567'));ok(custMatches9(c,'00 1234567'));ok(!custMatches9(c,'555555'));
 // Async import may finish after the user enters a client or starts reading another file.
 const selectors={},classes=new Set();
 const form=selectors['#launch9']={id:'launch9',isConnected:true,dataset:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}};
 for(const k of ['#initialNote9','#launchFile9','#newText9','#fileSummary9','#fileSummary9 span'])selectors[k]={};
 const select=document.querySelector;document.querySelector=s=>selectors[s]||select(s);
 const queue=[];readBriefFile8=()=>new Promise(resolve=>queue.push(resolve));
 blankIntake9();
 const first=acceptLaunchFile9({name:'first.txt'}),next=acceptLaunchFile9({name:'second.txt'});
 workspaceInput9({form,name:'oclient',value:c.name});
 queue[0]('old');await first;ok(classes.has('reading9'));eq(draftIntake9.text,'');
 queue[1]('new');await next;ok(!classes.has('reading9'));eq(draftIntake9.text,'new');eq(draftIntake9.file,'second.txt');
 eq(draftBy12(draftIntake9.key).client,c.name);
 const third=acceptLaunchFile9({name:'third.txt'},true);
 workspaceInput9({form,id:'newText9',value:'Manual text'});queue[2]('old');await third;
 eq(draftIntake9.text,'Manual text');ok(!classes.has('reading9'));
 document.querySelector=select;
 // Keep persistence, validators and routing real; only replace DOM field extraction.
 readOrder7=d=>clone(d);
 const base={id:'',stage:'draft',client:c.name,name:'Order',owner:'Operator',country:'UZ',city:'Other',maxRate:null,note:'',locationIds:[],requirements:[{l1:TAX[0][0],l2:0,siteId:site.id,hours:4}]};
 const before=db.orders.length;edit={fromLanding:true,draftId12:draftIntake9.key};
 orderSubmit(base);ok(msg.includes('Город'));eq(db.orders.length,before);ok(draftBy12(edit.draftId12));msg='';
 base.city=loc.city;
 orderSubmit(base);eq(msg,'');eq(db.orders.length,before+1);eq(view,'orders');eq(f.orderId,db.orders[0].id);eq(db.orders[0].clientId,c.id);
 ok(!draftBy12(edit.draftId12));
 // A customer rename updates generated order titles and preserves imported project names.
 const renamed='Example Company 29',custom={...clone(db.orders[0]),id:'intake29_import',name:'Imported 29'};
 db.orders.push(custom);custAct9('custOpen',c.id);eq(f.customerId,c.id);eq(f.ordersPage,'customers');
 custSubmit9({dataset:{company:c.id},elements:{namedItem:k=>({value:k==='name'?renamed:''})},querySelector:()=>null});
 eq(custom.name,'Imported 29');eq(custom.client,renamed);
 eq(db.orders[0].name,orderTitle9(renamed,base.requirements));
 edit={id:custom.id,base12:draftRev12(custom)};
 orderSubmit({...custom,name:'Replacement',note:'Edited'});
 eq(db.orders[0].name,'Imported 29');eq(db.orders[0].note,'Edited');db.orders.shift();
 const original=db.orders[0],changed={...original,owner:'Editor'};
 edit={id:original.id,base12:draftRev12(original)};
 original.stage='review';orderSubmit(changed);
 eq(msg,'');eq(db.orders[0].stage,'review');eq(db.orders[0].owner,'Editor');eq(db.orders.length,before+1);
 edit.base12=draftRev12(db.orders[0]);db.orders[0].note='Concurrent change';
 orderSubmit(changed);ok(msg);eq(db.orders[0].note,'Concurrent change');msg='';
 db.orders.shift();orderSubmit(changed);ok(msg);eq(db.orders.length,before);
 console.log('Intake and order flow:',n,'checks passed')
})()
