const client = window.muhdoraSupabase;
const el = id => document.getElementById(id);
const message = text => { el("adminMessage").textContent = text; };
let requests = [];
let providers = [];
let commissionRates = [];
let earnings = [];
let currentAdminId = null;

const statusNames = {pending:"Pending",accepted:"Accepted",in_progress:"In progress",awaiting_customer_confirmation:"Awaiting customer confirmation",completed:"Completed",cancelled:"Cancelled",declined:"Declined"};
const dateText = value => value ? new Date(value).toLocaleString() : "—";

function money(value) { return "₦"+Number(value||0).toLocaleString("en-NG",{maximumFractionDigits:2}); }

function updateStats() {
  el("totalRequests").textContent = requests.length;
  el("pendingRequests").textContent = requests.filter(r=>r.status==="pending").length;
  el("progressRequests").textContent = requests.filter(r=>r.status==="in_progress").length;
  el("completedRequests").textContent = requests.filter(r=>r.status==="completed").length;
  el("recordedJobValue").textContent = money(earnings.reduce((sum,e)=>sum+Number(e.job_value||0),0));
  el("recordedCommission").textContent = money(earnings.reduce((sum,e)=>sum+Number(e.platform_commission||0),0));
  el("recordedProviderEarnings").textContent = money(earnings.reduce((sum,e)=>sum+Number(e.provider_net||0),0));
}

function renderRequests() {
  const filter = el("statusFilter").value;
  const query = (el("requestSearch")?.value||"").trim().toLowerCase();
  const rows = el("requestRows");
  rows.replaceChildren();
  const shown = requests.filter(r=> (filter==="all" || r.status===filter) && (!query || [r.id,r.contact_name,r.phone,r.category,r.location,r.area,r.neighborhood,r.landmark,r.details].some(v=>String(v||"").toLowerCase().includes(query))));
  if (!shown.length) {
    const tr=document.createElement("tr"), td=document.createElement("td");
    td.colSpan=8; td.textContent="No requests match this search and filter."; tr.append(td); rows.append(tr); return;
  }
  shown.forEach(r=>{
    const tr=document.createElement("tr");tr.id="request-"+r.id;
    const add=(value,label,className="")=>{const td=document.createElement("td");td.dataset.label=label;td.textContent=value??"—";if(className)td.className=className;tr.append(td);};
    add(r.id,"Request");
    add([r.contact_name,r.phone].filter(Boolean).join(" · "),"Customer");
    add([r.category,[r.location,r.area,r.neighborhood,r.landmark ? "Near "+r.landmark : ""].filter(Boolean).join(" · "),r.details].filter(Boolean).join(" — "),"Service & location");
    add(dateText(r.created_at),"Date submitted");
    const statusTd=document.createElement("td");statusTd.dataset.label="Status";
    const badge=document.createElement("span");badge.className="status-pill status-"+r.status;badge.textContent=statusNames[r.status]||r.status;statusTd.append(badge);tr.append(statusTd);
    const assignTd=document.createElement("td");assignTd.dataset.label="Assign provider";
    const assign=document.createElement("select");assign.setAttribute("aria-label","Assign provider for request "+r.id);
    const none=document.createElement("option");none.value="";none.textContent="Unassigned";assign.append(none);
    providers.filter(p=>p.status==="approved").forEach(p=>{const option=document.createElement("option");option.value=p.user_id;option.textContent=p.full_name+(p.business_name?" · "+p.business_name:"");option.selected=p.user_id===r.provider_id;assign.append(option);});
    assign.value=r.provider_id||"";
    assign.addEventListener("change",()=>assignProvider(r.id,assign.value,assign));
    assignTd.append(assign);tr.append(assignTd);
    const actionTd=document.createElement("td");actionTd.dataset.label="Update status";
    const select=document.createElement("select");select.setAttribute("aria-label","Update status for request "+r.id);
    Object.entries(statusNames).forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;option.selected=value===r.status;select.append(option);});
    select.addEventListener("change",()=>changeStatus(r.id,select.value,select));
    actionTd.append(select);tr.append(actionTd);
    const pricingTd=document.createElement("td");pricingTd.dataset.label="Agreed price & earnings";
    const priceInput=document.createElement("input");priceInput.type="number";priceInput.min="1";priceInput.step="0.01";priceInput.placeholder="Agreed price";priceInput.value=r.agreed_job_value??"";priceInput.style.width="120px";
    const commissionInfo=document.createElement("small");commissionInfo.style.display="block";commissionInfo.textContent=r.platform_commission!=null?"MUHDORA: ₦"+Number(r.platform_commission).toLocaleString("en-NG")+" · Provider: ₦"+Number(r.provider_earnings).toLocaleString("en-NG"):"Choose an approved price band";
    const savePrice=document.createElement("button");savePrice.type="button";savePrice.className="button primary";savePrice.textContent="Set price";
    savePrice.addEventListener("click",()=>setJobPrice(r.id,priceInput,savePrice,commissionInfo));
    pricingTd.append(priceInput,savePrice,commissionInfo);tr.append(pricingTd);rows.append(tr);
  });
  if(location.hash)setTimeout(()=>document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({behavior:"smooth",block:"center"}),120);
}

async function loadRequests() {
  const {data,error}=await client.from("service_requests").select("*").order("created_at",{ascending:false});
  if(error){console.error(error);message("Could not load requests: "+error.message);return;}
  requests=data||[];
  const {data:earningData,error:earningError}=await client.from("provider_earnings").select("job_value,platform_commission,provider_net,status").eq("status","earned");
  if(earningError){message("Requests loaded, but earnings summary could not be loaded: "+earningError.message);return;}
  earnings=earningData||[];
  const {data:rateData,error:rateError}=await client.from("commission_rates").select("job_value,min_job_value,max_job_value,commission_amount,commission_percent").eq("active",true).order("min_job_value");
  if(rateError){message("Requests loaded, but commission rates could not be loaded: "+rateError.message);return;}
  commissionRates=rateData||[];
  const {data:providerData,error:providerError}=await client.from("provider_profiles").select("*").order("created_at",{ascending:false});
  if(providerError){console.error(providerError);message("Requests loaded, but provider applications could not be loaded: "+providerError.message);return;}
  providers=providerData||[];renderProviders();updateStats();renderRequests();el("providerAdminSection").hidden=false;message("Administrator access confirmed. "+requests.length+" request(s) and "+providers.length+" provider application(s) loaded.");
}

async function setJobPrice(id,input,button,info){
  const value=Number(input.value);
  if(!Number.isFinite(value)||value<=0){message("Enter a valid agreed job price.");return;}
  const rate=commissionRates.find(x=>value>=Number(x.min_job_value) && (x.max_job_value==null || value<=Number(x.max_job_value)));
  if(!rate){message("No commission band is configured for ₦"+value.toLocaleString("en-NG")+".");return;}
  const item=requests.find(r=>r.id===id);
  if(!item?.provider_id){message("Assign an approved provider before setting the final job price.");return;}
  if(item.status==="completed"){message("This request is already completed; its earnings record cannot be repriced here.");return;}
  button.disabled=true;
  const commission=rate.commission_percent!=null ? value*Number(rate.commission_percent)/100 : Number(rate.commission_amount);
  const net=value-commission;
  const {data:sessionData}=await client.auth.getSession();
  const {error}=await client.from("service_requests").update({
    agreed_job_value:value,platform_commission:commission,provider_earnings:net,
    pricing_set_by:sessionData?.session?.user?.id,pricing_set_at:new Date().toISOString()
  }).eq("id",id);
  button.disabled=false;
  if(error){message("Could not save job price: "+error.message);return;}
  Object.assign(item,{agreed_job_value:value,platform_commission:commission,provider_earnings:net});
  info.textContent="MUHDORA: ₦"+commission.toLocaleString("en-NG")+" · Provider: ₦"+net.toLocaleString("en-NG");
  message("Agreed price saved. Customer confirmation will record the provider's earnings.");
}

async function assignProvider(id,providerId,control){
  control.disabled=true;
  const {error}=await client.from("service_requests").update({provider_id:providerId||null}).eq("id",id);
  control.disabled=false;
  if(error){message("Provider assignment failed: "+error.message);return;}
  const item=requests.find(r=>r.id===id);if(item)item.provider_id=providerId||null;
  message(providerId?"Job assigned to provider.":"Provider assignment removed.");
}

function renderProviders(){
  const rows=el("providerRows");rows.replaceChildren();
  if(!providers.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent="No provider applications yet.";tr.append(td);rows.append(tr);return;}
  providers.forEach(p=>{
    const tr=document.createElement("tr");
    const add=(value,label)=>{const td=document.createElement("td");td.dataset.label=label;td.textContent=value||"—";tr.append(td);};
    add([p.full_name,p.phone].filter(Boolean).join(" · "),"Applicant");add(p.business_name,"Business");add((p.service_categories||[]).join(", "),"Services");add([p.city,p.state].filter(Boolean).join(", "),"Location");add(String(p.years_experience||0)+" years","Experience");
    const td=document.createElement("td");td.dataset.label="Review";
    const status=document.createElement("strong");status.textContent=p.status.toUpperCase();td.append(status);
    if(p.status==="pending"){
      [["approved","Approve"],["rejected","Reject"]].forEach(([value,label])=>{const b=document.createElement("button");b.type="button";b.className="button "+(value==="approved"?"primary":"secondary");b.textContent=label;b.style.margin="5px";b.addEventListener("click",()=>reviewProvider(p.user_id,value,b));td.append(b);});
    }
    tr.append(td);rows.append(tr);
  });
}

async function reviewProvider(userId,status,button){
  button.disabled=true;
  const {error}=await client.from("provider_profiles").update({status}).eq("user_id",userId);
  if(error){button.disabled=false;message("Provider review failed: "+error.message);return;}
  message("Provider application "+status+".");await loadRequests();
  await loadLiveLocations();
}

async function changeStatus(id,status,control) {
  control.disabled=true;
  const {error}=await client.from("service_requests").update({status}).eq("id",id);
  control.disabled=false;
  if(error){console.error(error);message("Status update failed: "+error.message);return;}
  const item=requests.find(r=>r.id===id);if(item)item.status=status;
  updateStats();renderRequests();message("Request status updated to "+(statusNames[status]||status)+".");
}


async function loadLiveLocations(){
 const host=el("liveLocationRows");if(!host)return;
 const {data,error}=await client.from("request_live_locations").select("request_id,customer_id,provider_id,latitude,longitude,accuracy_m,customer_sharing,admin_forwarded,updated_at,expires_at").eq("customer_sharing",true).gt("expires_at",new Date().toISOString()).order("updated_at",{ascending:false});
 host.replaceChildren();if(error){host.textContent="Could not load live locations: "+error.message;return;}
 if(!data?.length){host.textContent="No customers are currently sharing live locations.";return;}
 data.forEach(loc=>{const row=document.createElement("article");row.className="provider-job-card";
 const h=document.createElement("h3");h.textContent="Request "+loc.request_id.slice(0,8);
 const p=document.createElement("p");p.textContent=loc.latitude==null?"Waiting for customer GPS…":"Coordinates: "+loc.latitude.toFixed(6)+", "+loc.longitude.toFixed(6)+" · Accuracy ±"+Math.round(loc.accuracy_m||0)+"m";
 const meta=document.createElement("small");meta.textContent="Last update: "+new Date(loc.updated_at).toLocaleString()+" · "+(loc.admin_forwarded?"Forwarded to provider":"Admin only");
 row.append(h,p,meta);
 if(loc.latitude!=null){const map=document.createElement("a");map.href="https://www.google.com/maps?q="+loc.latitude+","+loc.longitude;map.target="_blank";map.rel="noopener";map.textContent="Open map";row.append(map);}
 const b=document.createElement("button");b.type="button";b.className="button "+(loc.admin_forwarded?"secondary":"primary");b.textContent=loc.admin_forwarded?"Stop provider access":"Forward to assigned provider";
 b.disabled=!loc.provider_id||loc.latitude==null;b.addEventListener("click",async()=>{b.disabled=true;const {data,error}=await client.rpc("admin_set_live_location_forwarding",{p_request_id:loc.request_id,p_forward:!loc.admin_forwarded});if(error){message("Could not update provider access: "+error.message);b.disabled=false;return;}if(data!==true){message("No active shared location was found to update. Refresh and try again.");b.disabled=false;return;}message(loc.admin_forwarded?"Provider access stopped.":"Live location forwarded to assigned provider.");loadLiveLocations();});
 row.append(b);host.append(row);});
}

async function start() {
  if(!client){message("Secure connection unavailable. Please try again later.");return;}
  const {data,error}=await client.auth.getSession();
  if(error||!data.session){message("Please sign in with your administrator account.");setTimeout(()=>location.replace("admin-login.html"),1200);return;}
  currentAdminId=data.session.user.id;
  const {data:admin,error:adminError}=await client.from("admin_users").select("user_id").eq("user_id",data.session.user.id).maybeSingle();
  if(adminError||!admin){message("Access denied. This account is not authorised to use the MUHDORA Admin Dashboard.");return;}
  el("adminPanel").hidden=false;
  await loadRequests();
  await loadLiveLocations();
}
el("refreshRequests").addEventListener("click",loadRequests);
el("refreshLiveLocations")?.addEventListener("click",loadLiveLocations);
setInterval(()=>{if(!document.hidden)loadLiveLocations();},10000);
el("statusFilter").addEventListener("change",renderRequests);
el("requestSearch").addEventListener("input",renderRequests);
el("adminSignOut").addEventListener("click",async e=>{e.preventDefault();const target=new URL("admin-login.html?logged_out=1",window.location.href);try{if(client){const {error}=await client.auth.signOut({scope:"local"});if(error)console.error("Administrator sign-out error:",error);}}catch(error){console.error("Administrator sign-out error:",error);}window.location.assign(target.href);});
start();
