(()=> {
const client=window.muhdoraSupabase, el=id=>document.getElementById(id);
const labels={pending:"Pending",accepted:"Accepted",in_progress:"In progress",awaiting_customer_confirmation:"Awaiting your confirmation",completed:"Completed",declined:"Declined",cancelled:"Cancelled"};
let watchId=null,activeRequest=null,writeTimer=null,lastPosition=null;
const stopWatch=()=>{if(watchId!==null)navigator.geolocation.clearWatch(watchId);watchId=null;if(writeTimer)clearInterval(writeTimer);writeTimer=null;};
async function savePosition(){if(!activeRequest||!lastPosition)return;const p=lastPosition.coords;const {error}=await client.from("request_live_locations").update({latitude:p.latitude,longitude:p.longitude,accuracy_m:p.accuracy,updated_at:new Date().toISOString(),expires_at:new Date(Date.now()+30*60*1000).toISOString()}).eq("request_id",activeRequest);if(error)el("requestMessage").textContent="Location update paused: "+error.message;}
async function startSharing(requestId,button){
 if(activeRequest && activeRequest!==requestId){el("requestMessage").textContent="You are already sharing your location for another request. Stop that sharing session first.";return;}
 if(!navigator.geolocation){el("requestMessage").textContent="Live location is not supported by this browser.";return;}
 if(!confirm("Share your live location with MUHDORA? The admin will see it first and can choose to share it with your assigned provider. Sharing stops when the job ends or you stop it."))return;
 button.disabled=true;activeRequest=requestId;
 const {error}=await client.from("request_live_locations").update({customer_sharing:true,started_at:new Date().toISOString(),expires_at:new Date(Date.now()+30*60*1000).toISOString(),updated_at:new Date().toISOString()}).eq("request_id",requestId);
 if(error){button.disabled=false;el("requestMessage").textContent="Could not enable sharing: "+error.message;return;}
 watchId=navigator.geolocation.watchPosition(pos=>{lastPosition=pos;savePosition();},err=>{el("requestMessage").textContent="Location permission or GPS error: "+err.message;stopWatch();},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
 writeTimer=setInterval(savePosition,10000);button.textContent="Stop sharing location";button.disabled=false;button.onclick=()=>stopSharing(requestId,button);el("requestMessage").textContent="Live location sharing is on while this page remains open.";
}
async function stopSharing(id,button){stopWatch();const {error}=await client.from("request_live_locations").update({customer_sharing:false,latitude:null,longitude:null,expires_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("request_id",id);if(error){el("requestMessage").textContent="Could not stop sharing: "+error.message;return;}activeRequest=null;button.textContent="Share live location";button.onclick=()=>startSharing(id,button);el("requestMessage").textContent="Live location sharing stopped.";}
async function load(){
 const {data:{session},error}=await client.auth.getSession();if(error||!session){location.replace("login.html?type=customer");return;}
 const {data:profile,error:profileError}=await client.from("profiles").select("account_type").eq("id",session.user.id).maybeSingle();
 const {data:admin}=await client.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
 if(profileError){el("requestMessage").textContent="We could not verify your customer account. Please refresh.";return;}
 if(admin){location.replace("switch-account.html?portal=customer&from=admin");return;}
 if(profile?.account_type!=="customer"){location.replace("switch-account.html?portal=customer&from=provider");return;}
 el("requestMessage").textContent="Loading your requests...";
 const {data,error:err}=await client.from("service_requests").select("id,category,location,area,neighborhood,landmark,details,preferred_date,status,created_at,provider_id,agreed_job_value,platform_commission,provider_earnings,payment_status,paid_at").eq("user_id",session.user.id).order("created_at",{ascending:false});
 if(err){el("requestMessage").textContent="Could not load your requests. Please refresh.";return;}
 const rows=data||[];
 if(activeRequest && !rows.some(r=>r.id===activeRequest && ["accepted","in_progress"].includes(r.status))){stopWatch();activeRequest=null;lastPosition=null;}
 const count=s=>rows.filter(r=>r.status===s).length;
 el("requestSummary").innerHTML=[["Total requests",rows.length],["In progress",rows.filter(r=>["accepted","in_progress"].includes(r.status)).length],["Needs attention",count("awaiting_customer_confirmation")],["Completed",count("completed")]].map(([a,b])=>'<article class="customer-overview-card"><span>'+a+'</span><strong>'+b+'</strong></article>').join("");
 const list=el("requestList");list.replaceChildren();
 if(!rows.length){const p=document.createElement("p");p.className="provider-empty";p.textContent="You have not submitted a service request yet.";list.append(p);}
 for(const r of rows){const card=document.createElement("article");card.className="provider-job-card";card.id="request-"+r.id;const h=document.createElement("div");h.className="provider-job-heading";const title=document.createElement("h3");title.textContent=r.category||"Service request";const badge=document.createElement("span");badge.className="status-pill status-"+r.status;badge.textContent=labels[r.status]||r.status;h.append(title,badge);const p=document.createElement("p");p.textContent=r.details||"";const meta=document.createElement("small");meta.className="provider-job-meta";meta.textContent=[r.location,r.area,r.neighborhood,r.landmark?"Near "+r.landmark:"",new Date(r.created_at).toLocaleString()].filter(Boolean).join(" · ");card.append(h,p,meta);
 if(r.payment_status==="paid"){
  const paid=document.createElement("p");paid.className="customer-request-progress";paid.textContent="Wallet payment successful: ₦"+Number(r.agreed_job_value||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})+(r.paid_at?" · "+new Date(r.paid_at).toLocaleString():"");card.append(paid);
 }else if(r.agreed_job_value!=null && Number(r.agreed_job_value)>0 && r.provider_id && ["accepted","in_progress"].includes(r.status)){
  const quote=document.createElement("section");quote.className="customer-request-progress";
  const quoteTitle=document.createElement("strong");quoteTitle.textContent="Your service quote";quote.append(quoteTitle);
  const quotePrice=document.createElement("p");quotePrice.textContent="Total to pay: ₦"+Number(r.agreed_job_value).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});quote.append(quotePrice);
  if(r.platform_commission!=null && r.provider_earnings!=null){const split=document.createElement("small");split.textContent="MUHDORA commission: ₦"+Number(r.platform_commission).toLocaleString("en-NG",{maximumFractionDigits:2})+" · Provider share: ₦"+Number(r.provider_earnings).toLocaleString("en-NG",{maximumFractionDigits:2});quote.append(split);}
  const pay=document.createElement("button");pay.type="button";pay.className="button primary";pay.textContent="Review quote & pay from wallet";
  pay.onclick=async()=>{
   if(!window.confirm("Approve this service quote of ₦"+Number(r.agreed_job_value).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})+" and pay from your MUHDORA wallet? This will deduct the amount immediately."))
    return;
   pay.disabled=true;pay.textContent="Processing secure payment...";
   const {data:paid,error:payError}=await client.rpc("pay_service_request_from_wallet",{p_request_id:r.id});
   if(payError||paid!==true){pay.disabled=false;pay.textContent="Review quote & pay from wallet";el("requestMessage").textContent=payError?.message||"Payment was not confirmed. Your wallet has not been charged.";return;}
   el("requestMessage").textContent="Payment successful. Your wallet has been charged for this service.";
   await load();
  };
  quote.append(pay);card.append(quote);
 }else if(r.payment_status==="unpaid" && r.agreed_job_value==null && r.provider_id){
  const waiting=document.createElement("small");waiting.textContent="Waiting for MUHDORA to set the agreed service price.";card.append(waiting);
 }
 const stages=["Request submitted","Provider accepted","Work started","Review completed work","Completed"];
 const stageIndex=({pending:0,accepted:1,in_progress:2,awaiting_customer_confirmation:3,completed:4})[r.status];
 if(stageIndex!==undefined){
  const timeline=document.createElement("ol");timeline.className="request-progress-timeline";timeline.setAttribute("aria-label","Service request progress");
  stages.forEach((stage,index)=>{
   const item=document.createElement("li");item.className="request-progress-step "+(index<stageIndex?"is-complete":index===stageIndex?"is-current":"is-upcoming");
   const marker=document.createElement("span");marker.className="request-progress-marker";marker.setAttribute("aria-hidden","true");
   const copy=document.createElement("span");copy.className="request-progress-copy";
   const name=document.createElement("strong");name.textContent=stage;
   const state=document.createElement("small");state.textContent=index<stageIndex?"Done":index===stageIndex?"Current stage":"Not reached yet";
   copy.append(name,state);item.append(marker,copy);timeline.append(item);
  });
  card.append(timeline);
 }else if(["declined","cancelled"].includes(r.status)){
  const terminal=document.createElement("p");terminal.className="request-terminal-state";terminal.textContent=r.status==="declined"?"This request was declined by the provider.":"This request has been cancelled.";card.append(terminal);
 }
 if(r.status==="pending"){
  const cancel=document.createElement("button");cancel.type="button";cancel.className="button secondary";cancel.textContent="Cancel request";
  cancel.onclick=async()=>{if(!window.confirm("Cancel this service request? This can only be done before a provider accepts it."))return;cancel.disabled=true;const {data:{session}}=await client.auth.getSession();if(!session){cancel.disabled=false;el("requestMessage").textContent="Please sign in again.";return;}const {error}=await client.from("service_requests").update({status:"cancelled"}).eq("id",r.id).eq("user_id",session.user.id).eq("status","pending");if(error){cancel.disabled=false;el("requestMessage").textContent="Could not cancel this request. It may already have been accepted; please refresh or contact MUHDORA support.";return;}el("requestMessage").textContent="Your pending request has been cancelled.";await load();};
  card.append(cancel);
 }
 if(r.status==="awaiting_customer_confirmation"){
  const confirm=document.createElement("button");confirm.type="button";confirm.className="button primary";confirm.textContent="Confirm work completed";
  confirm.onclick=async()=>{if(!window.confirm("Have you checked the work and are satisfied that it is complete?"))return;confirm.disabled=true;const {data:{session}}=await client.auth.getSession();if(!session){confirm.disabled=false;el("requestMessage").textContent="Please sign in again.";return;}const {error}=await client.from("service_requests").update({status:"completed"}).eq("id",r.id).eq("user_id",session.user.id).eq("status","awaiting_customer_confirmation");if(error){confirm.disabled=false;el("requestMessage").textContent="Could not confirm completion. Please refresh and try again.";return;}el("requestMessage").textContent="Thank you. Your request is now marked completed.";await load();};
  card.append(confirm);
 }
 if(["accepted","in_progress"].includes(r.status)&&r.provider_id){const b=document.createElement("button");b.type="button";b.className="button primary";b.textContent="Share live location";b.onclick=()=>startSharing(r.id,b);const {data:loc}=await client.from("request_live_locations").select("customer_sharing,expires_at").eq("request_id",r.id).maybeSingle();const sharingIsActive=!!loc?.customer_sharing&&(!loc.expires_at||new Date(loc.expires_at).getTime()>Date.now());if(sharingIsActive){b.textContent="Stop sharing location";b.onclick=()=>stopSharing(r.id,b);}card.append(b);}
 list.append(card);}
 el("requestMessage").textContent=rows.length+" request(s) found.";if(location.hash)setTimeout(()=>document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({behavior:"smooth",block:"center"}),120);
}
el("refreshRequests").addEventListener("click",load);load();setInterval(()=>{if(!document.hidden)load();},30000);
window.addEventListener("beforeunload",stopWatch);
})();