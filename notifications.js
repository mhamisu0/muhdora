(() => {
const client=window.muhdoraSupabase;if(!client)return;
async function init(){
 const {data:{session},error}=await client.auth.getSession();if(error||!session)return;
 const topbar=document.querySelector(".topbar");
 let known=new Set(),pendingToast=null,channel=null;
 if(topbar){
  const nav=topbar.querySelector(".account-nav")||topbar;
  let button=document.getElementById("notificationBell");
  if(!button){
   button=document.createElement("a");button.id="notificationBell";button.className="notification-bell";button.href="notifications-page.html";button.setAttribute("aria-label","Notifications");button.innerHTML='<span class="notification-bell-icon" aria-hidden="true">♧</span><span class="notification-bell-count" hidden>0</span>';
   nav.append(button);
  }
 }
 const bell=document.getElementById("notificationBell"),countNode=bell?.querySelector(".notification-bell-count");
 const toast=()=>{
  if(!pendingToast)return;
  let host=document.getElementById("notificationToastHost");
  if(!host){host=document.createElement("div");host.id="notificationToastHost";host.className="notification-toast-host";host.setAttribute("aria-live","polite");document.body.append(host);}
  const item=pendingToast;pendingToast=null;
  const card=document.createElement("div");card.className="notification-toast";
  const icon=document.createElement("span");icon.className="notification-toast-icon";icon.textContent="♧";
  const body=document.createElement("div");body.className="notification-toast-copy";
  const title=document.createElement("strong");title.textContent=item.title||"MUHDORA notification";
  const message=document.createElement("p");message.textContent=item.message||"You have a new update.";
  const link=document.createElement("a");link.href="notifications-page.html";link.textContent="View";
  const close=document.createElement("button");close.type="button";close.className="notification-toast-close";close.setAttribute("aria-label","Dismiss notification");close.textContent="×";
  body.append(title,message,link);card.append(icon,body,close);host.replaceChildren(card);
  let timer=setTimeout(()=>card.classList.add("is-leaving"),3600);let removeTimer=setTimeout(()=>card.remove(),4100);
  const dismiss=()=>{clearTimeout(timer);clearTimeout(removeTimer);card.remove();};
  close.addEventListener("click",dismiss);
  let startX=0;card.addEventListener("touchstart",e=>{startX=e.changedTouches[0].clientX;},{passive:true});
  card.addEventListener("touchend",e=>{if(Math.abs(e.changedTouches[0].clientX-startX)>55)dismiss();},{passive:true});
  card.addEventListener("animationend",()=>{if(card.classList.contains("is-leaving"))card.remove();});
 };
 async function refresh(showNew=false){
  const {data,error}=await client.from("notifications").select("id,title,message,created_at,read_at").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(50);
  if(error)return;
  const items=data||[],unread=items.filter(n=>!n.read_at);
  if(countNode){countNode.textContent=unread.length>99?"99+":String(unread.length);countNode.hidden=!unread.length;}
  if(showNew){
   const fresh=items.filter(n=>!known.has(n.id));
   fresh.forEach(n=>known.add(n.id));
   if(fresh.length){pendingToast=fresh[0];if(!document.hidden)toast();}
  }else items.forEach(n=>known.add(n.id));
  const host=document.querySelector("main");
  if(!host)return;
  let banner=document.getElementById("muhdoraNotifications");
  if(!banner){banner=document.createElement("aside");banner.id="muhdoraNotifications";banner.className="notification-banner";banner.hidden=true;host.prepend(banner);}
  banner.hidden=!items.length;if(!items.length)return;
  banner.replaceChildren();
  const head=document.createElement("div");head.className="notification-banner-head";
  const title=document.createElement("strong");title.textContent="Recent updates";
  const count=document.createElement("span");count.textContent=unread.length?unread.length+" unread":"All caught up";
  head.append(title,count);banner.append(head);
  items.slice(0,2).forEach(n=>{const row=document.createElement("div");row.className="notification-banner-item";const h=document.createElement("b");h.textContent=n.title;const p=document.createElement("p");p.textContent=n.message;row.append(h,p);banner.append(row);});
  const more=document.createElement("a");more.href="notifications-page.html";more.textContent="View all notifications →";banner.append(more);
 }
 await refresh(false);
 channel=client.channel("notifications-"+session.user.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"user_id=eq."+session.user.id},()=>refresh(true)).subscribe();
 setInterval(()=>{if(!document.hidden)refresh(true);},15000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden){refresh(true).then(()=>{if(pendingToast)toast();});}});
}
init();
})();