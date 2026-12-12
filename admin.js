const client = window.muhdoraSupabase;
const el = id => document.getElementById(id);
const message = text => { el("adminMessage").textContent = text; };
let requests = [];
let providers = [];

const statusNames = {pending:"Pending",accepted:"Accepted",in_progress:"In progress",awaiting_customer_confirmation:"Awaiting customer confirmation",completed:"Completed",cancelled:"Cancelled",declined:"Declined"};
const dateText = value => value ? new Date(value).toLocaleString() : "—";

function updateStats() {
  el("totalRequests").textContent = requests.length;
  el("pendingRequests").textContent = requests.filter(r=>r.status==="pending").length;
  el("progressRequests").textContent = requests.filter(r=>r.status==="in_progress").length;
  el("completedRequests").textContent = requests.filter(r=>r.status==="completed").length;
}

function renderRequests() {
  const filter = el("statusFilter").value;
  const rows = el("requestRows");
  rows.replaceChildren();
  const shown = requests.filter(r=>filter==="all" || r.status===filter);
  if (!shown.length) {
    const tr=document.createElement("tr"), td=document.createElement("td");
    td.colSpan=7; td.textContent="No requests match this filter."; tr.append(td); rows.append(tr); return;
  }
  shown.forEach(r=>{
    const tr=document.createElement("tr");
    const add=(value, className="")=>{const td=document.createElement("td");td.textContent=value??"—";if(className)td.className=className;tr.append(td);};
    add(r.id);
    add([r.contact_name,r.phone].filter(Boolean).join(" · "));
    add([r.category,r.location,r.details].filter(Boolean).join(" — "));
    add(dateText(r.created_at));
    const statusTd=document.createElement("td");
    const badge=document.createElement("span");badge.className="status-pill status-"+r.status;badge.textContent=statusNames[r.status]||r.status;statusTd.append(badge);tr.append(statusTd);
    const assignTd=document.createElement("td");
    const assign=document.createElement("select");assign.setAttribute("aria-label","Assign provider for request "+r.id);
    const none=document.createElement("option");none.value="";none.textContent="Unassigned";assign.append(none);
    providers.filter(p=>p.status==="approved").forEach(p=>{const option=document.createElement("option");option.value=p.user_id;option.textContent=p.full_name+(p.business_name?" · "+p.business_name:"");option.selected=p.user_id===r.provider_id;assign.append(option);});
    assign.value=r.provider_id||"";
    assign.addEventListener("change",()=>assignProvider(r.id,assign.value,assign));
    assignTd.append(assign);tr.append(assignTd);
    const actionTd=document.createElement("td");
    const select=document.createElement("select");select.setAttribute("aria-label","Update status for request "+r.id);
    Object.entries(statusNames).forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;option.selected=value===r.status;select.append(option);});
    select.addEventListener("change",()=>changeStatus(r.id,select.value,select));
    actionTd.append(select);tr.append(actionTd);rows.append(tr);
  });
}

async function loadRequests() {
  const {data,error}=await client.from("service_requests").select("*").order("created_at",{ascending:false});
  if(error){console.error(error);message("Could not load requests: "+error.message);return;}
  requests=data||[];
  const {data:providerData,error:providerError}=await client.from("provider_profiles").select("*").order("created_at",{ascending:false});
  if(providerError){console.error(providerError);message("Requests loaded, but provider applications could not be loaded: "+providerError.message);return;}
  providers=providerData||[];renderProviders();updateStats();renderRequests();el("providerAdminSection").hidden=false;message("Administrator access confirmed. "+requests.length+" request(s) and "+providers.length+" provider application(s) loaded.");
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
    const add=value=>{const td=document.createElement("td");td.textContent=value||"—";tr.append(td);};
    add([p.full_name,p.phone].filter(Boolean).join(" · "));add(p.business_name);add((p.service_categories||[]).join(", "));add([p.city,p.state].filter(Boolean).join(", "));add(String(p.years_experience||0)+" years");
    const td=document.createElement("td");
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
}

async function changeStatus(id,status,control) {
  control.disabled=true;
  const {error}=await client.from("service_requests").update({status}).eq("id",id);
  control.disabled=false;
  if(error){console.error(error);message("Status update failed: "+error.message);return;}
  const item=requests.find(r=>r.id===id);if(item)item.status=status;
  updateStats();renderRequests();message("Request status updated to "+(statusNames[status]||status)+".");
}

async function start() {
  if(!client){message("Secure connection unavailable. Please try again later.");return;}
  const {data,error}=await client.auth.getSession();
  if(error||!data.session){message("Please sign in with your administrator account.");setTimeout(()=>location.replace("login.html"),1200);return;}
  const {data:admin,error:adminError}=await client.from("admin_users").select("user_id").eq("user_id",data.session.user.id).maybeSingle();
  if(adminError||!admin){message("Access denied. This account is not authorised to use the MUHDORA Admin Dashboard.");return;}
  el("adminPanel").hidden=false;
  await loadRequests();
}
el("refreshRequests").addEventListener("click",loadRequests);
el("statusFilter").addEventListener("change",renderRequests);
el("adminSignOut").addEventListener("click",async e=>{e.preventDefault();await client?.auth.signOut();location.replace("login.html");});
start();
