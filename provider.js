const client = window.muhdoraSupabase;
const el = id => document.getElementById(id);
let currentUser = null;
let providerProfile = null;
let jobs = [];
let earnings = [];
let payoutRequests = [];
let payoutBanksLoaded = false;
let forwardedLocations = [];
let jobSearch = "";
let jobFilter = "all";
const statusLabels = {pending:"Awaiting response",accepted:"Accepted",in_progress:"In progress",awaiting_customer_confirmation:"Awaiting customer confirmation",completed:"Completed",cancelled:"Cancelled",declined:"Declined"};
const safeText = value => value == null || value === "" ? "—" : String(value);

async function loadProvider() {
  const {data:{session},error:sessionError}=await client.auth.getSession();
  if(sessionError || !session){location.replace("login.html");return;}
  currentUser=session.user;
  const {data:accountProfile,error:accountError}=await client.from("profiles").select("account_type").eq("id",currentUser.id).maybeSingle();
  if(accountError || accountProfile?.account_type!=="provider"){await client.auth.signOut();location.replace("login.html");return;}
  const {data:profile,error}=await client.from("provider_profiles").select("*").eq("user_id",currentUser.id).maybeSingle();
  if(error){el("providerMessage").textContent="Could not load provider profile: "+error.message;return;}
  providerProfile=profile;
  if(el("providerApplication"))el("providerApplication").hidden=true;if(el("providerPending"))el("providerPending").hidden=true;if(el("providerJobs"))el("providerJobs").hidden=true;if(el("providerOverview"))el("providerOverview").hidden=true;if(el("providerPayoutPanel"))el("providerPayoutPanel").hidden=true;
  if(!profile){if(el("providerApplication"))el("providerApplication").hidden=false;el("providerMessage").textContent="You are signed in. Complete the provider application to get started.";return;}
  if(profile.status!=="approved"){
    if(el("providerPending"))el("providerPending").hidden=false;
    el("providerStatusTitle").textContent=profile.status==="rejected"?"Application not approved":profile.status==="suspended"?"Provider account suspended":"Application under review";
    el("providerStatusText").textContent=profile.status==="rejected"?(profile.admin_notes||"Your application was not approved. Please contact MUHDORA for more information."):profile.status==="suspended"?(profile.admin_notes||"Your provider access is currently suspended."): "Your application has been received. MUHDORA will review your details before you can receive jobs.";
    el("providerMessage").textContent="Provider application status: "+profile.status+".";
    return;
  }
  if(el("providerJobs"))el("providerJobs").hidden=false;if(el("providerOverview"))el("providerOverview").hidden=false;if(el("providerPayoutPanel"))el("providerPayoutPanel").hidden=false;
  await loadJobs();
}

async function submitProviderApplication(event){
  event.preventDefault();
  const button=el("providerForm").querySelector('button[type="submit"]');
  const categories=Array.from(el("providerServices").selectedOptions).map(o=>o.value);
  if(!categories.length){el("providerFormMessage").textContent="Choose at least one service.";return;}
  button.disabled=true;el("providerFormMessage").textContent="Submitting your application...";
  const record={user_id:currentUser.id,full_name:el("providerName").value.trim(),phone:el("providerPhone").value.trim(),business_name:el("providerBusiness").value.trim()||null,service_categories:categories,bio:el("providerBio").value.trim(),state:el("providerState").value,city:el("providerCity").value.trim(),years_experience:Number(el("providerExperience").value),portfolio_url:el("providerPortfolio").value.trim()||null,status:"pending"};
  const {error}=await client.from("provider_profiles").insert(record);
  button.disabled=false;
  if(error){el("providerFormMessage").textContent="Application could not be submitted: "+error.message;return;}
  el("providerForm").reset();await loadProvider();
}

async function loadJobs(){
  const {data,error}=await client.from("service_requests").select("id,category,location,area,neighborhood,landmark,details,preferred_date,contact_name,phone,status,created_at,agreed_job_value,platform_commission,provider_earnings,provider_arrived_at,provider_arrival_location,provider_arrival_note").eq("provider_id",currentUser.id).order("created_at",{ascending:false});
  if(error){el("providerMessage").textContent="Could not load assigned jobs: "+error.message;return;}
  jobs=data||[];
  const {data:locationData}=await client.from("request_live_locations").select("request_id,latitude,longitude,accuracy_m,updated_at,expires_at").eq("provider_id",currentUser.id).eq("admin_forwarded",true).eq("customer_sharing",true).gt("expires_at",new Date().toISOString());
  forwardedLocations=locationData||[];
  const {data:earningData,error:earningError}=await client.from("provider_earnings").select("request_id,job_value,platform_commission,provider_net,earned_at").eq("provider_id",currentUser.id).eq("status","earned").order("earned_at",{ascending:false});
  if(earningError){el("providerMessage").textContent="Jobs loaded, but earnings could not be loaded: "+earningError.message;return;}
  earnings=earningData||[];
  if(el("providerEarningsTotal"))el("providerEarningsTotal").textContent="₦"+earnings.reduce((sum,e)=>sum+Number(e.provider_net||0),0).toLocaleString("en-NG");
  if(el("providerPayoutPanel")){await loadPayouts();await loadPayoutBanks();}
  if(el("providerJobTotal"))el("providerJobTotal").textContent=jobs.length;
  if(el("providerJobPending"))el("providerJobPending").textContent=jobs.filter(j=>j.status==="pending").length;
  if(el("providerJobProgress"))el("providerJobProgress").textContent=jobs.filter(j=>j.status==="in_progress").length;
  if(el("providerJobCompleted"))el("providerJobCompleted").textContent=jobs.filter(j=>j.status==="completed" || j.status==="awaiting_customer_confirmation").length;
  if(el("providerJobList"))renderJobs();el("providerMessage").textContent="Approved provider account. "+jobs.length+" assigned job(s) loaded.";
}

async function loadPayouts(){
  if(!el("payoutAmount")||!el("providerPayoutHistory"))return;
  const {data,error}=await client.from("provider_payout_requests").select("id,amount,bank_name,bank_code,account_number,account_name,status,admin_note,created_at,processed_at").eq("provider_id",currentUser.id).order("created_at",{ascending:false});
  if(error){el("payoutMessage").textContent="Could not load payout history: "+error.message;return;}
  payoutRequests=data||[];
  const earned=earnings.reduce((s,e)=>s+Number(e.provider_net||0),0);
  const {data:releaseRows,error:releaseError}=await client.from("provider_earning_releases").select("amount,status,request_id,transfer_reference,admin_note,created_at,paid_at").eq("provider_id",currentUser.id).order("created_at",{ascending:false});
  if(releaseError){el("payoutMessage").textContent="Could not load staged earnings: "+releaseError.message;return;}
  const staged=releaseRows||[];
  const releaseAllocated=staged.filter(r=>["approved","paid"].includes(r.status)).reduce((s,r)=>s+Number(r.amount||0),0);
  const actuallyReleased=staged.filter(r=>r.status==="paid").reduce((s,r)=>s+Number(r.amount||0),0);
  const awaitingTransfer=staged.filter(r=>r.status==="approved").reduce((s,r)=>s+Number(r.amount||0),0);
  const reserved=payoutRequests.filter(p=>["requested","approved","processing","paid"].includes(p.status)).reduce((s,p)=>s+Number(p.amount||0),0);
  const available=Math.max(0,earned-releaseAllocated-reserved);
  if(el("payoutReleased"))el("payoutReleased").textContent="₦"+actuallyReleased.toLocaleString("en-NG");
  if(el("payoutAwaitingRelease"))el("payoutAwaitingRelease").textContent="₦"+awaitingTransfer.toLocaleString("en-NG");
  el("payoutEarned").textContent="₦"+earned.toLocaleString("en-NG");
  el("payoutReserved").textContent="₦"+reserved.toLocaleString("en-NG");
  el("payoutAvailable").textContent="₦"+available.toLocaleString("en-NG");
  el("payoutAmount").max=available.toFixed(2);
  const history=el("providerPayoutHistory");history.replaceChildren();
  staged.forEach(item=>{
    const card=document.createElement("article");card.className="provider-job-card";
    const title=document.createElement("h3");title.textContent="Partial earning release · ₦"+Number(item.amount).toLocaleString("en-NG")+" · "+String(item.status).toUpperCase();card.append(title);
    const date=document.createElement("small");date.textContent="Recorded "+new Date(item.created_at).toLocaleString();card.append(date);
    if(item.transfer_reference){const ref=document.createElement("p");ref.textContent="Transfer reference: "+item.transfer_reference;card.append(ref);}
    if(item.admin_note){const note=document.createElement("p");note.textContent="MUHDORA note: "+item.admin_note;card.append(note);}
    history.append(card);
  });
  if(!payoutRequests.length){const p=document.createElement("p");p.className="provider-empty";p.textContent="You have not made a withdrawal request yet.";history.append(p);return;}
  payoutRequests.forEach(item=>{
    const card=document.createElement("article");card.className="provider-job-card";
    const title=document.createElement("h3");title.textContent="₦"+Number(item.amount).toLocaleString("en-NG")+" · "+String(item.status).toUpperCase();card.append(title);
    const bank=document.createElement("p");bank.textContent=(item.bank_name||"Bank")+" · Account ending "+String(item.account_number).slice(-4);card.append(bank);
    const date=document.createElement("small");date.textContent="Requested "+new Date(item.created_at).toLocaleString();card.append(date);
    if(item.admin_note){const note=document.createElement("p");note.textContent="MUHDORA note: "+item.admin_note;card.append(note);}
    history.append(card);
  });
}
async function loadPayoutBanks(){
  if(!el("payoutBank")||payoutBanksLoaded)return;
  const select=el("payoutBank");
  select.innerHTML='<option value="">Loading supported banks…</option>';
  const {data,error}=await client.functions.invoke("provider-payout-support",{body:{action:"list_banks"}});
  if(error||!Array.isArray(data?.banks)){select.innerHTML='<option value="">Banks unavailable — refresh and try again</option>';el("payoutMessage").textContent="Could not load bank list: "+(data?.error||error?.message||"Unknown error");return;}
  select.innerHTML='<option value="">Choose your bank</option>';
  data.banks.sort((a,b)=>a.name.localeCompare(b.name)).forEach(bank=>{const option=document.createElement("option");option.value=bank.code;option.textContent=bank.name;option.dataset.name=bank.name;select.append(option);});
  payoutBanksLoaded=true;
}
async function verifyPayoutAccount(){
  const bank=el("payoutBank").selectedOptions[0],account=el("payoutAccountNumber").value.trim(),button=el("verifyPayoutAccount");
  if(!bank?.value||!/^\d{10}$/.test(account)){el("payoutMessage").textContent="Choose a bank and enter the 10-digit account number first.";return;}
  button.disabled=true;button.textContent="Verifying…";el("payoutMessage").textContent="Checking account details with Monnify…";
  const {data,error}=await client.functions.invoke("provider-payout-support",{body:{action:"verify_account",accountNumber:account,bankCode:bank.value}});
  button.disabled=false;button.textContent="Verify bank account";
  if(error||!data?.accountName){el("payoutAccountName").value="";el("payoutMessage").textContent="Account verification failed: "+(data?.error||error?.message||"Check the details.");return;}
  el("payoutAccountName").value=data.accountName;el("payoutMessage").textContent="Bank account verified successfully.";
}
el("verifyPayoutAccount")?.addEventListener("click",verifyPayoutAccount);
el("payoutBank")?.addEventListener("change",()=>{el("payoutAccountName").value="";});
el("payoutAccountNumber")?.addEventListener("input",()=>{el("payoutAccountName").value="";});
async function submitPayoutRequest(event){
  event.preventDefault();
  const button=el("payoutSubmit"),amount=Number(el("payoutAmount").value);
  if(!Number.isFinite(amount)||amount<=0){el("payoutMessage").textContent="Enter a valid amount.";return;}
  if(!el("payoutBank").value||!el("payoutAccountName").value.trim()){el("payoutMessage").textContent="Select a bank and verify the account name before submitting.";return;}
  button.disabled=true;el("payoutMessage").textContent="Submitting your secure request…";
  const {data,error}=await client.functions.invoke("provider-payout-support",{body:{
    action:"submit_request",amount,bankCode:el("payoutBank").value,
    accountNumber:el("payoutAccountNumber").value.trim(),
    bankName:el("payoutBank").selectedOptions[0]?.dataset.name||""
  }});
  button.disabled=false;
  if(error||!data?.success){el("payoutMessage").textContent="Request not submitted: "+(data?.error||error?.message||"Unknown error");return;}
  el("payoutRequestForm").reset();el("payoutMessage").textContent="Payout request submitted for founder review. No transfer has been made.";
  await loadPayouts();
}
el("payoutRequestForm")?.addEventListener("submit",submitPayoutRequest);

function renderJobs(){
  const list=el("providerJobList");list.replaceChildren();
  if(!jobs.length){const p=document.createElement("p");p.className="provider-empty";p.textContent="No jobs have been assigned to you yet. Check back later.";list.append(p);return;}
  const filtered=jobs.filter(job=>{
    const haystack=[job.id,job.category,job.location,job.area,job.neighborhood,job.landmark,job.details,job.contact_name].filter(Boolean).join(" ").toLowerCase();
    return (jobFilter==="all"||job.status===jobFilter)&&(!jobSearch||haystack.includes(jobSearch));
  });
  if(!filtered.length){const p=document.createElement("p");p.className="provider-empty";p.textContent=jobs.length?"No assigned jobs match your search or filter.":"No jobs have been assigned to you yet. Check back later.";list.append(p);return;}
  filtered.forEach(job=>{
    const card=document.createElement("article");card.className="provider-job-card";card.id="job-"+job.id;
    const heading=document.createElement("div");heading.className="provider-job-heading";
    const title=document.createElement("h3");title.textContent=job.category||"Service request";
    const badge=document.createElement("span");badge.className="status-pill status-"+job.status;badge.textContent=statusLabels[job.status]||job.status;
    heading.append(title,badge);card.append(heading);
    const live=forwardedLocations.find(x=>x.request_id===job.id);
    if(live&&live.latitude!=null){const link=document.createElement("a");link.href="https://www.google.com/maps?q="+live.latitude+","+live.longitude;link.target="_blank";link.rel="noopener";link.className="button primary";link.textContent="Open customer live location";const note=document.createElement("small");note.textContent="Customer shared location · Updated "+new Date(live.updated_at).toLocaleTimeString();card.append(link,note);}
    const detail=document.createElement("p");detail.textContent=job.details;card.append(detail);
    const address=[job.location,job.area,job.neighborhood,job.landmark ? "Near "+job.landmark : ""].filter(Boolean).join(" · ");
    const meta=document.createElement("div");meta.className="provider-job-meta";meta.textContent="Location: "+(address||"—")+" · Preferred date: "+safeText(job.preferred_date)+" · Customer: "+safeText(job.contact_name);card.append(meta);
    if(job.provider_arrived_at){const arrival=document.createElement("p");arrival.className="provider-job-meta";arrival.textContent="Arrival recorded: "+safeText(job.provider_arrival_location)+" · "+new Date(job.provider_arrived_at).toLocaleString()+(job.provider_arrival_note?" · "+job.provider_arrival_note:"");card.append(arrival);}
    if(job.agreed_job_value!=null){
      const price=document.createElement("p");price.className="provider-job-meta";
      price.textContent="Agreed job value: ₦"+Number(job.agreed_job_value).toLocaleString("en-NG")+" · MUHDORA commission: ₦"+Number(job.platform_commission).toLocaleString("en-NG")+" · Your expected earnings: ₦"+Number(job.provider_earnings).toLocaleString("en-NG");
      card.append(price);
    }
    const actions=document.createElement("div");actions.className="provider-job-actions";
    if(job.phone){const call=document.createElement("a");call.className="button secondary";call.href="tel:"+String(job.phone).replace(/[^+0-9]/g,"");call.textContent="Call customer";actions.append(call);}
    if(address){const directions=document.createElement("a");directions.className="button secondary";directions.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(address);directions.target="_blank";directions.rel="noopener";directions.textContent="Get directions";actions.append(directions);}
    const choices=job.status==="pending"?[["accepted","Accept job"],["declined","Decline job"]]:job.status==="accepted"?[["in_progress","Start job"],["declined","Decline job"]]:job.status==="in_progress"?[["awaiting_customer_confirmation","Mark work finished"]]:[];
    choices.forEach(([status,label])=>{const button=document.createElement("button");button.type="button";button.className="button "+(status==="declined"?"secondary":"primary");button.textContent=label;button.addEventListener("click",()=>updateJob(job.id,status,button));actions.append(button);});
    if(job.status==="accepted" || job.status==="in_progress"){const arrived=document.createElement("button");arrived.type="button";arrived.className="button secondary";arrived.textContent=job.provider_arrived_at?"Update arrival details":"Record arrival";arrived.addEventListener("click",()=>recordArrival(job,arrived));actions.append(arrived);}
    if(actions.childElementCount)card.append(actions);list.append(card);
  });
  if(location.hash)setTimeout(()=>document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({behavior:"smooth",block:"center"}),120);
}
async function updateJob(id,status,button){
  const confirmations={
    declined:"Are you sure you want to decline this job? MUHDORA will update the customer and admin.",
    awaiting_customer_confirmation:"Confirm that the work is finished and ready for the customer to review."
  };
  if(confirmations[status]&&!window.confirm(confirmations[status]))return;
  const originalLabel=button.textContent;
  button.disabled=true;
  button.textContent=status==="accepted"?"Accepting…":status==="in_progress"?"Starting…":status==="declined"?"Declining…":"Updating…";
  const {error}=await client.from("service_requests").update({status}).eq("id",id).eq("provider_id",currentUser.id);
  if(error){
    button.disabled=false;button.textContent=originalLabel;
    el("providerMessage").textContent="Could not update job: "+error.message;
    return;
  }
  el("providerMessage").textContent=status==="awaiting_customer_confirmation"?"Work marked finished. The customer has been asked to confirm completion.":status==="declined"?"Job declined. MUHDORA has been notified.":"Job updated successfully.";
  await loadJobs();
}
el("providerForm")?.addEventListener("submit",submitProviderApplication);
el("providerJobSearch")?.addEventListener("input",event=>{jobSearch=event.target.value.trim().toLowerCase();renderJobs();});
el("providerJobFilter")?.addEventListener("change",event=>{jobFilter=event.target.value;renderJobs();});
el("providerRefresh")?.addEventListener("click",loadProvider);
el("providerSignOut")?.addEventListener("click",async event=>{event.preventDefault();await client.auth.signOut();location.replace("login.html");});
if(client){loadProvider();setInterval(()=>{if(!document.hidden)loadProvider();},20000);window.addEventListener("focus",()=>{if(!document.hidden)loadProvider();});}else el("providerMessage").textContent="Secure connection unavailable. Please try again later.";

async function recordArrival(job,button){const place=prompt("Enter the place or area where you have arrived:");if(!place||!place.trim())return;const note=prompt("Optional arrival note (e.g. near the main gate):")||"";button.disabled=true;const {error}=await client.from("service_requests").update({provider_arrived_at:new Date().toISOString(),provider_arrival_location:place.trim(),provider_arrival_note:note.trim()}).eq("id",job.id).eq("provider_id",currentUser.id);button.disabled=false;if(error){el("providerMessage").textContent="Could not save arrival details: "+error.message;return;}el("providerMessage").textContent="Arrival details shared with the customer.";await loadJobs();}
