
const services = [
  ["🔧","Home maintenance","Plumbing, electrical work, pumps and repairs"],
  ["🧹","Cleaning & laundry","Home, office, deep cleaning and fumigation"],
  ["🍲","Cooking & catering","Private cooks, home meals and event catering"],
  ["🛡️","Security services","Licensed security providers and CCTV"],
  ["🏗️","Construction","Building, roofing, tiling and renovation"],
  ["☀️","Solar & energy","Solar systems, inverters and maintenance"],
  ["🚗","Automobile","Mechanics, diagnostics, tyres and car AC"],
  ["💻","Technology","Phone, computer, networking and IT support"],
  ["🏠","Domestic assistance","Housekeeping, caregiving and errands"],
  ["🌿","Gardening & outdoor","Landscaping, gardens and pool care"],
  ["🚚","Moving & transport","Relocation, haulage and deliveries"],
  ["📦","Heavy lifting & packing","Loading, unloading and furniture assembly"],
  ["💇","Beauty & personal care","Personal grooming and care services"],
  ["⚖️","Professional services","Legal, accounting and consultancy"],
  ["🎉","Events","Decoration, photography and event support"],
  ["🏢","Business & institutions","Facility management and service contracts"]
];

const supabaseClient = window.muhdoraSupabase;

const locationAreas = {
  "Katsina State": ["Bakori","Batagarawa","Batsari","Baure","Bindawa","Charanchi","Dandume","Danja","Dan Musa","Daura","Dutsi","Dutsin-Ma","Faskari","Funtua","Ingawa","Jibia","Kafur","Kaita","Kankara","Kankia","Katsina","Kurfi","Kusada","Mai'Adua","Malumfashi","Mani","Mashi","Matazu","Musawa","Rimi","Sabuwa","Safana","Sandamu","Zango"],
  "Kaduna State": ["Birnin Gwari","Chikun","Giwa","Igabi","Ikara","Jaba","Jema'a","Kachia","Kaduna North","Kaduna South","Kaduna South (urban)","Kagarko","Kajuru","Kaura","Kauru","Kubau","Kudan","Lere","Makarfi","Sabon Gari","Sanga","Soba","Zangon Kataf"],
  "Abuja (FCT)": ["Abaji","Bwari","Gwagwalada","Kuje","Kwali","Municipal Area Council (AMAC)"]
};
const get = id => document.getElementById(id);
const stateField = get("location"), areaField = get("area");
function updateAreaOptions() {
  if (!stateField || !areaField) return;
  const areas = locationAreas[stateField.value] || [];
  areaField.replaceChildren();
  const first = document.createElement("option"); first.value = ""; first.textContent = areas.length ? "Choose an LGA / Area Council" : "Choose your state first"; areaField.append(first);
  areas.forEach(name => { const option=document.createElement("option"); option.value=name; option.textContent=name; areaField.append(option); });
  areaField.disabled = !areas.length;
}
stateField?.addEventListener("change", updateAreaOptions);


function showMessage(id, text) {
  const element = get(id);
  if (element) element.textContent = text;
}

// Render a limited preview for guests and the full marketplace for signed-in members.
const grid = get("serviceGrid");
const categorySelect = get("category");
const requestSection = get("request");
const servicesSection = get("services");
const requestedService = new URLSearchParams(window.location.search).get("service");
const requestForm = get("requestForm");
const requestAccessMessage = get("requestAccessMessage");
const mainNav = get("mainNav");
const howSection = get("how");
const guestActions = get("guestActions");
const memberActions = get("memberActions");
const signInLink = get("signInLink");
const signUpLink = get("signUpLink");
const signOutLink = get("signOutLink");
const memberContent = get("memberContent");
const memberFooter = get("memberFooter");
const customerDashboard = get("customerDashboard");
const customerRequestList = get("customerRequestList");
const guestLanding = get("guestLanding");
const customerHomeHub = get("customerHomeHub");
const marketplaceHero = get("marketplaceHero");

function renderServices(isMember) {
  if (!grid) return;
  grid.replaceChildren();
  if (categorySelect) categorySelect.innerHTML = '<option value="">Choose a category</option>';
  const visibleServices = isMember ? services : services.slice(0, 4);
  visibleServices.forEach(([icon, name, description]) => {
    const card = document.createElement("article");
    card.className = "service-card";
    card.innerHTML = `<div class="service-icon" aria-hidden="true">${icon}</div><h3>${name}</h3><p>${description}</p>${isMember ? '<span class="service-card-action">Request this service <b aria-hidden="true">→</b></span>' : ''}`;
    if (isMember) {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Request ${name}`);
      const chooseService = () => {
        if (categorySelect) categorySelect.value = name;
        get("request")?.scrollIntoView({ behavior: "smooth", block: "start" });
        categorySelect?.focus({ preventScroll: true });
      };
      card.addEventListener("click", chooseService);
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); chooseService(); }
      });
    }
    grid.appendChild(card);
    if (categorySelect && isMember) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      categorySelect.appendChild(option);
    }
  });
  const search = get("serviceSearch");
  if (search) {
    search.disabled = !isMember;
    search.value = "";
    filterServiceCards("");
  }
}

function filterServiceCards(query) {
  if (!grid) return;
  const normalized = String(query || "").trim().toLocaleLowerCase();
  let visible = 0;
  grid.querySelectorAll(".service-card").forEach(card => {
    const matches = !normalized || card.textContent.toLocaleLowerCase().includes(normalized);
    card.hidden = !matches;
    if (matches) visible++;
  });
  const hint = get("serviceSearchHint");
  if (hint) hint.textContent = normalized
    ? (visible ? `Showing ${visible} matching service ${visible === 1 ? "category" : "categories"}.` : "No matching service found. Try another word or browse the categories.")
    : "Browse all available service categories.";
  const clear = get("clearServiceSearch");
  if (clear) clear.hidden = !normalized;
}

get("serviceSearch")?.addEventListener("input", event => filterServiceCards(event.target.value));
get("clearServiceSearch")?.addEventListener("click", () => {
  const search = get("serviceSearch");
  if (!search) return;
  search.value = "";
  filterServiceCards("");
  search.focus();
});

function applyAccess(isMember) {
  if (guestLanding) guestLanding.hidden = isMember;
  if (memberContent) memberContent.hidden = !isMember;
  if (memberFooter) memberFooter.hidden = !isMember;
  if (customerDashboard) customerDashboard.hidden = !isMember;
  if (customerHomeHub) customerHomeHub.hidden = !isMember;
  if (marketplaceHero) marketplaceHero.hidden = isMember;
  if (isMember) loadCustomerRequests();
  renderServices(isMember);
  if (openBooking && categorySelect) { categorySelect.value = requestedService; setTimeout(() => requestSection?.scrollIntoView({behavior:"smooth",block:"start"}), 180); }
  if (mainNav) mainNav.hidden = !isMember;
  if (howSection) howSection.hidden = isMember;
  if (servicesSection) servicesSection.hidden = isMember;
  const openBooking = isMember && !!requestedService && services.some(item => item[1] === requestedService);
  if (requestSection) requestSection.hidden = !openBooking;
  if (requestForm) requestForm.hidden = !isMember;
  if (requestAccessMessage) requestAccessMessage.hidden = isMember;
  if (guestActions) guestActions.hidden = isMember;
  if (memberActions) memberActions.hidden = !isMember;
  if (signInLink) signInLink.hidden = isMember;
  if (signUpLink) signUpLink.hidden = isMember;
  if (signOutLink) signOutLink.hidden = !isMember;
  const menuButton = get("portalMenuOpen");
  if (menuButton) menuButton.hidden = !isMember;
}

async function checkMemberAccess() {
  let session = null;
  try {
    if (window.muhdoraSupabase) {
      const { data, error } = await window.muhdoraSupabase.auth.getSession();
      if (!error) session = data.session;
    }
  } catch (error) {
    console.error("Session check failed:", error);
  }
  if (session && window.muhdoraSupabase) {
    const {data:profile}=await window.muhdoraSupabase.from("profiles").select("account_type").eq("id",session.user.id).maybeSingle();
    const {data:admin}=await window.muhdoraSupabase.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
    if (admin) { window.location.replace("switch-account.html?portal=customer&from=admin"); return; }
    if (profile?.account_type==="provider") { window.location.replace("switch-account.html?portal=customer&from=provider"); return; }
    if (profile?.account_type!=="customer") { await window.muhdoraSupabase.auth.signOut(); window.location.replace("login.html"); return; }
  }
  applyAccess(!!session);
}

checkMemberAccess();
window.muhdoraSupabase?.auth.onAuthStateChange((_event, session) => applyAccess(!!session));

let customerRequestLoadId = 0;
async function loadCustomerRequests() {
  const loadId = ++customerRequestLoadId;
  const client = window.muhdoraSupabase;
  if (!client || !customerRequestList) return;
  showMessage("customerDashboardMessage", "Loading your service requests...");
  customerRequestList.replaceChildren();
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const user = sessionData?.session?.user;
  if (sessionError || !user) { showMessage("customerDashboardMessage", "Please sign in to view your requests."); return; }
  const { data, error } = await client.from("service_requests").select("id,category,location,area,neighborhood,landmark,details,preferred_date,status,provider_id,provider_arrived_at,provider_arrival_location,provider_arrival_note,created_at").eq("user_id", user.id).order("created_at", { ascending: false });
  if (loadId !== customerRequestLoadId) return;
  if (error) { console.error("Customer request loading failed:", error); showMessage("customerDashboardMessage", "We could not load your requests. Please refresh and try again."); return; }
  const requests = data || [];
  const count = id => { const node = get(id); if (node) node.textContent = String(requests.filter(test => test).length); };
  count("customerTotalCount");
  count("customerActiveCount");
  count("customerAttentionCount");
  count("customerCompletedCount");
  const activeCount = requests.filter(r => ["accepted","in_progress"].includes(r.status)).length;
  const attentionCount = requests.filter(r => r.status === "awaiting_customer_confirmation").length;
  const completedCount = requests.filter(r => r.status === "completed").length;
  if (get("customerTotalCount")) get("customerTotalCount").textContent = String(requests.length);
  if (get("customerActiveCount")) get("customerActiveCount").textContent = String(activeCount);
  if (get("customerAttentionCount")) get("customerAttentionCount").textContent = String(attentionCount);
  if (get("customerCompletedCount")) get("customerCompletedCount").textContent = String(completedCount);
  showMessage("customerDashboardMessage", requests.length ? requests.length + " request(s) found in your account." : "You have not submitted any service requests yet. Start by choosing a service below.");
  if (!requests.length) { const empty=document.createElement("div"); empty.className="customer-empty-state"; empty.innerHTML="<strong>No service requests yet</strong><p>Your requests will appear here after you submit one.</p><a class='button primary' href='#services'>Explore services</a>"; customerRequestList.append(empty); return; }
  const labels = { pending: "Awaiting provider assignment", accepted: "Accepted by provider", in_progress: "Work in progress", awaiting_customer_confirmation: "The provider says the work is finished. Please review it and confirm.", completed: "You confirmed that the work is complete.", cancelled: "Cancelled", declined: "Provider declined" };
  requests.forEach(request => {
    const card = document.createElement("article"); card.className = "customer-request-card";
    const head = document.createElement("div"); head.className = "customer-request-head";
    const title = document.createElement("h3"); title.textContent = request.category;
    const status = document.createElement("span"); status.className = "status-pill status-" + request.status; status.textContent = (request.status || "pending").replaceAll("_", " ");
    head.append(title, status); card.append(head);
    const details = document.createElement("p"); details.textContent = request.details; card.append(details);
    const meta = document.createElement("p"); meta.className = "customer-request-meta"; meta.textContent = "Location: " + [request.location,request.area,request.neighborhood,request.landmark ? "Near "+request.landmark : ""].filter(Boolean).join(" · ") + " · Preferred date: " + (request.preferred_date || "Not specified"); card.append(meta);
    const ref = document.createElement("p"); ref.className = "customer-request-ref"; ref.textContent = "Reference: " + request.id; card.append(ref);
    const progress = document.createElement("p"); progress.className = "customer-request-progress"; progress.textContent = labels[request.status] || "Status update"; card.append(progress);
    const timeline = document.createElement("ol"); timeline.className = "request-progress-timeline"; timeline.setAttribute("aria-label", "Service request progress");
    const stages = ["Request submitted", "Provider accepted", "Work started", "Review the completed work", "Completed"];
    const stageIndex = ({ pending: 0, accepted: 1, in_progress: 2, awaiting_customer_confirmation: 3, completed: 4 })[request.status];
    if (stageIndex !== undefined) {
      stages.forEach((stage, index) => {
        const item = document.createElement("li");
        item.className = "request-progress-step " + (index < stageIndex ? "is-complete" : index === stageIndex ? "is-current" : "is-upcoming");
        const marker = document.createElement("span"); marker.className = "request-progress-marker"; marker.setAttribute("aria-hidden", "true");
        const copy = document.createElement("span"); copy.className = "request-progress-copy";
        const name = document.createElement("strong"); name.textContent = stage;
        const state = document.createElement("small"); state.textContent = index < stageIndex ? "Done" : index === stageIndex ? "Current stage" : "Not reached yet";
        copy.append(name, state); item.append(marker, copy); timeline.append(item);
      });
      card.append(timeline);
    } else {
      const terminal = document.createElement("p"); terminal.className = "request-terminal-state";
      terminal.textContent = request.status === "declined" ? "This request was declined by the provider. You can submit a new request if you still need this service." : "This request has been cancelled.";
      card.append(terminal);
    }
    const provider = document.createElement("p"); provider.className = "customer-request-meta"; provider.textContent = request.provider_id ? "A service provider has been assigned to your request." : "A service provider has not yet been assigned."; card.append(provider);
    if (["accepted","in_progress"].includes(request.status) && request.provider_id) { const locationLink = document.createElement("a"); locationLink.className = "button primary"; locationLink.href = "requests.html"; locationLink.textContent = "Share live location"; locationLink.setAttribute("aria-label", "Open this request to share your live location"); card.append(locationLink); }
    if(request.provider_arrived_at){const arrival=document.createElement("p");arrival.className="customer-request-progress";arrival.textContent="Provider arrival: "+(request.provider_arrival_location||"Location shared")+(request.provider_arrival_note?" · "+request.provider_arrival_note:"")+" · "+new Date(request.provider_arrived_at).toLocaleString();card.append(arrival);}
    if (request.status === "awaiting_customer_confirmation") {
      const actions = document.createElement("div"); actions.className = "customer-request-actions";
      const confirm = document.createElement("button"); confirm.type = "button"; confirm.className = "button primary"; confirm.textContent = "Confirm work completed";
      confirm.addEventListener("click", () => confirmCustomerCompletion(request.id, confirm));
      actions.append(confirm); card.append(actions);
    }
    customerRequestList.append(card);
  });
}

async function confirmCustomerCompletion(requestId, button) {
  const client = window.muhdoraSupabase;
  if (!client) return;
  if (!window.confirm("Have you checked the work and are satisfied that it is complete?")) return;
  button.disabled = true;
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const user = sessionData?.session?.user;
  if (sessionError || !user) { button.disabled = false; showMessage("customerDashboardMessage", "Please sign in again."); return; }
  const { error } = await client.from("service_requests").update({ status: "completed" }).eq("id", requestId).eq("user_id", user.id).eq("status", "awaiting_customer_confirmation");
  if (error) { console.error("Completion confirmation failed:", error); button.disabled = false; showMessage("customerDashboardMessage", "We could not confirm completion. Please refresh and try again."); return; }
  showMessage("customerDashboardMessage", "Thank you. Your request is now marked completed.");
  await loadCustomerRequests();
}

get("refreshCustomerRequests")?.addEventListener("click", loadCustomerRequests);
window.addEventListener("focus", () => { if (!document.hidden) loadCustomerRequests(); });
setInterval(() => { if (!document.hidden) loadCustomerRequests(); }, 20000);

if (signOutLink) signOutLink.addEventListener("click", async event => {
  event.preventDefault();
  await window.muhdoraSupabase?.auth.signOut();
  applyAccess(false);
  window.scrollTo({ top: 0, behavior: "smooth" });
});

if (get("year")) {
  get("year").textContent = new Date().getFullYear();
}

// ACCOUNT-GATED SERVICE REQUEST SUBMISSION
async function updateRequestAccess() {
  if (!requestForm) return;
  const client = window.muhdoraSupabase;
  let session = null;
  try {
    if (client) {
      const { data, error } = await client.auth.getSession();
      if (!error) session = data.session;
    }
  } catch (error) {
    console.error("Could not verify account session:", error);
  }
  requestForm.hidden = !session;
  if (requestAccessMessage) requestAccessMessage.hidden = !!session;
}

if (requestForm) {
  updateRequestAccess();
  window.muhdoraSupabase?.auth.onAuthStateChange((_event, session) => {
    requestForm.hidden = !session;
    if (requestAccessMessage) requestAccessMessage.hidden = !!session;
  });

  requestForm.addEventListener("submit", async event => {
    event.preventDefault();
    const client = window.muhdoraSupabase;
    const submitButton = requestForm.querySelector('button[type="submit"]');
    const messageElement = get("formMessage");
    const showFormMessage = text => showMessage("formMessage", text);

    if (!client) {
      showFormMessage("The secure connection is unavailable. Please refresh and sign in again.");
      return;
    }

    if (!requestForm.reportValidity()) return;

    if (submitButton) submitButton.disabled = true;
    showFormMessage("Checking your account and submitting your request...");

    try {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      const session = sessionData?.session;
      if (sessionError || !session?.user?.id) {
        showFormMessage("Your session has expired. Please sign in again before submitting.");
        requestForm.hidden = true;
        if (requestAccessMessage) requestAccessMessage.hidden = false;
        return;
      }

      const request = {
        user_id: session.user.id,
        category: get("category").value,
        location: get("location").value,
        area: get("area").value,
        neighborhood: get("neighborhood").value.trim(),
        landmark: get("landmark").value.trim(),
        details: get("details").value.trim(),
        preferred_date: get("date").value || null,
        contact_name: get("name").value.trim(),
        phone: get("phone").value.trim(),
        status: "pending"
      };

      if (request.details.length < 10) {
        showFormMessage("Please describe the work in at least 10 characters.");
        return;
      }

      const { data, error } = await client
        .from("service_requests")
        .insert(request)
        .select("id")
        .single();

      if (error) {
        console.error("Service request submission failed:", error);
        showFormMessage(
          error.code === "42P01"
            ? "The request database is not set up yet. Please contact MUHDORA support."
            : error.code === "42501"
              ? "Your account does not have permission to submit this request. Please contact support."
              : "We could not submit your request. Please check your details and try again."
        );
        return;
      }

      requestForm.reset();
      showFormMessage("Your request has been submitted successfully. Reference: " + data.id + ". MUHDORA will contact you about the next steps.");
      await loadCustomerRequests();
      customerDashboard?.scrollIntoView({behavior:"smooth",block:"start"});
    } catch (error) {
      console.error("Unexpected service request error:", error);
      showFormMessage("Something went wrong while submitting. Please check your internet connection and try again.");
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

// SERVICE WORKER
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.error("Service worker error:", error));
  });
   }
