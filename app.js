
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

// Registration
const signupForm = document.getElementById("signupForm");

signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const message = document.getElementById("signupMessage");
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const phone = document.getElementById("signupPhone").value.trim();
  const accountType = document.getElementById("signupType").value;
  const password = document.getElementById("signupPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  if (password !== confirmPassword) {
    message.textContent = "Your passwords do not match.";
    return;
  }

  if (!supabaseClient) {
    message.textContent = "Connection error. Please try again later.";
    return;
  }

  message.textContent = "Creating your account...";

  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name,
        phone: phone,
        account_type: accountType
      }
    }
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  if (data.session) {
    message.textContent = "Account created successfully. Welcome to MUHDORA!";
  } else {
    message.textContent = "Account created! Please check your email for the verification link before logging in.";
  }

  signupForm.reset();
});

// Login: email and password
const loginForm = document.getElementById("loginForm");

document.getElementById("loginIdentity").type = "email";
document.getElementById("loginIdentity").placeholder = "Enter your email address";

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const message = document.getElementById("loginMessage");
  const email = document.getElementById("loginIdentity").value.trim();
  const password = document.getElementById("loginPassword").value;

  if (!supabaseClient) {
    message.textContent = "Connection error. Please try again later.";
    return;
  }

  message.textContent = "Signing in...";

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  message.textContent = "Login successful! Welcome back to MUHDORA.";
});

// Password recovery by email
const recoveryButton = document.createElement("button");
recoveryButton.type = "button";
recoveryButton.className = "button secondary";
recoveryButton.textContent = "Forgot password?";
loginForm.appendChild(recoveryButton);

const recoveryMessage = document.createElement("p");
recoveryMessage.setAttribute("role", "status");
loginForm.appendChild(recoveryMessage);

recoveryButton.addEventListener("click", async () => {
  const email = document.getElementById("loginIdentity").value.trim();

  if (!email) {
    recoveryMessage.textContent = "Enter your email address first.";
    return;
  }

  recoveryMessage.textContent = "Sending recovery email...";

  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });

  recoveryMessage.textContent = error
    ? error.message
    : "If an account exists for this email, a password recovery link has been sent.";
});

// Existing service request preview
document.getElementById("requestForm").addEventListener("submit", e => {
  e.preventDefault();

  const loc = document.getElementById("location").value;
  const msg = loc.startsWith("Another")
    ? "Thank you. Your interest is noted in this preview. Live waitlist submission will be added later."
    : "Your request preview is ready. This demo does not send it to a provider or store personal details. Live requests will be enabled after the platform backend is connected.";

  document.getElementById("formMessage").textContent = msg;
});

// Service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
    }
