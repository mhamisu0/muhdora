(() => {
const client=window.muhdoraSupabase, el=id=>document.getElementById(id);
const labels={pending:"Pending",accepted:"Accepted",in_progress:"In progress",awaiting_customer_confirmation:"Awaiting your confirmation",completed:"Completed",declined:"Declined",cancelled:"Cancelled"};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(){
 const {data:{session},error}=await client.auth.getSession();
 if(error||!session){location.replace("login.html");return;}
 el("requestMessage").textContent="Loading your requests...";
 const {data,error:err}=await client.from("service_requests").select("id,category,location,area,neighborhood,landmark,details,preferred_date,status,created_at,provider_id").eq("user_id",session.user.id).order("created_at",{ascending:false});
 if(err){el("requestMessage").textContent="Could not load your requests. Please refresh.";return;}
 const rows=data||[], count=s=>rows.filter(r=>r.status===s).length;
 el("requestSummary").innerHTML=[["Total requests",rows.length],["In progress",rows.filter(r=>["accepted","in_progress"].includes(r.status)).length],["Needs attention",count("awaiting_customer_confirmation")],["Completed",count("completed")]].map(([a,b])=>'<article class="customer-overview-card"><span>'+a+'</span><strong>'+b+'</strong></article>').join("");
 const list=el("requestList");list.replaceChildren();
 if(!rows.length){const p=document.createElement("p");p.className="provider-empty";p.textContent="You have not submitted a service request yet.";list.append(p);}
 rows.forEach(r=>{const card=document.createElement("article");card.className="provider-job-card";const h=document.createElement("div");h.className="provider-job-heading";const title=document.createElement("h3");title.textContent=r.category||"Service request";const badge=document.createElement("span");badge.className="status-pill status-"+r.status;badge.textContent=labels[r.status]||r.status;h.append(title,badge);const p=document.createElement("p");p.textContent=r.details||"";const meta=document.createElement("small");meta.className="provider-job-meta";meta.textContent=[r.location,r.area,r.neighborhood,r.landmark?"Near "+r.landmark:"",new Date(r.created_at).toLocaleString()].filter(Boolean).join(" · ");card.append(h,p,meta);list.append(card);});
 el("requestMessage").textContent=rows.length+" request(s) found.";
}
el("refreshRequests").addEventListener("click",load);load();setInterval(()=>{if(!document.hidden)load();},30000);
})();