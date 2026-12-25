(() => {
const client=window.muhdoraSupabase;
const el=id=>document.getElementById(id);
const message=text=>{el("adminMessage").textContent=text;};
async function start(){
 if(!client){message("Secure connection unavailable.");return;}
 const {data,error}=await client.auth.getSession();
 if(error||!data.session){message("Please sign in with your administrator account.");setTimeout(()=>location.replace("admin-login.html"),1000);return;}
 const {data:admin,error:adminError}=await client.from("admin_users").select("user_id").eq("user_id",data.session.user.id).maybeSingle();
 if(adminError||!admin){message("Access denied. This account is not authorised to use the MUHDORA Admin Dashboard.");return;}
 el("adminOverview").hidden=false;
 const [customers,providers]=await Promise.all([
  client.from("profiles").select("id",{count:"exact",head:true}).eq("account_type","customer"),
  client.from("provider_profiles").select("user_id",{count:"exact",head:true}).eq("status","approved")
 ]);
 if(customers.error||providers.error){message("Could not load account totals. "+(customers.error?.message||providers.error?.message));return;}
 el("overviewCustomers").textContent=Number(customers.count||0).toLocaleString();
 el("overviewProviders").textContent=Number(providers.count||0).toLocaleString();
 message("Founder access confirmed. Account totals are up to date.");
}
start();
})();