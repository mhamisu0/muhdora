(() => {
  const ids=["adminSignOut","providerSignOut","signOutLink"];
  const link=ids.map(id=>document.getElementById(id)).find(Boolean);
  if(!link)return;
  let leaving=false;
  link.addEventListener("click",event=>{
    event.preventDefault();
    event.stopImmediatePropagation();
    if(leaving)return;
    leaving=true;
    link.setAttribute("aria-disabled","true");
    link.style.pointerEvents="none";
    const original=link.textContent;
    link.textContent="Logging out…";
    const client=window.muhdoraSupabase;
    const destination=document.body.classList.contains("admin-page")&&document.getElementById("adminSignOut")? "admin-login.html?logged_out=1":"login.html?logged_out=1";
    const go=()=>{window.location.replace(destination);};
    let timer=setTimeout(go,900);
    if(client?.auth){
      Promise.resolve(client.auth.signOut({scope:"local"})).catch(error=>console.warn("Sign-out cleanup:",error)).finally(()=>{
        clearTimeout(timer);
        go();
      });
    }else{
      clearTimeout(timer);
      go();
    }
  },true);
})();