(() => {
const client=window.muhdoraSupabase;
const el=id=>document.getElementById(id);
const message=text=>{el("adminMessage").textContent=text;};
const money=value=>"₦"+Number(value||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const total=(rows,field)=>(rows||[]).reduce((sum,row)=>sum+Number(row[field]||0),0);
async function start(){
 if(!client){message("Secure connection unavailable.");return;}
 const {data,error}=await client.auth.getSession();
 if(error||!data.session){message("Please sign in with your administrator account.");setTimeout(()=>location.replace("admin-login.html"),1000);return;}
 const {data:admin,error:adminError}=await client.from("admin_users").select("user_id").eq("user_id",data.session.user.id).maybeSingle();
 if(adminError||!admin){message("Access denied. This account is not authorised to use the MUHDORA Admin Dashboard.");return;}
 el("adminOverview").hidden=false;
 const [customers,providers,payments,commissions,earnings,wallets]=await Promise.all([
  client.rpc("admin_customer_account_count"),
  client.from("provider_profiles").select("user_id",{count:"exact",head:true}).eq("status","approved"),
  client.from("service_requests").select("agreed_job_value").eq("payment_status","paid").limit(10000),
  client.from("service_requests").select("platform_commission").eq("payment_status","paid").limit(10000),
  client.from("provider_earnings").select("request_id,provider_net").eq("status","earned").limit(10000),
  client.from("wallet_accounts").select("balance").eq("currency","NGN").limit(10000)
 ]);
 const failed=[customers,providers,payments,commissions,earnings,wallets].find(x=>x.error);
 if(failed){message("Could not load all dashboard totals. "+failed.error.message);return;}
 el("overviewCustomers").textContent=Number(customers.data||0).toLocaleString();
 el("overviewProviders").textContent=Number(providers.count||0).toLocaleString();
 el("overviewPayments").textContent=money(total(payments.data,"agreed_job_value"));
 el("overviewCommission").textContent=money(total(commissions.data,"platform_commission"));
 const earningRows=earnings.data||[];
 const earningRequestIds=[...new Set(earningRows.map(row=>row.request_id))];
 let paidRequestIds=new Set();
 if(earningRequestIds.length){
  const {data:paidJobs,error:paidError}=await client.from("service_requests").select("id").in("id",earningRequestIds).eq("payment_status","paid");
  if(paidError){message("Could not verify provider earnings payment status. "+paidError.message);return;}
  paidRequestIds=new Set((paidJobs||[]).map(row=>row.id));
 }
 const paidEarnings=earningRows.filter(row=>paidRequestIds.has(row.request_id));
 el("overviewProviderEarnings").textContent=money(total(paidEarnings,"provider_net"));
 el("overviewWalletBalances").textContent=money(total(wallets.data,"balance"));
 el("financialUpdatedAt").textContent="Financial totals refreshed: "+new Date().toLocaleString();
 message("Founder access confirmed. Account and financial totals are up to date.");
}
start();
})();