const client=window.muhdoraSupabase,el=id=>document.getElementById(id);
const message=t=>el("payoutAdminMessage").textContent=t;
let payoutRows=[],providerMap={};
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG",{maximumFractionDigits:2});
async function adminAccess(){
 const {data,error}=await client.auth.getSession();
 if(error||!data.session){message("Please sign in with your administrator account.");setTimeout(()=>location.replace("admin-login.html"),900);return false;}
 const {data:admin,error:ae}=await client.from("admin_users").select("user_id").eq("user_id",data.session.user.id).maybeSingle();
 if(ae||!admin){message("Access denied.");return false;}return true;
}
function actionButton(label,decision,row,reference){
 const b=document.createElement("button");b.type="button";b.className="button "+(decision==="rejected"?"secondary":"primary");b.textContent=label;
 b.addEventListener("click",()=>review(row,decision,b,reference));return b;
}

async function showSandboxResult(data,error){
 const panel=el("sandboxTestResult");panel.hidden=false;panel.replaceChildren();
 const p=document.createElement("p");
 p.textContent=error?"Sandbox test failed: "+(data?.error||error.message||"Unknown error"):"Sandbox status: "+String(data?.status||"received").replaceAll("_"," ").toUpperCase();
 panel.append(p);
 if(data?.reference){const ref=document.createElement("p");ref.textContent="Sandbox reference: "+data.reference;panel.append(ref);}
 if(data?.transactionReference){const tx=document.createElement("p");tx.textContent="Monnify transaction reference: "+data.transactionReference;panel.append(tx);}
 if(data?.beneficiaryName){const name=document.createElement("p");name.textContent="Verified beneficiary: "+data.beneficiaryName;panel.append(name);}
 const note=document.createElement("small");note.textContent=data?.notice||"Sandbox activity only. The live provider payout remains APPROVED.";panel.append(note);
}
async function runSandboxTest(payoutId){
 if(payoutId!=="3e1c1d6f-a512-4799-83cf-cc7a6f0b749d"){message("This sandbox test is restricted to the approved ₦50,000 test payout.");return;}
 if(!confirm("Run the ₦50,000 Monnify SANDBOX test for this approved payout? This uses test credentials only and cannot send real money. The actual payout will remain APPROVED."))return;
 const buttons=[...document.querySelectorAll("[data-sandbox-test]")];buttons.forEach(b=>b.disabled=true);
 message("Starting the Monnify sandbox test. No live payment will be made.");
 let {data,error}=await client.functions.invoke("admin-provider-payout-sandbox",{body:{action:"initiate_sandbox",payoutId}});
 buttons.forEach(b=>b.disabled=false);
 await showSandboxResult(data,error);
 if(error||!data?.success){message("Sandbox test did not complete. The live payout remains APPROVED.");return;}
 const reference=data.reference||data.attempt?.reference;
 const status=data.status||data.attempt?.status;
 if(data.alreadyAttempted&&status!=="pending_authorization"){message("A sandbox attempt already exists. No duplicate transfer was initiated.");return;}
 if(status==="pending_authorization"){
   const otp=prompt("Monnify sent a sandbox OTP to the registered MD All New Enterprises email. Enter that OTP here to authorize the SANDBOX test. Do not send it in chat:");
   if(otp===null||!otp.trim()){message("Sandbox test is awaiting OTP authorization. The live payout remains APPROVED.");return;}
   const auth=await client.functions.invoke("admin-provider-payout-sandbox",{body:{action:"authorize_sandbox",reference,authorizationCode:otp.trim()}});
   await showSandboxResult(auth.data,auth.error);
   if(auth.error||!auth.data?.success){message("Sandbox OTP authorization was not completed. The live payout remains APPROVED.");return;}
 }
 message("Sandbox test response received. The real payout record remains APPROVED and no live transfer was made.");
 await load();
}
async function checkSandboxTestStatus(){
 const {data,error}=await client.functions.invoke("admin-provider-payout-sandbox",{body:{action:"check_sandbox_status"}});
 await showSandboxResult(data,error);
 if(error||!data?.success){message("Could not refresh sandbox status. The live payout remains APPROVED.");return;}
 message("Sandbox status refreshed. The real payout record remains APPROVED.");
}

function render(){
 const body=el("payoutAdminRows");body.replaceChildren();
 ["requested","approved","processing","paid"].forEach(s=>el("payoutCount"+s[0].toUpperCase()+s.slice(1)).textContent=payoutRows.filter(p=>p.status===s).length);
 if(!payoutRows.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent="No payout requests yet.";tr.append(td);body.append(tr);return;}
 payoutRows.forEach(p=>{
  const tr=document.createElement("tr"),provider=providerMap[p.provider_id]||{};
  const add=(v,l)=>{const td=document.createElement("td");td.dataset.label=l;td.textContent=v||"—";tr.append(td);};
  add([provider.full_name,provider.business_name].filter(Boolean).join(" · "),"Provider");
  add(money(p.amount),"Amount");
  add([p.bank_name||p.bank_code,"Code: "+p.bank_code,"Account: "+p.account_number,p.account_name].filter(Boolean).join(" · "),"Bank details");
  add(new Date(p.created_at).toLocaleString(),"Requested");
  add(p.status.toUpperCase()+(p.admin_note?" · "+p.admin_note:"")+(p.status==="paid"&&p.processed_at?" · Verified "+new Date(p.processed_at).toLocaleString():""),"Status");
  const td=document.createElement("td");td.dataset.label="Founder action";
  if(p.status==="requested"){td.append(actionButton("Approve","approved",p),actionButton("Reject","rejected",p));}
  if(p.status==="approved"){td.append(actionButton("Mark processing","processing",p));if(p.id==="3e1c1d6f-a512-4799-83cf-cc7a6f0b749d"){const test=document.createElement("button");test.type="button";test.className="button secondary";test.textContent="Run ₦50,000 sandbox test";test.dataset.sandboxTest="true";test.addEventListener("click",()=>runSandboxTest(p.id));td.append(test);}}
  if(p.status==="approved"||p.status==="processing"){td.append(actionButton("Record verified transfer","paid",p,true));}
  if(p.status==="paid"&&p.monnify_reference){const ref=document.createElement("small");ref.textContent="Transfer ref: "+p.monnify_reference;td.append(ref);}
  if(!td.childElementCount)td.textContent="No action available";
  tr.append(td);body.append(tr);
 });
}
async function load(){
 const {data,error}=await client.from("provider_payout_requests").select("id,provider_id,amount,bank_name,bank_code,account_number,account_name,status,monnify_reference,admin_note,created_at,processed_at,processed_by").order("created_at",{ascending:false});
 if(error){message("Could not load payout requests: "+error.message);return;}
 payoutRows=data||[];
 const ids=[...new Set(payoutRows.map(p=>p.provider_id))];
 providerMap={};
 if(ids.length){const {data:profiles,error:pe}=await client.from("provider_profiles").select("user_id,full_name,business_name").in("user_id",ids);if(pe){message("Payouts loaded, but provider names could not be loaded: "+pe.message);return;} (profiles||[]).forEach(p=>providerMap[p.user_id]=p);}
 render();message("Administrator access confirmed. "+payoutRows.length+" payout request(s) loaded. No bank transfer has been initiated.");
}
async function review(row,decision,button,needsReference){
 let note=prompt(decision==="rejected"?"Reason for rejection (required):":"Optional note for this payout:",row.admin_note||"");
 if(note===null)return;
 let reference=null;
 if(decision==="rejected"&&!note.trim()){message("Please provide a rejection reason.");return;}
 if(needsReference){
  alert("WARNING: This does not send money. Continue only if you have already completed the real bank transfer and independently confirmed the provider received it. Never use a Monnify sandbox/test reference.");
  reference=prompt("Enter the REAL bank transfer reference from the successful live transfer. Sandbox/test references are not accepted:");
  if(!reference||reference.trim().length<4){message("A valid real transfer reference is required. Payout remains "+row.status.toUpperCase()+".");return;}
  const phrase=prompt("Type TRANSFER SENT to confirm that the real funds have already reached the provider:");
  if(phrase!=="TRANSFER SENT"){message("Confirmation did not match. Payout remains "+row.status.toUpperCase()+".");return;}
 }
 if(decision==="paid"&&!confirm("FINAL WARNING: Have you completed the live bank transfer and verified that the provider received the money? This action only records the transfer; it does NOT send money. Continue?"))return;
 button.disabled=true;
 const {data,error}=await client.functions.invoke("admin-provider-payout-review",{body:{payoutId:row.id,decision,adminNote:note.trim()||null,monnifyReference:reference?.trim()||null}});
 button.disabled=false;
 if(error||!data?.success){message("Payout update failed: "+(data?.error||error?.message||"Unknown error"));return;}
 message("Payout request updated to "+decision+".");await load();
}
async function checkSandboxReadiness(){
 const button=el("checkSandboxReadiness"),panel=el("sandboxReadiness"),list=el("sandboxReadinessResults");
 button.disabled=true;button.textContent="Checking…";panel.hidden=false;list.replaceChildren();
 const {data,error}=await client.functions.invoke("admin-provider-payout-sandbox-readiness",{body:{}});
 button.disabled=false;button.textContent="Check free sandbox setup";
 if(error||!data?.success){const p=document.createElement("p");p.textContent="Readiness check failed: "+(data?.error||error?.message||"Unknown error");list.append(p);return;}
 const heading=document.createElement("p");heading.textContent=data.ready?"Sandbox configuration is ready for the next test step.":"Some sandbox settings are still missing.";list.append(heading);
 (data.checks||[]).forEach(item=>{const row=document.createElement("p");row.textContent=(item.ready?"✓ ":"○ ")+item.name+(item.detail?" — "+item.detail:"");list.append(row);});
 const note=document.createElement("small");note.textContent=data.notice||"No transfer was initiated.";list.append(note);
}
el("refreshPayouts").addEventListener("click",load);
el("checkSandboxReadiness").addEventListener("click",checkSandboxReadiness);
el("sandboxTestStatus").addEventListener("click",checkSandboxTestStatus);
(async()=>{if(await adminAccess()){el("payoutAdminPanel").hidden=false;await load();}})();
