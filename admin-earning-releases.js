const client=window.muhdoraSupabase,el=id=>document.getElementById(id);
const money=n=>"₦"+Number(n||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
let jobs=[],releases=[],bankAccounts={};
const msg=t=>el("releaseMessage").textContent=t;
async function start(){
 const {data:{session},error}=await client.auth.getSession();
 if(error||!session){msg("Please sign in with your administrator account.");setTimeout(()=>location.replace("admin-login.html"),800);return;}
 const {data:admin}=await client.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
 if(!admin){msg("Access denied.");return;}
 el("releasePanel").hidden=false;await load();
}
async function load(){
 msg("Refreshing earning and release records…");
 const [earn,release]=await Promise.all([
  client.from("provider_earnings").select("id,request_id,provider_id,job_value,platform_commission,provider_net,status,earned_at").eq("status","earned").order("earned_at",{ascending:false}),
  client.from("provider_earning_releases").select("id,provider_id,request_id,amount,status,transfer_reference,admin_note,created_at,paid_at").order("created_at",{ascending:false})
 ]);
 if(earn.error||release.error){msg("Could not load release records: "+(earn.error||release.error).message);return;}
 jobs=earn.data||[];releases=release.data||[];
 const reqIds=[...new Set(jobs.map(j=>j.request_id))],provIds=[...new Set(jobs.map(j=>j.provider_id))];
 let reqMap={},provMap={};
 if(reqIds.length){const {data,error}=await client.from("service_requests").select("id,category,status,payment_status,location").in("id",reqIds);if(error){msg("Could not load job details: "+error.message);return;} (data||[]).forEach(x=>reqMap[x.id]=x);}
 if(provIds.length){const {data,error}=await client.from("provider_profiles").select("user_id,full_name,business_name").in("user_id",provIds);if(error){msg("Could not load provider details: "+error.message);return;} (data||[]).forEach(x=>provMap[x.user_id]=x);}
 if(provIds.length){const {data,error}=await client.from("provider_bank_accounts").select("provider_id,bank_name,bank_code,account_number,account_name,verified_at").in("provider_id",provIds);if(error){msg("Could not load saved provider bank details: "+error.message);return;} bankAccounts={};(data||[]).forEach(x=>bankAccounts[x.provider_id]=x);}
 jobs=jobs.map(j=>({...j,request:reqMap[j.request_id]||{},provider:provMap[j.provider_id]||{}}));
 const unpaidCount=jobs.filter(j=>j.request.payment_status!=="paid").length;
 jobs=jobs.filter(j=>j.request.payment_status==="paid");
 const earned=jobs.reduce((s,j)=>s+Number(j.provider_net||0),0),reserved=releases.filter(r=>["approved","paid"].includes(r.status)).reduce((s,r)=>s+Number(r.amount||0),0);
 el("releaseTotalEarned").textContent=money(earned);el("releaseTotalReserved").textContent=money(reserved);el("releaseTotalRemaining").textContent=money(Math.max(0,earned-reserved));
 renderJobs();renderHistory();msg("Founder access confirmed. "+jobs.length+" paid-job earning record(s) available. "+unpaidCount+" unpaid job(s) excluded from releases.");
}
function renderJobs(){
 const root=el("earningReleaseJobs");root.replaceChildren();
 if(!jobs.length){root.textContent="No provider earnings recorded yet.";return;}
 jobs.forEach(j=>{
  const related=releases.filter(r=>r.request_id===j.request_id&&["approved","paid"].includes(r.status));
  const paid=related.reduce((s,r)=>s+Number(r.amount||0),0),remaining=Math.max(0,Number(j.provider_net)-paid),status=j.request.status||"";
  const card=document.createElement("article");card.className="provider-job-card";
  const h=document.createElement("h3");h.textContent=(j.request.category||"Service job")+" · "+(j.provider.full_name||j.provider.business_name||"Provider");card.append(h);
  const info=document.createElement("p");info.textContent="Job: "+j.request_id+" · Status: "+status.replaceAll("_"," ")+" · Payment: "+j.request.payment_status;card.append(info);
  const sums=document.createElement("p");sums.textContent="Job value "+money(j.job_value)+" · MUHDORA commission "+money(j.platform_commission)+" · Provider total "+money(j.provider_net);card.append(sums);
  const bank=bankAccounts[j.provider_id];const bankInfo=document.createElement("p");bankInfo.textContent=bank?"Saved payout account: "+bank.bank_name+" · "+bank.account_number+" · "+bank.account_name+" · Verified "+new Date(bank.verified_at).toLocaleDateString():"No saved bank account yet. Ask provider to add and verify bank details in My earnings & withdrawals.";card.append(bankInfo);
  const balance=document.createElement("p");balance.textContent="Released / approved "+money(paid)+" · Remaining "+money(remaining);card.append(balance);
  const actions=document.createElement("div");actions.className="provider-job-actions";
  if(j.request.payment_status==="paid"&&remaining>0&&["in_progress","awaiting_customer_confirmation","completed"].includes(status)){
   const b=document.createElement("button");b.type="button";b.className="button primary";b.textContent="Release provider payment";b.addEventListener("click",()=>createRelease(j,remaining,b));actions.append(b);
  }else{const note=document.createElement("small");note.textContent=remaining<=0?"All provider earnings for this job have been allocated.":"A release becomes available after the provider starts the paid job.";actions.append(note);}
  card.append(actions);root.append(card);
 });
}
async function createRelease(job,remaining,button){
 const suggested=Math.min(remaining,Math.round(Number(job.provider_net)*0.5*100)/100);
 const raw=prompt("Enter amount to release. Suggested first release (50%): "+money(suggested),suggested.toFixed(2));
 if(raw===null)return;const amount=Number(raw);
 if(!Number.isFinite(amount)||amount<=0||amount>remaining){msg("Enter an amount greater than zero and no more than "+money(remaining)+".");return;}
 const note=prompt("Optional admin note for this release:")||"";
 button.disabled=true;
 const {data,error}=await client.rpc("admin_create_provider_earning_release",{p_admin_id:(await client.auth.getUser()).data.user.id,p_provider_id:job.provider_id,p_request_id:job.request_id,p_amount:amount,p_admin_note:note.trim()||null});
 button.disabled=false;
 if(error){msg("Could not create release: "+error.message);return;}
 msg("Release approved and recorded ("+money(amount)+"). Transfer the money using the verified provider bank details, then mark it paid with the bank reference.");
 await load();
}
function renderHistory(){
 const root=el("earningReleaseHistory");root.replaceChildren();
 if(!releases.length){root.textContent="No partial releases yet.";return;}
 releases.forEach(r=>{
  const job=jobs.find(j=>j.request_id===r.request_id),card=document.createElement("article");card.className="provider-job-card";
  const h=document.createElement("h3");h.textContent=money(r.amount)+" · "+r.status.toUpperCase();card.append(h);
  const p=document.createElement("p");p.textContent="Provider: "+(job?.provider.full_name||r.provider_id)+" · Job: "+r.request_id;card.append(p);
  if(r.transfer_reference){const ref=document.createElement("small");ref.textContent="Transfer reference: "+r.transfer_reference;card.append(ref);}
  if(r.admin_note){const n=document.createElement("p");n.textContent="Note: "+r.admin_note;card.append(n);}
  if(r.status==="approved"){
   const b=document.createElement("button");b.type="button";b.className="button primary";b.textContent="Record verified bank transfer";b.addEventListener("click",()=>markPaid(r,b));card.append(b);
  }
  root.append(card);
 });
}
async function markPaid(r,b){
 const reference=prompt("Enter the verified bank transfer reference. Only continue after the transfer is confirmed:");
 if(!reference||reference.trim().length<4)return;
 const note=prompt("Optional payment note:")||"";
 if(!confirm("Confirm that "+money(r.amount)+" was transferred successfully to the provider? This records the transfer; it does not send money."))return;
 b.disabled=true;
 const {error}=await client.rpc("admin_mark_provider_earning_release_paid",{p_admin_id:(await client.auth.getUser()).data.user.id,p_release_id:r.id,p_transfer_reference:reference.trim(),p_admin_note:note.trim()||null});
 b.disabled=false;
 if(error){msg("Could not record transfer: "+error.message);return;}
 msg("Verified provider transfer recorded.");await load();
}
el("refreshReleases").addEventListener("click",load);
start();