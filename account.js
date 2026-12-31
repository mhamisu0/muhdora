const client = window.muhdoraSupabase;

// Route existing sessions only after checking their database-backed role.
if (client && !window.location.pathname.endsWith("/reset-password.html") && !window.location.pathname.endsWith("/login.html") && !window.location.pathname.endsWith("/admin-login.html")) {
  client.auth.getSession().then(async ({data,error}) => {
    if (error || !data.session) return;
    const userId = data.session.user.id;
    const {data:adminRecord,error:adminError} = await client.from("admin_users").select("user_id").eq("user_id",userId).maybeSingle();
    if (!adminError && adminRecord) {
      window.location.replace("admin.html");
      return;
    }
    const {data:profile,error:profileError} = await client.from("profiles").select("account_type").eq("id",userId).maybeSingle();
    if (profileError || !profile) return;
    window.location.replace(profile.account_type === "provider" ? "provider.html" : "./");
  }).catch(error => console.error("Could not check existing session:",error));
}
const el = id => document.getElementById(id);
const message = (id, text) => { if (el(id)) el(id).textContent = text; };

const signup = el("signupForm");
if (signup) signup.addEventListener("submit", async e => {
  e.preventDefault();
  const button = signup.querySelector('button[type="submit"]');
  const name=el("signupName").value.trim(), email=el("signupEmail").value.trim(), phone=el("signupPhone").value.trim(), type=el("signupType").value, password=el("signupPassword").value;
  if (password !== el("confirmPassword").value) return message("signupMessage","Your passwords do not match.");
  if (password.length < 8) return message("signupMessage","Use at least 8 characters for your password.");
  if (!client) return message("signupMessage","Connection unavailable. Please try again later.");
  button.disabled=true; message("signupMessage","Creating your account...");
  try {
    const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:"https://mhamisu0.github.io/muhdora/",data:{full_name:name,phone,account_type:type}}});
    if(error) return message("signupMessage","Registration failed: "+error.message);
    signup.reset();
    message("signupMessage",data.session?"Your account is ready. You can now sign in.":"Account created. Please check your email for the verification link before signing in.");
  } catch(err) { message("signupMessage","Something went wrong. Please check your connection and try again."); }
  finally { button.disabled=false; }
});

const login=el("loginForm");
if(login) login.addEventListener("submit",async e=>{
  e.preventDefault();
  const button=login.querySelector('button[type="submit"]');
  if(!client) return message("loginMessage","Connection unavailable. Please refresh and try again.");
  button.disabled=true;
  let signedIn=false;
  const setStatus=text=>message("loginMessage",text);
  const timed=async(promise,stage)=>{
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(stage+" is taking too long. Check your internet connection and try again.")),15000);})
      ]);
    } finally { clearTimeout(timer); }
  };
  try {
    const requestedType=el("loginType").value;
    setStatus("Connecting securely...");
    const {data,error}=await timed(client.auth.signInWithPassword({
      email:el("loginIdentity").value.trim(),
      password:el("loginPassword").value
    }),"Sign-in");
    if(error) {
      setStatus("Sign in failed: "+error.message);
      return;
    }
    if(!data?.user?.id) throw new Error("Authentication succeeded but no account identity was returned.");
    signedIn=true;
    const userId=data.user.id;

    if(requestedType==="admin") {
      setStatus("Checking administrator access...");
      const {data:adminRecord,error:adminError}=await timed(client.from("admin_users").select("user_id").eq("user_id",userId).maybeSingle(),"Administrator verification");
      if(adminError) throw new Error("Administrator verification failed: "+adminError.message);
      if(!adminRecord) {
        await client.auth.signOut(); signedIn=false;
        setStatus("Access denied. This account is not authorised as a MUHDORA administrator.");
        return;
      }
      window.location.replace("admin.html");
      return;
    }

    setStatus("Checking your account type...");
    const {data:profile,error:profileError}=await timed(client.from("profiles").select("id,account_type").eq("id",userId).maybeSingle(),"Account profile check");
    if(profileError) throw new Error("Account profile check failed: "+profileError.message);
    if(!profile) throw new Error("Your account profile could not be found. Please contact MUHDORA support.");

    if(requestedType==="provider") {
      if(profile.account_type!=="provider") {
        await client.auth.signOut(); signedIn=false;
        setStatus("This is not a service provider account. Please select Customer or create a provider account.");
        return;
      }
      window.location.replace("provider.html");
      return;
    }

    if(profile.account_type!=="customer") {
      await client.auth.signOut(); signedIn=false;
      setStatus("This is not a customer account. Please select Service Provider.");
      return;
    }
    window.location.replace("./");
  } catch(err) {
    console.error("MUHDORA sign-in error:",err);
    if(signedIn) await client.auth.signOut();
    setStatus(err?.message || "We could not complete sign-in. Please try again.");
  } finally {
    button.disabled=false;
  }
});


const passkeyButton = el("passkeyLoginButton");
if (passkeyButton) {
  const lockKey = "muhdora_passkey_guard_v1";
  let lockTimer = null;
  const passkeyStatus = text => message("loginMessage", text);
  let conditionalPasskeyController = null;
  let conditionalPasskeyStarting = false;
  const getStored = key => { try { return localStorage.getItem(lockKey + "_" + key); } catch (_) { return null; } };
  const setStored = (key,value) => { try { localStorage.setItem(lockKey + "_" + key,String(value)); } catch (_) {} };
  const removeStored = key => { try { localStorage.removeItem(lockKey + "_" + key); } catch (_) {} };
  function refreshPasskeyLock() {
    const until = Number(getStored("until") || 0);
    const seconds = Math.ceil((until - Date.now()) / 1000);
    if (seconds > 0) {
      passkeyButton.disabled = true;
      passkeyStatus("Biometric sign-in is paused on this device for " + seconds + " seconds. You can still use your email and password.");
      if (!lockTimer) lockTimer = setInterval(refreshPasskeyLock, 1000);
      return;
    }
    if (lockTimer) { clearInterval(lockTimer); lockTimer = null; }
    removeStored("until");
    passkeyButton.disabled = false;
  }
  function countPasskeyFailure(error) {
    const code = String(error?.code || error?.name || "").toLowerCase();
    const detail = String(error?.message || "").toLowerCase();
    if (/cancel|abort|notallowed|timeout|network|disabled|not_supported|unsupported/.test(code + " " + detail)) return 0;
    const count = Number(getStored("count") || 0) + 1;
    if (count >= 4) {
      setStored("count", 0);
      setStored("until", Date.now() + 60000);
      refreshPasskeyLock();
    } else {
      setStored("count", count);
      if (count === 3) passkeyStatus("Security warning: one more failed passkey sign-in will pause biometric sign-in on this device for one minute. Use your password if needed.");
    }
    return count;
  }
  async function routePasskeyUser(user, requestedType) {
    if (!user?.id) throw new Error("Passkey sign-in did not return an account.");
    if (requestedType === "admin") {
      const {data:adminRecord,error} = await client.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
      if (error) throw new Error("Administrator verification failed: " + error.message);
      if (!adminRecord) { await client.auth.signOut(); throw new Error("Access denied. This account is not authorised as a MUHDORA administrator."); }
      window.location.replace("admin.html");
      return;
    }
    const {data:profile,error} = await client.from("profiles").select("id,account_type").eq("id",user.id).maybeSingle();
    if (error) throw new Error("Account profile check failed: " + error.message);
    if (!profile) throw new Error("Your MUHDORA profile could not be found. Please contact support.");
    if (requestedType === "provider" && profile.account_type !== "provider") {
      await client.auth.signOut();
      throw new Error("This is not a service provider account. Select Customer or use a provider account.");
    }
    if (requestedType === "customer" && profile.account_type !== "customer") {
      await client.auth.signOut();
      throw new Error("This is not a customer account. Select Service Provider.");
    }
    window.location.replace(profile.account_type === "provider" ? "provider.html" : "./");
  }
  refreshPasskeyLock();
  passkeyButton.addEventListener("click", async () => {
    refreshPasskeyLock();
    if (passkeyButton.disabled) return;
    if (!window.isSecureContext || !window.PublicKeyCredential) {
      passkeyStatus("This browser or connection does not support passkeys. Please use your email and password.");
      return;
    }
    if (!client?.auth?.signInWithPasskey) {
      passkeyStatus("Passkey support is unavailable in this browser. Please use your email and password.");
      return;
    }
    if (conditionalPasskeyController) {
      conditionalPasskeyController.abort();
      conditionalPasskeyController = null;
    }
    passkeyButton.disabled = true;
    passkeyStatus("Waiting for your device's secure sign-in…");
    try {
      const {data,error} = await client.auth.signInWithPasskey();
      if (error) {
        const failureCount = countPasskeyFailure(error);
        if (!Number(getStored("until") || 0) && failureCount !== 3) passkeyStatus("Passkey sign-in was not successful: " + (error.message || "Please try again, or use your password."));
        return;
      }
      removeStored("count");
      removeStored("until");
      await routePasskeyUser(data?.user || data?.session?.user, el("loginType")?.value || "customer");
    } catch (error) {
      const failureCount = countPasskeyFailure(error);
      if (!Number(getStored("until") || 0) && failureCount !== 3) passkeyStatus(error?.message || "Passkey sign-in could not be completed. Please use your password.");
    } finally {
      refreshPasskeyLock();
    }
  });
  // Start browser passkey autofill in the background where Conditional UI is supported.
  // The browser only presents a passkey suggestion when the user focuses the username/email field.
  (async () => {
    try {
      if (!window.PublicKeyCredential || !PublicKeyCredential.getClientCapabilities) return;
      const capabilities = await PublicKeyCredential.getClientCapabilities();
      if (!capabilities?.conditionalGet || conditionalPasskeyStarting) return;
      conditionalPasskeyStarting = true;
      conditionalPasskeyController = new AbortController();
      const {data,error} = await client.auth.signInWithPasskey({
        options: { mediation: "conditional", signal: conditionalPasskeyController.signal }
      });
      conditionalPasskeyController = null;
      if (error) {
        const code = String(error.code || error.name || "").toLowerCase();
        if (!/abort|cancel|notallowed/.test(code)) console.warn("Conditional passkey sign-in:", error);
        return;
      }
      if (data?.user || data?.session?.user) {
        removeStored("count");
        removeStored("until");
        await routePasskeyUser(data.user || data.session.user, el("loginType")?.value || "customer");
      }
    } catch (error) {
      const code = String(error?.name || error?.code || "").toLowerCase();
      if (!/abort|cancel|notallowed/.test(code)) console.warn("Conditional passkey UI unavailable:", error);
    } finally {
      conditionalPasskeyController = null;
      conditionalPasskeyStarting = false;
    }
  })();

}

const recovery=el("recoveryForm");
if(recovery) recovery.addEventListener("submit",async e=>{
  e.preventDefault(); const button=recovery.querySelector('button[type="submit"]');
  if(!client) return message("recoveryMessage","Connection unavailable. Please try again later.");
  button.disabled=true; message("recoveryMessage","Sending recovery link...");
  try {
    const {error}=await client.auth.resetPasswordForEmail(el("recoveryEmail").value.trim(),{redirectTo:"https://mhamisu0.github.io/muhdora/reset-password.html"});
    message("recoveryMessage",error?"Could not send the link: "+error.message:"If an account exists for this email, a recovery link has been sent.");
  } catch(err) { message("recoveryMessage","Unable to send the link. Please try again."); }
  finally { button.disabled=false; }
});


const resetForm = el("resetPasswordForm");
if (resetForm && client) {
  const resetMessage = el("resetPasswordMessage");
  client.auth.getSession().then(({ data, error }) => {
    if (error || !data.session) {
      resetMessage.textContent = "This recovery link is invalid or has expired. Please request a new password reset link.";
      resetForm.hidden = true;
    }
  }).catch(() => {
    resetMessage.textContent = "Could not verify this recovery link. Please request a new one.";
    resetForm.hidden = true;
  });

  resetForm.addEventListener("submit", async e => {
    e.preventDefault();
    const button = resetForm.querySelector('button[type="submit"]');
    const password = el("newPassword").value;
    if (password.length < 8) {
      resetMessage.textContent = "Use at least 8 characters for your new password.";
      return;
    }
    if (password !== el("confirmNewPassword").value) {
      resetMessage.textContent = "Your passwords do not match.";
      return;
    }
    button.disabled = true;
    resetMessage.textContent = "Updating your password...";
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        resetMessage.textContent = "Could not update password: " + error.message;
      } else {
        resetForm.reset();
        resetMessage.textContent = "Your password has been changed successfully. You can now sign in.";
        setTimeout(() => window.location.replace("login.html"), 1800);
      }
    } catch (err) {
      resetMessage.textContent = "Something went wrong. Please request a new recovery link.";
    } finally {
      button.disabled = false;
    }
  });
}
