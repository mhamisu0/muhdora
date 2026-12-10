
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

// Display service categories
const grid = get("serviceGrid");
const categorySelect = get("category");

if (grid && categorySelect) {
  grid.innerHTML = "";
  categorySelect.innerHTML = '<option value="">Choose a category</option>';

  services.forEach(([icon, name, description]) => {
    const card = document.createElement("article");
    card.className = "service-card";
    card.innerHTML =
      `<div class="service-icon">${icon}</div>
       <h3>${name}</h3>
       <p>${description}</p>`;

    card.addEventListener("click", () => {
      categorySelect.value = name;
      get("request")?.scrollIntoView({ behavior: "smooth" });
    });

    grid.appendChild(card);

    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    categorySelect.appendChild(option);
  });
}

if (get("year")) {
  get("year").textContent = new Date().getFullYear();
}

// ACCOUNT-GATED SERVICE REQUEST PREVIEW
const requestForm = get("requestForm");
const requestAccessMessage = get("requestAccessMessage");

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
    if (!client) {
      showMessage("formMessage", "Account verification is unavailable. Please sign in again.");
      requestForm.hidden = true;
      if (requestAccessMessage) requestAccessMessage.hidden = false;
      return;
    }
    const { data, error } = await client.auth.getSession();
    if (error || !data.session) {
      showMessage("formMessage", "Please sign in or create an account before requesting a service.");
      requestForm.hidden = true;
      if (requestAccessMessage) requestAccessMessage.hidden = false;
      return;
    }
    const location = get("location")?.value || "";
    const message = location.startsWith("Another")
      ? "Thank you. Your interest is noted in this preview. Live waitlist submission will be added later."
      : "Your request preview is ready. This demo does not send it to a provider or store personal details. Live requests will be enabled after the platform backend is connected.";
    showMessage("formMessage", message);
  });
}

// SERVICE WORKER
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.error("Service worker error:", error));
  });
   }
