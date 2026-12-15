// The cloud page shows only the sign-in form until the member check passes.
const cloudOpen23=cloudReady23();
if(!cloudOpen23){cloudGate23();render=()=>{}}
else if(onServer23){
 try{loadServer23()}catch(e){bootFailed23(e);throw e}
}else{
 loadData();
 if(typeof initialize16==='function')initialize16();
}
if(cloudOpen23&&typeof location!=='undefined'&&['','#reviews','#payroll','#hr','#planning','#training','#workspace'].includes(location.hash||'')){
 view=location.hash==='#planning'?'planning':'people';
 if(!location.hash||location.hash==='#reviews'){view='planning';rvInit22()}
 else if(location.hash==='#payroll')f.hrPay20=true
}
if(cloudOpen23&&typeof location!=='undefined'&&/^#connections(?:\/(slack|gmail|openai|telegram))?$/.test(location.hash)){view='connections';f.provider=location.hash.split('/')[1]||''}
if(cloudOpen23&&typeof window!=='undefined'&&typeof window.setInterval==='function'&&typeof reviewsPulse17==='function'){
 window.setInterval(()=>{if(!tgStale15)reviewsPulse17()},30000);
 window.setTimeout(()=>reviewsPulse17(),300)
}
if(cloudOpen23&&typeof wsSyncStart24==='function')wsSyncStart24();
render();
