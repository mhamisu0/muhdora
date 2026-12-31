(() => {
const client=window.muhdoraSupabase,el=id=>document.getElementById(id);
let currentUser=null;
async function requireUser(){
  const {data,error}=await client.auth.getUser();
  if(error||!data?.user){location.replace("login.html");return false;}
  currentUser=data.user;
  return true;
}
async function loadPasskeys(){
  const list=el("passkeyList"),msg=el("passkeyMessage"),button=el("registerPasskey");
  list.replaceChildren();
  if(!client?.auth?.passkey?.list){
    msg.textContent="Passkey management is not available in this browser version. Password sign-in remains available.";
    button.disabled=true;return;
  }
  const {data,error}=await client.auth.passkey.list();
  if(error){
    msg.textContent=error.message?.includes("passkey_disabled")
      ? "Passkeys are not enabled in MUHDORA's authentication settings yet. You can continue using your password."
      : "Could not load your registered passkeys: "+error.message;
    return;
  }
  const passkeys=Array.isArray(data)?data:(data?.passkeys||[]);
  if(!passkeys.length){msg.textContent="No passkey is registered on this account yet.";return;}
  passkeys.forEach(key=>{
    const row=document.createElement("div");row.className="passkey-item";
    const info=document.createElement("div");info.className="passkey-item-info";
    const title=document.createElement("strong");title.textContent=key.friendly_name||"This device passkey";
    const detail=document.createElement("small");detail.textContent="Added "+(key.created_at?new Date(key.created_at).toLocaleDateString():"date unavailable")+(key.last_used_at?" · Last used "+new Date(key.last_used_at).toLocaleDateString():"");
    info.append(title,detail);
    const remove=document.createElement("button");remove.type="button";remove.className="button secondary passkey-remove";remove.textContent="Remove";
    remove.addEventListener("click",async()=>{
      if(!confirm("Remove this passkey? You can still sign in with your password."))return;
      remove.disabled=true;msg.textContent="Removing passkey…";
      const {error:removeError}=await client.auth.passkey.delete({passkeyId:key.id});
      if(removeError){remove.disabled=false;msg.textContent="Could not remove passkey: "+removeError.message;return;}
      msg.textContent="Passkey removed.";await loadPasskeys();
    });
    row.append(info,remove);list.append(row);
  });
  msg.textContent=passkeys.length+" passkey(s) registered on this account.";
}
el("registerPasskey").addEventListener("click",async()=>{
  const button=el("registerPasskey"),msg=el("passkeyMessage");
  if(!window.isSecureContext||!window.PublicKeyCredential){msg.textContent="This browser or connection does not support passkeys. Try an updated browser on HTTPS.";return;}
  if(!client?.auth?.registerPasskey){msg.textContent="Passkey support is unavailable in this browser version.";return;}
  button.disabled=true;msg.textContent="Follow your device prompt to register a passkey…";
  try{
    const {data,error}=await client.auth.registerPasskey();
    if(error){msg.textContent=error.message?.includes("passkey_disabled")
      ?"Passkeys are not enabled in MUHDORA's Supabase authentication settings yet. Please contact the administrator."
      :"Could not register this passkey: "+error.message;return;}
    msg.textContent="Your device passkey has been registered successfully.";
    await loadPasskeys();
  }catch(error){msg.textContent=error?.message||"Passkey registration was cancelled or could not be completed.";}
  finally{button.disabled=false;}
});
el("passwordForm").addEventListener("submit",async event=>{
  event.preventDefault();const password=el("newPassword").value,confirm=el("confirmPassword").value,msg=el("passwordMessage"),button=el("savePassword");
  if(password.length<8){msg.textContent="Use at least 8 characters.";return;}
  if(password!==confirm){msg.textContent="The passwords do not match.";return;}
  button.disabled=true;msg.textContent="Updating your password…";
  const {error}=await client.auth.updateUser({password});button.disabled=false;
  if(error){msg.textContent="Could not update password: "+error.message;return;}
  el("passwordForm").reset();msg.textContent="Password updated successfully.";
});
el("signOutAll").addEventListener("click",async()=>{
  const button=el("signOutAll"),msg=el("sessionMessage");
  if(!confirm("Sign out of all MUHDORA sessions, including this device?"))return;
  button.disabled=true;msg.textContent="Signing out…";
  const {error}=await client.auth.signOut({scope:"global"});button.disabled=false;
  if(error){msg.textContent="Could not sign out all sessions: "+error.message;return;}
  location.replace("login.html");
});
(async()=>{if(await requireUser())await loadPasskeys();})();
})();