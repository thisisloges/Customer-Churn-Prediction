(() => {
  const open = html => {
    const d = document.createElement("dialog");
    d.style.cssText = "border:0;border-top:6px solid #ffc43d;border-radius:8px 30px;padding:24px;width:min(380px,90vw);background:#fff8e8;color:#101a3d";
    d.innerHTML = html + '<form method="dialog" style="text-align:right"><button style="margin-top:14px;padding:7px 24px;font:600 15px Inter,sans-serif;background:#ffc43d;color:#101a3d;border:2px solid #101a3d;border-bottom-width:4px;border-radius:40px;cursor:pointer">Close</button></form>';
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
    return d;
  };
  const field = (name, label, type = "text") => `<label style="display:block;margin:8px 0">${label}<input name="${name}" type="${type}" required style="display:block;width:100%;padding:8px"></label>`;
  const send = async (form, url, extra = {}) => {
    const note = form.querySelector("p");
    const res = await fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({...Object.fromEntries(new FormData(form)), ...extra})}).catch(() => null);
    const data = await res?.json().catch(() => null);
    note.textContent = res?.ok ? data.message : typeof data?.detail === "string" ? data.detail : "Please check what you entered.";
  };

  // Forgot password: shows a message only; no mail is sent
  const business = document.querySelector("[data-forgot]");
  const loginForm = document.querySelector("input[type=password]")?.form;
  if (loginForm) {
    let link = business;
    if (!link) {
      link = document.createElement("button");
      link.type = "button";
      link.textContent = "Forgot password?";
      link.style.cssText = "display:block;margin:6px 0 0 auto;padding:0;border:0;background:none;cursor:pointer;"
        + "font:600 14px Inter,sans-serif;color:#1c2a6b;text-decoration:underline #c9a45c 2px;text-underline-offset:4px";
      loginForm.querySelector(".show").after(link);
    }
    link.onclick = () => open(business
      ? "<h3>Check your official mail</h3><p>A reset link has been sent to your company’s official mail ID. If you cannot find it, please contact your admin.</p>"
      : "<h3>Password reset</h3><p>Password reset isn’t available yet. If you signed up with Google, use Continue with Google.</p>");
    return;
  }

  const portal = location.pathname.includes("business") ? "business" : "customer";
  const button = document.createElement("button");
  button.type = "button";
  button.className = portal === "customer" ? "pill ghost" : "";
  button.textContent = "Edit profile";
  document.querySelector(portal === "customer" ? "#accBtn" : "#logout")?.before(button);
  button.onclick = async () => {
    let profile = null;
    if (portal === "customer") profile = await fetch("/account/profile").then(r => r.ok ? r.json() : null).catch(() => null);
    const d = open((profile ? `<h3>Your details</h3><form id="pf">${field("name", "Name")}${field("phone", "Mobile number", "tel")}<button>Save details</button><p role="status"></p></form>` : "") +
      (profile?.google ? "" : `<h3>Change password</h3><form id="pw1">${field("current", "Current password", "password")}${field("new", "New password (8 or more)", "password")}<button>Change password</button><p role="status"></p></form>`));
    if (profile) {
      const f = d.querySelector("#pf");
      f.elements.name.value = profile.name;
      f.elements.phone.value = profile.phone;
      f.onsubmit = e => { e.preventDefault(); send(f, "/account/profile"); };
    }
    const p = d.querySelector("#pw1");
    if (p) p.onsubmit = e => { e.preventDefault(); send(p, "/account/password", {portal}); };
  };
})();
