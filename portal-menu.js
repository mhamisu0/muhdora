(() => {
  const drawer=document.getElementById("portalDrawer");
  const backdrop=document.getElementById("portalMenuBackdrop");
  const openButton=document.getElementById("portalMenuOpen");
  const closeButton=document.getElementById("portalMenuClose");
  if(!drawer||!backdrop||!openButton)return;
  const close=()=>{
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden","true");
    backdrop.hidden=true;
    openButton.setAttribute("aria-expanded","false");
    document.body.classList.remove("portal-menu-visible");
  };
  const open=()=>{
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden","false");
    backdrop.hidden=false;
    openButton.setAttribute("aria-expanded","true");
    document.body.classList.add("portal-menu-visible");
    closeButton?.focus();
  };
  openButton.addEventListener("click",open);
  closeButton?.addEventListener("click",close);
  backdrop.addEventListener("click",close);
  drawer.querySelectorAll("[data-menu-link]").forEach(link=>link.addEventListener("click",close));
  document.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
  const client=window.muhdoraSupabase;
  const name=document.getElementById("portalUserName");
  const email=document.getElementById("portalUserEmail");
  const avatar=document.getElementById("portalUserAvatar");
  client?.auth.getUser().then(({data})=>{
    const user=data?.user;
    if(!user)return;
    const display=user.user_metadata?.full_name||user.user_metadata?.name||user.email||"My account";
    if(name)name.textContent=display;
    if(email)email.textContent=user.email||"MUHDORA account";
    if(avatar)avatar.textContent=display.trim().charAt(0).toUpperCase()||"M";
  }).catch(()=>{});
})();