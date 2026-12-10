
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

// CUSTOMER AND PROVIDER REGISTRATION
const signupForm = get("signupForm");

if (signupForm) {
  signupForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = signupForm.querySelector('button[type="submit"]');

    const name = get("signupName")?.value.trim();
    const email = get("signupEmail")?.value.trim();
    const phone = get("signupPhone")?.value.trim();
    const accountType = get("signupType")?.value;
    const password = get("signupPassword")?.value;
    const confirmPassword = get("confirmPassword")?.value;

    if (password !== confirmPassword) {
      showMessage("signupMessage", "Your passwords do not match.");
      return;
    }

    if (password.length < 8) {
      showMessage("signupMessage", "Your password must contain at least 8 characters.");
      return;
    }

    if (!supabaseClient) {
      showMessage("signupMessage", "Connection error: MUHDORA could not connect to Supabase. Please try again later.");
      return;
    }

    if (button) button.disabled = true;
    showMessage("signupMessage", "Creating your account. Please wait...");

    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: "https://mhamisu0.github.io/muhdora/",
          data: {
            full_name: name,
            phone: phone,
            account_type: accountType
          }
        }
      });

      if (error) {
        showMessage("signupMessage", "Registration failed: " + error.message);
        return;
      }

      if (data.user && data.user.identities?.length === 0) {
        showMessage(
          "signupMessage",
          "An account may already exist with this email. Please try logging in instead."
        );
        return;
      }

      if (data.session) {
        showMessage(
          "signupMessage",
          "Your account has been created successfully. Welcome to MUHDORA!"
        );
        signupForm.reset();
      } else {
        showMessage(
          "signupMessage",
          "Your account has been created. Please check your email for the verification link."
        );
      }

    } catch (error) {
      showMessage(
        "signupMessage",
        "Unexpected error: " + (error.message || "Please check your internet connection and try again.")
      );
    } finally {
      if (button) button.disabled = false;
    }
  });
}

// EMAIL LOGIN
const loginForm = get("loginForm");
const loginIdentity = get("loginIdentity");

if (loginIdentity) {
  loginIdentity.type = "email";
  loginIdentity.placeholder = "Enter your email address";
}

if (loginForm) {
  loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = loginForm.querySelector('button[type="submit"]');
    const email = loginIdentity?.value.trim();
    const password = get("loginPassword")?.value;

    if (!supabaseClient) {
      showMessage("loginMessage", "Connection error: MUHDORA could not connect to Supabase.");
      return;
    }

    if (button) button.disabled = true;
    showMessage("loginMessage", "Signing in. Please wait...");

    try {
      const { data, error } =
        await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

      if (error) {
        showMessage("loginMessage", "Login failed: " + error.message);
        return;
      }

      if (data.user) {
        showMessage(
          "loginMessage",
          "Login successful! Welcome back to MUHDORA."
        );
      }

    } catch (error) {
      showMessage(
        "loginMessage",
        "Unexpected error: " + (error.message || "Please check your internet connection.")
      );
    } finally {
      if (button) button.disabled = false;
    }
  });
}

// FORGOT PASSWORD - EMAIL RECOVERY
if (loginForm) {
  const recoveryButton = document.createElement("button");
  recoveryButton.type = "button";
  recoveryButton.className = "button secondary";
  recoveryButton.textContent = "Forgot password?";

  const recoveryMessage = document.createElement("p");
  recoveryMessage.setAttribute("role", "status");

  loginForm.appendChild(recoveryButton);
  loginForm.appendChild(recoveryMessage);

  recoveryButton.addEventListener("click", async () => {
    const email = loginIdentity?.value.trim();

    if (!email) {
      recoveryMessage.textContent = "Enter your email address first.";
      return;
    }

    if (!supabaseClient) {
      recoveryMessage.textContent = "Supabase connection is unavailable.";
      return;
    }

    recoveryButton.disabled = true;
    recoveryMessage.textContent = "Sending recovery email...";

    try {
      const { error } =
        await supabaseClient.auth.resetPasswordForEmail(email, {
          redirectTo: "https://mhamisu0.github.io/muhdora/"
        });

      recoveryMessage.textContent = error
        ? "Recovery failed: " + error.message
        : "If an account exists for this email, a recovery link has been sent.";

    } catch (error) {
      recoveryMessage.textContent =
        "Unexpected error: " + (error.message || "Please try again.");
    } finally {
      recoveryButton.disabled = false;
    }
  });
}

// SERVICE REQUEST PREVIEW
const requestForm = get("requestForm");

if (requestForm) {
  requestForm.addEventListener("submit", event => {
    event.preventDefault();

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
