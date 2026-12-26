(() => {
  const client = window.muhdoraSupabase;
  if (!client) return;

  const VAPID_PUBLIC_KEY = "BL5ayNvWQMEkEkbXSI9rR1zbEzwySPBG4m8xjUM-k0-VqwqupmeFQIszKVHA1_tbMMs071XZE2pua6vxQxCCmKI";
  if (!document.body.classList.contains("settings-page")) return;
  const main = document.querySelector("main");
  if (!main) return;

  const panel = document.createElement("section");
  panel.className = "push-optin-panel";
  panel.hidden = true;
  panel.innerHTML = '<div class="push-optin-copy"><strong>Phone notifications</strong><p id="pushOptinStatus">Get important MUHDORA updates even when the app is closed.</p></div><button class="button secondary" id="pushOptinButton" type="button">Enable phone notifications</button>';
  const heading = main.querySelector(".settings-intro, .admin-heading, .section-heading");
  if (heading) heading.insertAdjacentElement("afterend", panel);
  else main.insertBefore(panel, main.firstChild);

  const statusNode = panel.querySelector("#pushOptinStatus");
  const button = panel.querySelector("#pushOptinButton");
  let sessionUser = null;
  let registration = null;
  let enabledForAccount = false;
  let busy = false;

  const setStatus = value => { statusNode.textContent = value; };
  const base64ToBytes = value => {
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, char => char.charCodeAt(0));
  };

  async function saveSubscription(subscription) {
    const json = subscription.toJSON();
    const keys = json.keys || {};
    if (!json.endpoint || !keys.p256dh || !keys.auth) throw new Error("The browser did not return a complete push subscription.");
    const { error } = await client.from("push_subscriptions").upsert({
      user_id: sessionUser.id,
      endpoint: json.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      expiration_time: json.expirationTime || null,
      device_label: (navigator.userAgent || "MUHDORA device").slice(0, 200),
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id,endpoint" });
    if (error) throw error;
  }

  async function refreshState() {
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const { data, error } = await client.from("push_subscriptions")
        .select("id")
        .eq("user_id", sessionUser.id)
        .eq("endpoint", subscription.endpoint)
        .maybeSingle();
      if (error) throw error;
      enabledForAccount = !!data;
    } else {
      enabledForAccount = false;
    }
    button.textContent = enabledForAccount ? "Turn off phone notifications" : "Enable phone notifications";
    if (enabledForAccount) {
      setStatus("Enabled for this account on this device. MUHDORA can send service updates even when the app is closed.");
    } else if (Notification.permission === "denied") {
      setStatus("Notifications are blocked by your browser. Allow them in your browser or phone settings to enable MUHDORA alerts.");
    } else {
      setStatus("Get important MUHDORA updates even when the app is closed.");
    }
  }

  async function init() {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session) return;
    sessionUser = data.session.user;
    panel.hidden = false;

    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      button.disabled = true;
      setStatus("This browser does not support phone push notifications. Try Chrome on Android or install MUHDORA as an app where supported.");
      return;
    }

    try {
      registration = await navigator.serviceWorker.register("./sw.js");
      registration = await navigator.serviceWorker.ready;
      await refreshState();
    } catch (error) {
      button.disabled = true;
      setStatus("Could not prepare phone notifications: " + (error.message || "Please refresh and try again."));
    }
  }

  button.addEventListener("click", async () => {
    if (busy || !sessionUser || !registration) return;
    busy = true;
    button.disabled = true;
    try {
      let subscription = await registration.pushManager.getSubscription();
      if (enabledForAccount) {
        if (!subscription) throw new Error("This device subscription is no longer available. Refresh and enable notifications again.");
        const { error } = await client.from("push_subscriptions")
          .delete()
          .eq("user_id", sessionUser.id)
          .eq("endpoint", subscription.endpoint);
        if (error) throw error;
        enabledForAccount = false;
        button.textContent = "Enable phone notifications";
        setStatus("Phone notifications are turned off for this account on this device.");
      } else {
        let permission = Notification.permission;
        if (permission === "default") permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setStatus(permission === "denied" ? "Permission was denied. Enable notifications in your browser or phone settings, then try again." : "Notification permission was not granted.");
          return;
        }
        if (!subscription) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: base64ToBytes(VAPID_PUBLIC_KEY)
          });
        }
        await saveSubscription(subscription);
        enabledForAccount = true;
        button.textContent = "Turn off phone notifications";
        setStatus("Phone notifications are enabled for this account on this device.");
      }
    } catch (error) {
      console.error("MUHDORA push setup error:", error);
      setStatus("Could not update phone notifications: " + (error.message || "Please try again."));
    } finally {
      busy = false;
      button.disabled = false;
    }
  });

  init();
})();