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
  client.from("profiles").select("id",{count:"exact",head:true}).eq("account_type","customer"),
  client.from("provider_profiles").select("user_id",{count:"exact",head:true}).eq("status","approved"),
  client.from("wallet_transactions").select("amount").eq("transaction_type","service_payment").eq("status","successful").limit(10000),
  client.from("service_requests").select("platform_commission").eq("payment_status","paid").limit(10000),
  client.from("provider_earnings").select("provider_net").eq("status","earned").limit(10000),
  client.from("wallet_accounts").select("balance").eq("currency","NGN").limit(10000)
 ]);
 const failed=[customers,providers,payments,commissions,earnings,wallets].find(x=>x.error);
 if(failed){message("Could not load all dashboard totals. "+failed.error.message);return;}
 el("overviewCustomers").textContent=Number(customers.count||0).toLocaleString();
 el("overviewProviders").textContent=Number(providers.count||0).toLocaleString();
 el("overviewPayments").textContent=money(total(payments.data,"amount"));
 el("overviewCommission").textContent=money(total(commissions.data,"platform_commission"));
 el("overviewProviderEarnings").textContent=money(total(earnings.data,"provider_net"));
 el("overviewWalletBalances").textContent=money(total(wallets.data,"balance"));
 el("financialUpdatedAt").textContent="Financial totals refreshed: "+new Date().toLocaleString();
 message("Founder access confirmed. Account and financial totals are up to date.");
}
start();
})();