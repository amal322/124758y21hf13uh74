// The cloud page shows only the sign-in form until the member check passes.
const cloudOpen23=cloudReady23();
if(!cloudOpen23){cloudGate23();render=()=>{}}
else if(onServer23){
 try{loadServer23()}catch(e){bootFailed23(e);throw e}
}else{
 loadData();
 restoreRegistry23();
}
if(cloudOpen23){
// Old mode bookmarks now open Home without changing the data source.
if(typeof location!=='undefined'&&['#training','#workspace'].includes(location.hash)){
 try{window.history.replaceState(window.history.state,'','#home')}catch{}
}
if(typeof location!=='undefined'&&['','#home','#reviews','#payroll','#hr','#planning'].includes(location.hash||'')){
 view=location.hash==='#planning'?'planning':['#hr','#payroll'].includes(location.hash)?'people':'home';
 if(location.hash==='#reviews'){view='planning';rvInit22()}
 else if(location.hash==='#payroll')f.hrPay20=true
}
if(typeof location!=='undefined'){
 const target=location.hash?.slice(1);
 if(target==='finance')view='finance';
 if(target==='orderfin'&&typeof finOwner24==='function'&&finOwner24())view='orderfin';
 if(['ai','tasks','analytics','signals'].includes(target)){
  view='home';f.aiPage24=target==='ai'?'chat':target;
 }
}
if(typeof location!=='undefined'&&/^#connections(?:\/(slack|gmail|openai|telegram))?$/.test(location.hash)){view='connections';f.provider=location.hash.split('/')[1]||''}
if(typeof window!=='undefined'&&typeof window.setInterval==='function'&&typeof reviewsPulse17==='function'){
 window.setInterval(()=>{if(!tgStale15){reviewsPulse17();aiPulse24(true);kPulse31()}},30000);
 window.setTimeout(()=>reviewsPulse17(),300)
}
if(typeof wsSyncStart24==='function')wsSyncStart24();
}
render();
