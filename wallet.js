(() => {
 const client=window.muhdoraSupabase;
 const el=id=>document.getElementById(id);
 const money=n=>"₦"+Number(n||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
 const panel=el("walletPanel");if(!panel)return;if(!client){location.replace("login.html?type=customer");return;}
 let busy=false;
 let redirecting=false;

 function redirectTo(path){
  if(redirecting)return;
  redirecting=true;
  location.replace(path);
 }

 async function loadWallet(){
  const {data:{session},error:sessionError}=await client.auth.getSession();
  if(sessionError){el("walletMessage").textContent="Could not verify your sign-in. Please refresh.";return;}
  if(!session){redirectTo("login.html?type=customer");return;}

  const [{data:profile,error:profileError},{data:admin,error:adminError}]=await Promise.all([
   client.from("profiles").select("account_type").eq("id",session.user.id).maybeSingle(),
   client.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle()
  ]);
  if(profileError||adminError){el("walletMessage").textContent="Could not verify this account's access. Please refresh.";return;}
  if(admin){redirectTo("switch-account.html?portal=customer&from=admin");return;}
  if(profile?.account_type==="provider"){redirectTo("switch-account.html?portal=customer&from=provider");return;}
  if(profile?.account_type!=="customer"){redirectTo("login.html?type=customer");return;}

  panel.hidden=false;
  el("walletMessage").textContent="Loading your wallet...";
  const {data:wallet,error}=await client.from("wallet_accounts").select("balance,currency").eq("user_id",session.user.id).maybeSingle();
  if(error){el("walletMessage").textContent="Could not load wallet balance. Please refresh.";return;}
  el("walletBalance").textContent=money(wallet?.balance);
  const {data:tx,error:txError}=await client.from("wallet_transactions").select("transaction_type,amount,status,description,created_at").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(10);
  const list=el("walletTransactions");list.replaceChildren();
  if(txError){el("walletMessage").textContent="Balance loaded; transaction history is temporarily unavailable.";return;}
  el("walletMessage").textContent="Your wallet is ready. Deposits are credited only after Monnify confirms payment.";
  if(!tx?.length){const p=document.createElement("p");p.textContent="No wallet transactions yet.";list.append(p);return;}
  tx.forEach(t=>{const row=document.createElement("div");row.className="wallet-transaction";const left=document.createElement("div");const title=document.createElement("strong");title.textContent=(t.description||t.transaction_type).replaceAll("_"," ");const meta=document.createElement("small");meta.textContent=new Date(t.created_at).toLocaleString()+" · "+t.status;left.append(title,meta);const amount=document.createElement("b");amount.textContent=(t.transaction_type==="deposit"||t.transaction_type==="refund"?"+":"−")+money(t.amount);row.append(left,amount);list.append(row);});
 }
 el("walletFundForm").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;
  const amount=Number(el("walletAmount").value);
  if(!Number.isFinite(amount)||amount<100||amount>5000000){el("walletMessage").textContent="Enter an amount between ₦100 and ₦5,000,000.";return;}
  busy=true;el("walletFundButton").disabled=true;el("walletMessage").textContent="Connecting securely to Monnify...";
  try{
   const {data,error}=await client.functions.invoke("monnify-wallet",{body:{action:"create_deposit",amount}});
   if(error){
    let detail=error.message||"Payment request failed.";
    try{const response=error.context;if(response&&typeof response.clone==="function"){const body=await response.clone().json();if(body?.error){detail=body.error;if(body.paymentStatus||body.currencyCode||body.amountPaid!==undefined){detail+=" Status: "+(body.paymentStatus||"unknown")+". Currency: "+(body.currencyCode||"unknown")+". Amount received: "+(body.amountPaid??"unknown")+". Expected: "+(body.expectedAmount??"unknown")+". Please share this message with support.";}}else if(body?.message)detail=body.message;}}
    catch(_readError){}
    throw new Error(detail);
   }
   if(!data?.checkoutUrl)throw new Error(data?.error||"Monnify did not return a checkout link.");
   location.href=data.checkoutUrl;
  }catch(err){el("walletMessage").textContent=err.message||"Payment could not be started.";}
  finally{busy=false;el("walletFundButton").disabled=false;}
 });
 el("refreshWallet")?.addEventListener("click",loadWallet);
 async function checkReturn(){
  const params=new URLSearchParams(location.search);const reference=params.get("paymentReference")||params.get("payment_reference");
  if(!reference)return;
  el("walletMessage").textContent="Verifying your Monnify payment...";
  const {data,error}=await client.functions.invoke("monnify-wallet",{body:{action:"verify_deposit",paymentReference:reference}});
  el("walletMessage").textContent=error?(data?.error||"Payment verification is pending. Refresh shortly."):data?.success?"Payment confirmed and wallet credited.":"Payment is not yet confirmed. Refresh shortly.";
  params.delete("paymentReference");params.delete("payment_reference");const clean=location.pathname+(params.toString()?"?"+params.toString():"");history.replaceState({}, "", clean);
  await loadWallet();
 }
 client.auth.onAuthStateChange((_event,session)=>{if(!session)redirectTo("login.html?type=customer");else setTimeout(loadWallet,0);});
 loadWallet();checkReturn();window.addEventListener("focus",()=>{if(!document.hidden)loadWallet();});
})();