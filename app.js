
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

const get = id => document.getElementById(id);

function showMessage(id, text) {
  const element = get(id);
  if (element) element.textContent = text;
}

// Render a limited preview for guests and the full marketplace for signed-in members.
const grid = get("serviceGrid");
const categorySelect = get("category");
const requestSection = get("request");
const requestForm = get("requestForm");
const requestAccessMessage = get("requestAccessMessage");
const mainNav = get("mainNav");
const howSection = get("how");
const providersSection = get("providers");
const guestActions = get("guestActions");
const memberActions = get("memberActions");
const signInLink = get("signInLink");
const signUpLink = get("signUpLink");
const signOutLink = get("signOutLink");
const memberContent = get("memberContent");
const memberFooter = get("memberFooter");
const guestLanding = get("guestLanding");

function renderServices(isMember) {
  if (!grid) return;
  grid.innerHTML = "";
  if (categorySelect) categorySelect.innerHTML = '<option value="">Choose a category</option>';
  const visibleServices = isMember ? services : services.slice(0, 4);
  visibleServices.forEach(([icon, name, description]) => {
    const card = document.createElement("article");
    card.className = "service-card";
    card.innerHTML = `<div class="service-icon">${icon}</div><h3>${name}</h3><p>${description}</p>`;
    if (isMember) card.addEventListener("click", () => {
      if (categorySelect) categorySelect.value = name;
      get("request")?.scrollIntoView({ behavior: "smooth" });
    });
    grid.appendChild(card);
    if (categorySelect && isMember) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      categorySelect.appendChild(option);
    }
  });
}

function applyAccess(isMember) {
  if (guestLanding) guestLanding.hidden = isMember;
  if (memberContent) memberContent.hidden = !isMember;
  if (memberFooter) memberFooter.hidden = !isMember;
  renderServices(isMember);
  if (mainNav) mainNav.hidden = !isMember;
  if (howSection) howSection.hidden = !isMember;
  if (providersSection) providersSection.hidden = !isMember;
  if (requestSection) requestSection.hidden = !isMember;
  if (requestForm) requestForm.hidden = !isMember;
  if (requestAccessMessage) requestAccessMessage.hidden = isMember;
  if (guestActions) guestActions.hidden = isMember;
  if (memberActions) memberActions.hidden = !isMember;
  if (signInLink) signInLink.hidden = isMember;
  if (signUpLink) signUpLink.hidden = isMember;
  if (signOutLink) signOutLink.hidden = !isMember;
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
  applyAccess(!!session);
}

checkMemberAccess();
window.muhdoraSupabase?.auth.onAuthStateChange((_event, session) => applyAccess(!!session));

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
