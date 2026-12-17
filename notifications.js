
(() => {
  const client = window.muhdoraSupabase;
  if (!client) return;
  const el = id => document.getElementById(id);
  async function init() {
    const {data:{session},error} = await client.auth.getSession();
    if (error || !session) return;
    const host = document.querySelector("main");
    if (!host) return;
    const panel = document.createElement("section");
    panel.className = "provider-status-card";
    panel.id = "muhdoraNotifications";
    panel.innerHTML = '<span class="eyebrow">ACCOUNT UPDATES</span><h2>Notifications <span id="muhdoraUnreadCount"></span></h2><div id="muhdoraNotificationList" aria-live="polite">Loading notifications...</div>';
    host.prepend(panel);
    async function refresh() {
      const {data,error} = await client.from("notifications").select("id,title,message,created_at,read_at").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(30);
      const list=el("muhdoraNotificationList"); if(!list)return;
      list.replaceChildren();
      if(error){list.textContent="Notifications are temporarily unavailable.";return;}
      const unread=(data||[]).filter(n=>!n.read_at).length;
      el("muhdoraUnreadCount").textContent=unread ? "(" + unread + " unread)" : "";
      if(!data?.length){list.textContent="No notifications yet. Updates about your service activity will appear here.";return;}
      data.forEach(n=>{
        const card=document.createElement("article");card.className="provider-job-card";
        const title=document.createElement("strong");title.textContent=n.title;
        const body=document.createElement("p");body.textContent=n.message;
        const time=document.createElement("small");time.textContent=new Date(n.created_at).toLocaleString();
        card.append(title,body,time);
        if(!n.read_at){const button=document.createElement("button");button.type="button";button.className="button secondary";button.textContent="Mark as read";button.addEventListener("click",async()=>{button.disabled=true;await client.from("notifications").update({read_at:new Date().toISOString()}).eq("id",n.id).eq("user_id",session.user.id);refresh();});card.append(button);}
        list.append(card);
      });
    }
    await refresh();
    client.channel("notifications-"+session.user.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"user_id=eq."+session.user.id},refresh).subscribe();
    setInterval(()=>{if(!document.hidden)refresh();},30000);
    window.addEventListener("focus",()=>{if(!document.hidden)refresh();});
  }
  init();
})();
