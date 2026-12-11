const client = window.muhdoraSupabase;

// Route an existing administrator session to the private dashboard.
if (client && !window.location.pathname.endsWith("/reset-password.html")) {
  client.auth.getSession().then(async ({ data, error }) => {
    if (error || !data.session) return;
    const { data: adminRecord, error: adminCheckError } = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.session.user.id)
      .maybeSingle();
    window.location.replace(!adminCheckError && adminRecord ? "admin.html" : "./");
  }).catch(error => console.error("Could not check existing session:", error));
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
  e.preventDefault(); const button=login.querySelector('button[type="submit"]');
  if(!client) return message("loginMessage","Connection unavailable. Please try again later.");
  button.disabled=true; message("loginMessage","Signing in...");
  try {
    const {data,error}=await client.auth.signInWithPassword({email:el("loginIdentity").value.trim(),password:el("loginPassword").value});
    if(error) return message("loginMessage","Sign in failed: "+error.message);
    message("loginMessage","Signed in successfully. Checking your account access...");
    const {data: adminRecord, error: adminCheckError} = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (!adminCheckError && adminRecord) {
      window.location.replace("admin.html");
    } else {
      window.location.replace("./");
    }
  } catch(err) { message("loginMessage","Unable to sign in. Please try again."); }
  finally { button.disabled=false; }
});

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
