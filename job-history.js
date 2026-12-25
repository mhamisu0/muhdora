(() => {
const client=window.muhdoraSupabase;
const el=id=>document.getElementById(id);
const labels={pending:"Pending",accepted:"Accepted",in_progress:"In progress",awaiting_customer_confirmation:"Awaiting confirmation",completed:"Successful / completed",declined:"Declined",cancelled:"Cancelled"};
let allJobs=[];
let role="customer";
let dashboardUrl="./";
const money=value=>"₦"+Number(value||0).toLocaleString("en-NG",{maximumFractionDigits:2});
const dateText=value=>value?new Date(value).toLocaleString():"Date unavailable";

function setMessage(text){el("historyMessage").textContent=text;}
function render(){
 const query=(el("historySearch").value||"").trim().toLowerCase();
 const status=el("historyStatus").value;
 const rows=allJobs.filter(job=>(status==="all"||job.status===status)&&(!query||[job.id,job.category,job.location,job.area,job.neighborhood,job.landmark,job.details,job.contact_name,job.phone,job.status].some(v=>String(v||"").toLowerCase().includes(query))));
 const host=el("historyResults");host.replaceChildren();
 el("historyResultCount").textContent=rows.length+" result(s)";
 const titles={completed:"Successful jobs",pending:"Pending jobs",accepted:"Accepted jobs",in_progress:"Jobs in progress",awaiting_customer_confirmation:"Awaiting customer confirmation",declined:"Declined jobs",cancelled:"Cancelled jobs",all:"All job history"};
 el("historyResultsTitle").textContent=titles[status]||"Job history results";
 if(!rows.length){const empty=document.createElement("div");empty.className="provider-empty";empty.textContent=allJobs.length?"No jobs match your search and selected status.":"No job history is available for this account yet.";host.append(empty);return;}
 rows.forEach(job=>{
  const card=document.createElement("article");card.className="provider-job-card";
  const head=document.createElement("div");head.className="provider-job-heading";
  const title=document.createElement("h3");title.textContent=job.category||"Service request";
  const badge=document.createElement("span");badge.className="status-pill status-"+job.status;badge.textContent=labels[job.status]||job.status;
  head.append(title,badge);card.append(head);
  const reference=document.createElement("small");reference.className="provider-job-meta";reference.textContent="Reference: "+job.id;card.append(reference);
  const detail=document.createElement("p");detail.textContent=job.details||"No job description provided.";card.append(detail);
  const meta=document.createElement("p");meta.className="provider-job-meta";meta.textContent=[job.location,job.area,job.neighborhood,job.landmark?"Near "+job.landmark:"",dateText(job.created_at)].filter(Boolean).join(" · ");card.append(meta);
  if(role==="admin"||role==="provider"){
   const customer=document.createElement("p");customer.className="provider-job-meta";customer.textContent="Customer: "+(job.contact_name||"—")+(job.phone?" · "+job.phone:"");card.append(customer);
  }
  if(job.agreed_job_value!=null){const price=document.createElement("p");price.className="provider-job-meta";price.textContent="Agreed job value: "+money(job.agreed_job_value);if(role==="provider")price.textContent+=" · Your earnings: "+money(job.provider_earnings);if(role==="admin")price.textContent+=" · MUHDORA commission: "+money(job.platform_commission)+" · Provider earnings: "+money(job.provider_earnings);card.append(price);}
  host.append(card);
 });
}

async function load(){
 const requestedStatus=new URLSearchParams(location.search).get("status");
 if(requestedStatus&&Array.from(el("historyStatus").options).some(option=>option.value===requestedStatus))el("historyStatus").value=requestedStatus;
 if(!client){setMessage("Secure connection is unavailable. Please try again later.");return;}
 const {data:{session},error:sessionError}=await client.auth.getSession();
 if(sessionError||!session){location.replace("login.html");return;}
 const user=session.user;
 const {data:admin}=await client.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
 if(admin){role="admin";dashboardUrl="admin.html";}
 else{
  const {data:profile,error}=await client.from("profiles").select("account_type").eq("id",user.id).maybeSingle();
  if(error){setMessage("Could not verify your account role. Please refresh.");return;}
  if(profile?.account_type==="provider"){role="provider";dashboardUrl="provider.html";}
  else{role="customer";dashboardUrl="./";}
 }
 el("historyBack").href=dashboardUrl;
 const select=role==="admin"?"*":"*";
 let request=client.from("service_requests").select(select).order("created_at",{ascending:false});
 if(role==="provider")request=request.eq("provider_id",user.id);
 if(role==="customer")request=request.eq("user_id",user.id);
 const {data,error}=await request;
 if(error){setMessage("Could not load job history: "+error.message);return;}
 allJobs=data||[];
 const completed=allJobs.filter(j=>j.status==="completed").length;
 const active=allJobs.filter(j=>["accepted","in_progress"].includes(j.status)).length;
 const totalValue=allJobs.filter(j=>j.status==="completed").reduce((sum,j)=>sum+Number(role==="provider"?j.provider_earnings:j.agreed_job_value||0),0);
 el("historySummary").innerHTML="";
 [["Total jobs",allJobs.length],["Successful jobs",completed],["Active jobs",active], [role==="provider"?"Completed earnings":role==="admin"?"Completed job value":"Completed job value",money(totalValue)]].forEach(([label,value])=>{
  const card=document.createElement("article");card.className="customer-overview-card";
  const span=document.createElement("span");span.textContent=label;
  const strong=document.createElement("strong");strong.textContent=String(value);
  card.append(span,strong);el("historySummary").append(card);
 });
 setMessage("Showing "+allJobs.length+" job record(s) for your "+role+" account. Use the search and status controls to find a job.");
 render();
}
el("historySearch").addEventListener("input",render);
el("historyStatus").addEventListener("change",render);
el("historyRefresh").addEventListener("click",load);
load();
})();