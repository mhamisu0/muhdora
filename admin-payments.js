const client=window.muhdoraSupabase,el=id=>document.getElementById(id);
const message=t=>el("paymentAdminMessage").textContent=t;
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG",{maximumFractionDigits:2});
let jobs=[],history=[];
async function adminAccess(){
 const {data,error}=await client.auth.getSession();
 if(error||!data.session){message("Please sign in with your administrator account.");setTimeout(()=>location.replace("admin-login.html"),1000);return false;}
 const {data:admin,error:ae}=await client.from("admin_users").select("user_id").eq("user_id",data.session.user.id).maybeSingle();
 if(ae||!admin){message("Access denied. This account is not authorised.");return false;}return true;
}
function render(){
 const filter=el("paymentFilter").value,query=el("paymentSearch").value.trim().toLowerCase();
 const rows=el("paymentRows");rows.replaceChildren();
 const shown=jobs.filter(j=>(filter==="all"||((j.payment_status==="paid")?"paid":"unpaid")===filter)&&(!query||[j.id,j.contact_name,j.phone,j.category,j.location,j.details,j.payment_reference].some(v=>String(v||"").toLowerCase().includes(query))));
 if(!shown.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent="No jobs match this filter.";tr.append(td);rows.append(tr);}
 shown.forEach(j=>{
  const tr=document.createElement("tr");
  const add=(v,l)=>{const td=document.createElement("td");td.dataset.label=l;td.textContent=v||"—";tr.append(td);};
  add([j.contact_name,j.phone].filter(Boolean).join(" · "),"Job / Customer");
  add([j.category,j.location,j.area,j.neighborhood].filter(Boolean).join(" · "),"Service & location");
  add(money(j.agreed_job_value),"Agreed amount");
  add(j.payment_status==="paid"?"PAID":"UNPAID","Payment status");
  add(j.payment_reference||"—","Payment reference");
  const td=document.createElement("td");td.dataset.label="Action";
  if(j.payment_status==="paid"){const small=document.createElement("small");small.textContent="Confirmed "+(j.paid_at?new Date(j.paid_at).toLocaleString():"");td.append(small);}
  else if(Number(j.agreed_job_value)>0){const b=document.createElement("button");b.type="button";b.className="button primary";b.textContent="Record received payment";b.addEventListener("click",()=>confirmPayment(j,b));td.append(b);}
  else td.textContent="Set agreed job value first";
  tr.append(td);rows.append(tr);
 });
 const h=el("paymentHistoryRows");h.replaceChildren();
 const auditedIds=new Set(history.map(x=>x.service_request_id));
 const legacyPaid=jobs.filter(j=>j.payment_status==="paid"&&!auditedIds.has(j.id));
 const historyItems=[
  ...history.map(x=>({kind:"audit",date:x.received_at||x.created_at,record:x})),
  ...legacyPaid.map(j=>({kind:"legacy",date:j.paid_at||j.created_at,job:j}))
 ].sort((a,b)=>new Date(b.date||0)-new Date(a.date||0));
 if(!historyItems.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=5;td.textContent="No paid jobs or confirmed payment records yet.";tr.append(td);h.append(tr);}
 historyItems.forEach(item=>{
  const tr=document.createElement("tr");
  const add=(v,l)=>{const td=document.createElement("td");td.dataset.label=l;td.textContent=v||"—";tr.append(td);};
  if(item.kind==="audit"){
   const x=item.record,j=jobs.find(z=>z.id===x.service_request_id)||{};
   add(item.date?new Date(item.date).toLocaleString():"—","Recorded");
   add([j.contact_name,j.category,x.service_request_id].filter(Boolean).join(" · "),"Customer / job");
   add(money(x.amount),"Amount received");
   add(String(x.payment_method||"").replaceAll("_"," ").toUpperCase(),"Method");
   add(x.payment_reference,"Payment reference");
  }else{
   const j=item.job;
   add(item.date?new Date(item.date).toLocaleString():"Date unavailable","Previously marked paid");
   add([j.contact_name,j.category,j.id].filter(Boolean).join(" · "),"Customer / job");
   add(money(j.agreed_job_value),"Recorded job amount");
   add("Not recorded (legacy)","Method");
   add("Not recorded in legacy record","Payment reference");
  }
  h.append(tr);
 });
 const unpaid=jobs.filter(j=>j.payment_status!=="paid"),paid=jobs.filter(j=>j.payment_status==="paid");
 el("unpaidTotal").textContent=money(unpaid.reduce((s,j)=>s+Number(j.agreed_job_value||0),0));el("unpaidCount").textContent=unpaid.length+" jobs";
 el("paidTotal").textContent=money(paid.reduce((s,j)=>s+Number(j.agreed_job_value||0),0));el("paidCount").textContent=paid.length+" jobs";
 el("paymentRecordCount").textContent=history.length;
}
async function load(){
 message("Refreshing customer payment records…");
 const [jr,hr]=await Promise.all([
  client.from("service_requests").select("id,contact_name,phone,category,location,area,neighborhood,details,status,agreed_job_value,payment_status,paid_at,payment_reference,payment_method,created_at").order("created_at",{ascending:false}),
  client.from("service_payment_audit").select("id,service_request_id,amount,payment_method,payment_reference,received_at,recorded_by,created_at").order("created_at",{ascending:false})
 ]);
 if(jr.error){message("Could not load jobs: "+jr.error.message);return;}
 if(hr.error){message("Jobs loaded, but payment history could not be loaded: "+hr.error.message);return;}
 jobs=jr.data||[];history=hr.data||[];render();
 message("Administrator access confirmed. "+jobs.length+" job(s) and "+history.length+" confirmed payment record(s) loaded.");
}
async function confirmPayment(job,button){
 const reference=prompt("Enter the real bank or payment transaction reference. Do not use a sandbox reference unless real funds were received:");
 if(reference===null)return;
 if(reference.trim().length<4){message("A valid payment reference is required.");return;}
 const method=prompt("Enter payment method: bank_transfer, cash, monnify, or other","bank_transfer");
 if(method===null)return;
 const normalized=method.trim().toLowerCase();
 if(!["bank_transfer","cash","monnify","other"].includes(normalized)){message("Choose bank_transfer, cash, monnify, or other.");return;}
 if(!confirm("IMPORTANT: Have you personally verified that the full customer payment of "+money(job.agreed_job_value)+" has actually reached MUHDORA? This action marks the job PAID and makes its provider earnings eligible. It does not collect money."))return;
 button.disabled=true;
 const {data,error}=await client.rpc("admin_confirm_service_payment",{p_request_id:job.id,p_payment_reference:reference.trim(),p_payment_method:normalized});
 button.disabled=false;
 if(error||!data?.success){message("Payment was not recorded: "+(error?.message||data?.error||"Unknown error"));return;}
 message("Payment confirmed and audit record saved for "+money(data.amount)+".");
 await load();
}
el("refreshPayments").addEventListener("click",load);
el("paymentSearch").addEventListener("input",render);
el("paymentFilter").addEventListener("change",render);
(async()=>{if(!client){message("Secure connection unavailable.");return;}if(await adminAccess()){el("paymentAdminPanel").hidden=false;await load();}})();
