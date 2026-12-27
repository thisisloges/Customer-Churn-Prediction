// Continue with Google, on customer login and sign-up
(async () => {
  const form = document.querySelector("form[data-portal=customer]");
  if (!form) return;
  const {key} = await fetch("/google-key").then(r => r.json()).catch(() => ({}));
  if (!key) return; // no Client ID on the server: the page stays as before

  const box = document.createElement("div");
  box.innerHTML = '<div style="display:flex;align-items:center;gap:10px;margin:12px 0 10px;color:#59669a">' +
    '<hr style="flex:1;border:0;border-top:1px solid #c9a45c">or<hr style="flex:1;border:0;border-top:1px solid #c9a45c"></div>' +
    '<div style="display:flex;justify-content:center;min-height:44px"></div><p class="error" role="alert"></p>';
  form.querySelector(".error").after(box);
  const spot = box.children[1], note = box.children[2];

  const post = async (url, body) => {
    const res = await fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Please check what you entered.");
    return data;
  };

  // First visit: the same card asks only for what Google cannot tell us
  const lastThing = name => {
    const card = document.createElement("form");
    card.className = "card";
    card.innerHTML = '<h1></h1><p>One last thing before we set up your account.</p>' +
      '<label>Mobile number<input name="phone" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" title="10-digit mobile number" placeholder="10 digits" required autocomplete="tel-national"></label>' +
      '<fieldset style="border:0;margin-top:12px"><legend style="font-weight:600">Gender</legend><div style="display:flex;gap:24px">' +
      ["Female", "Male"].map(g => '<label style="margin:6px 0"><input type="radio" name="gender" value="' + g + '" required style="display:inline;width:auto;margin-right:8px">' + g + '</label>').join("") +
      '</div></fieldset><button class="btn">Continue</button><p class="error" role="alert"></p>' +
      '<a class="btn light" href="customer-login.html">Cancel</a><p class="tag">Closer on every line.</p>';
    card.querySelector("h1").textContent = "Hi " + name.split(" ")[0] + "!";
    card.onsubmit = async e => {
      e.preventDefault();
      const button = card.querySelector("button");
      button.disabled = true;
      try {
        await post("/auth/google/signup", Object.fromEntries(new FormData(card)));
        location.href = "customer-details.html";
      } catch (err) {
        card.querySelector(".error").textContent = err.message;
        button.disabled = false;
      }
    };
    form.replaceWith(card);
    card.elements.phone.focus();
  };

  const signedIn = async ({credential}) => {
    note.textContent = "";
    try {
      const data = await post("/auth/google", {credential});
      if (data.next === "details") return lastThing(data.name);
      location.href = data.next === "dashboard" ? "customer.html" : "customer-details.html";
    } catch (err) {
      note.textContent = err.message;
    }
  };

  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  script.onerror = () => note.textContent = "Google sign-in could not load. Check your internet and refresh.";
  script.onload = () => {
    google.accounts.id.initialize({client_id: key, callback: signedIn});
    google.accounts.id.renderButton(spot, {theme: "outline", size: "large", shape: "pill",
      text: "continue_with", width: Math.min(box.clientWidth, 400)});
  };
  document.head.append(script);
})();
