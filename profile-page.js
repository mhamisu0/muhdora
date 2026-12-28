(() => {
const client=window.muhdoraSupabase,el=id=>document.getElementById(id);let user;
async function init(){
 const {data,error}=await client.auth.getUser();user=data?.user;
 if(error||!user){location.replace("login.html");return;}
 const meta=user.user_metadata||{};
 el("profileName").value=meta.full_name||meta.name||"";
 el("profileEmail").value=user.email||"";
 el("profilePhone").value=meta.phone||user.phone||"";
 const {data:profile}=await client.from("profiles").select("account_type").eq("id",user.id).maybeSingle();
 el("profileType").value=profile?.account_type||meta.account_type||"customer";
 const {data:provider}=await client.from("provider_profiles").select("status").eq("user_id",user.id).maybeSingle();
 if(provider?.status==="approved"){el("providerBankSettings").hidden=false;await loadProfileBank();}
}
el("profileForm").addEventListener("submit",async e=>{
 e.preventDefault();const b=el("saveProfile");b.disabled=true;el("profileMessage").textContent="Saving your details...";
 const {error}=await client.auth.updateUser({data:{...user.user_metadata,full_name:el("profileName").value.trim(),phone:el("profilePhone").value.trim()}});
 b.disabled=false;el("profileMessage").textContent=error?"Could not save changes: "+error.message:"Your profile details have been updated.";
});
async function loadProfileBank(){
 const select=el("profileBankSelect"),msg=el("profileBankMessage");
 const {data,error}=await client.functions.invoke("provider-payout-support",{body:{action:"list_banks"}});
 if(error||!Array.isArray(data?.banks)){select.innerHTML='<option value="">Banks unavailable — refresh and try again</option>';msg.textContent="Could not load supported banks: "+(data?.error||error?.message||"Unknown error");return;}
 select.innerHTML='<option value="">Choose your bank</option>';
 data.banks.sort((a,b)=>a.name.localeCompare(b.name)).forEach(bank=>{const o=document.createElement("option");o.value=bank.code;o.textContent=bank.name;o.dataset.name=bank.name;select.append(o);});
 const {data:saved,error:savedError}=await client.from("provider_bank_accounts").select("bank_code,bank_name,account_number,account_name,verified_at").eq("provider_id",user.id).maybeSingle();
 if(savedError){msg.textContent="Could not load saved bank details: "+savedError.message;return;}
 if(saved){select.value=saved.bank_code;el("profileBankNumber").value=saved.account_number;el("profileBankName").value=saved.account_name;msg.textContent="Verified bank details saved. Last updated "+new Date(saved.verified_at||Date.now()).toLocaleString()+".";}
 else msg.textContent="No bank account saved yet. Add and verify your account below.";
}
async function verifyProfileBank(){
 const bank=el("profileBankSelect").selectedOptions[0],account=el("profileBankNumber").value.trim(),button=el("profileVerifyBank");
 if(!bank?.value||!/^[0-9]{10}$/.test(account)){el("profileBankMessage").textContent="Choose a bank and enter the 10-digit account number.";return;}
 button.disabled=true;button.textContent="Verifying…";
 const {data,error}=await client.functions.invoke("provider-payout-support",{body:{action:"verify_account",accountNumber:account,bankCode:bank.value}});
 button.disabled=false;button.textContent="Verify bank account";
 if(error||!data?.accountName){el("profileBankName").value="";el("profileBankMessage").textContent="Verification failed: "+(data?.error||error?.message||"Check the details.");return;}
 el("profileBankName").value=data.accountName;el("profileBankMessage").textContent="Account name verified. Save your bank details.";
}
async function saveProfileBank(e){
 e.preventDefault();const bank=el("profileBankSelect").selectedOptions[0],account=el("profileBankNumber").value.trim(),name=el("profileBankName").value.trim(),button=el("profileSaveBank");
 if(!bank?.value||!/^[0-9]{10}$/.test(account)||!name){el("profileBankMessage").textContent="Verify your bank and account number before saving.";return;}
 button.disabled=true;el("profileBankMessage").textContent="Saving verified bank details…";
 const {error}=await client.from("provider_bank_accounts").upsert({provider_id:user.id,bank_code:bank.value,bank_name:bank.dataset.name||bank.textContent,account_number:account,account_name:name,verified_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"provider_id"});
 button.disabled=false;
 if(error){el("profileBankMessage").textContent="Could not save bank details: "+error.message;return;}
 el("profileBankMessage").textContent="Your verified bank details have been saved. MUHDORA admin can view them for provider payouts.";
}
el("profileVerifyBank").addEventListener("click",verifyProfileBank);
el("profileBankSelect").addEventListener("change",()=>{el("profileBankName").value="";});
el("profileBankNumber").addEventListener("input",()=>{el("profileBankName").value="";});
el("profileBankForm").addEventListener("submit",saveProfileBank);
init();
})();