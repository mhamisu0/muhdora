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

const grid = document.getElementById("serviceGrid");
const select = document.getElementById("category");

services.forEach(([icon, name, desc]) => {
  const card = document.createElement("article");
  card.className = "service-card";
  card.innerHTML = `<div class="service-icon">${icon}</div><h3>${name}</h3><p>${desc}</p>`;
  card.addEventListener("click", () => {
    select.value = name;
    document.getElementById("request").scrollIntoView({behavior:"smooth"});
  });
  grid.appendChild(card);

  const option = document.createElement("option");
  option.value = name;
  option.textContent = name;
  select.appendChild(option);
});

document.getElementById("year").textContent = new Date().getFullYear();

document.getElementById("requestForm").addEventListener("submit", e => {
  e.preventDefault();
  const loc = document.getElementById("location").value;
  const msg = loc.startsWith("Another")
    ? "Thank you. Your interest is noted in this preview. Live waitlist submission will be added later."
    : "Your request preview is ready. This demo does not send it to a provider or store personal details. Live requests will be enabled after the platform backend is connected.";
  document.getElementById("formMessage").textContent = msg;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
  }
