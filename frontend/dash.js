const $ = id => document.getElementById(id);
const rs = v => "₹" + Math.round(v * 10).toLocaleString("en-IN");
const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text || "" });
const tile = (parent, title, text, cls = "", tag = "div") => {
  const t = make(tag, "tile " + cls);
  t.append(make("b", "", title), make("span", "", text));
  parent.append(t);
  return t;
};
async function api(url, body) {
  const res = await fetch(url, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (res.status === 401) location.href = "customer-login.html";
  if (res.status === 409) location.href = "customer-details.html";
  if (!res.ok) throw new Error("Something went wrong. Please try again.");
  return res.json();
}
function pop(title, html) { // html holds only fixed text and numbers
  $("pop").querySelector("h2").textContent = title;
  $("pop").querySelector("div").innerHTML = html;
  $("pop").showModal();
}
const rows = list => { const dl = make("dl"); list.forEach(([a, b]) => dl.append(make("dt", "", a), make("dd", "", b))); return dl; };
let saved = "teleinfo-added", added = new Set();
const keep = name => {
  added.add(name);
  try { localStorage.setItem(saved, JSON.stringify([...added])); } catch {}
  document.dispatchEvent(new Event("added"));
};
function addButton(name) {
  const b = make("button", "pill gold");
  const paint = () => { const has = added.has(name); b.textContent = has ? "✓ Added to my plan" : "Add to my plan"; b.disabled = has; b.classList.toggle("done", has); };
  b.onclick = () => { keep(name); paint(); };
  paint();
  return b;
}
function offerPop(title, price, points, key) {
  pop(title, "");
  const list = make("ul", "points");
  points.forEach(p => list.append(make("li", "", p)));
  $("pop").querySelector("div").append(make("strong", "price", price), list, addButton(key));
}
const PLAN_INFO = {
  Basic: { badge: "Everyday", speed: 16, data: 86 },
  Standard: { badge: "Family", speed: 100, data: 214 },
  Premium: { badge: "Priority", speed: 300, data: 388 }
};
function usagePop(d, month) {
  const days = [...Array(7)].map((_, i) => { const day = new Date(); day.setDate(day.getDate() - 6 + i); return day.toLocaleDateString("en-IN", { weekday: "short" }); });
  const used = [0.8, 1.1, 0.9, 1.4, 1, 1.25, 0.55].map(m => +(month / 30 * m).toFixed(1));
  const top = Math.max(...used), total = used.reduce((a, b) => a + b);
  const video = d.streaming_tv === "Yes" || d.streaming_movies === "Yes" ? 0.55 : 0.3;
  pop("Your last 7 days", "");
  const box = $("pop").querySelector("div"), pick = make("p", "picked", "Tap a bar to see that day."), bars = make("div", "bars");
  used.forEach((gb, i) => {
    const b = make("button");
    b.append(make("span", "", gb), make("i"), make("small", "", days[i]));
    b.querySelector("i").style.height = `${gb / top * 100}px`;
    b.onclick = () => pick.textContent = `${days[i]}: ${gb} GB, ${gb > total / 7 ? "above" : "below"} your daily average.`;
    bars.append(b);
  });
  box.append(rows([["Total", `${total.toFixed(1)} GB`], ["Daily average", `${(total / 7).toFixed(1)} GB`], ["Busiest day", `${days[used.indexOf(top)]}, ${top} GB`]]), bars, pick,
    rows([["Video", `${Math.round(video * 100)}%`], ["Browsing and social", `${Math.round((0.85 - video) * 100)}%`], ["Calls and other", "15%"]]));
}
function care(d, info, next) {
  const today = new Date(), left = Math.ceil((next - today) / 864e5), length = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  $("days").textContent = left;
  $("cycle").style.width = `${Math.min(100, Math.max(4, (1 - left / length) * 100))}%`;
  $("cycleText").textContent = `${rs(d.monthly_charges)} is due then. Paid by: ${d.payment_method}.`;
  const hasNet = d.internet_service !== "No";
  $("line").replaceWith(rows([["Type", hasNet ? d.internet_service : "Phone"], ["Plan speed", hasNet ? `Up to ${info.speed} Mbps` : "Voice only"], ["Phone lines", d.multiple_lines === "Yes" ? "2" : "1"]]));
  const fixes = {
    "Slow internet": ["Restart your router and wait two minutes.", "Move closer to the router.", "Pause large downloads on other devices."],
    "No internet": ["Check that the router lights are on.", "Check that both ends of the cable are firm.", "Switch the router off for 30 seconds, then on."],
    "Phone problem": ["Check the phone cable.", "Try another handset if you have one.", "Restart the router and try again."]
  };
  Object.entries(fixes).forEach(([issue, steps]) => {
    if (!hasNet && issue !== "Phone problem") return;
    const b = make("button", "pill line", issue);
    b.onclick = () => {
      $("issues").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      $("steps").replaceChildren(...steps.map(step => { const li = make("li"), label = make("label"), box = make("input"); box.type = "checkbox"; label.append(box, step); li.append(label); return li; }));
      $("report").hidden = false;
      $("report").onclick = () => { $("fb").topic.value = "Service quality"; $("fb").message.value = `${issue}: I tried the steps and it is still not fixed.`; $("help").scrollIntoView(); };
    };
    $("issues").append(b);
  });
}
function network(d) {
  const all = [["🌐", "Internet", d.internet_service !== "No", "Your home internet line.", 0],
    ["📞", "Phone", d.phone_service === "Yes", "Voice calls on your line.", 0],
    ["➕", "Extra line", d.multiple_lines === "Yes", "A second phone line.", 5],
    ["🛡️", "Security", d.online_security === "Yes", "Helps block harmful sites and links.", 5],
    ["☁️", "Backup", d.online_backup === "Yes", "Keeps a copy of your files online.", 5],
    ["📱", "Device cover", d.device_protection === "Yes", "Protection for your devices.", 5],
    ["🛠️", "Tech support", d.tech_support === "Yes", "Help when something stops working.", 5],
    ["📺", "Streaming TV", d.streaming_tv === "Yes", "Live channels and shows.", 10],
    ["🎬", "Movies", d.streaming_movies === "Yes", "Films on demand.", 10]];
  all.forEach(([icon, name, on, about, price], i) => {
    const angle = i / all.length * 2 * Math.PI - Math.PI / 2, x = 50 + 38 * Math.cos(angle), y = 49 + 37 * Math.sin(angle);
    const wire = document.createElementNS("http://www.w3.org/2000/svg", "line");
    Object.entries({ x1: 50, y1: 50, x2: x, y2: y, class: on ? "on" : "" }).forEach(a => wire.setAttribute(...a));
    $("wires").append(wire);
    const node = make("button", "node rise" + (on ? "" : " off"));
    node.style.cssText = `left:${x}%;top:${y}%`;
    node.append(make("i", "", icon), make("span", "", name));
    const mark = () => node.classList.toggle("asked", !on && added.has(name));
    document.addEventListener("added", mark); mark();
    node.onclick = () => {
      $("map").querySelectorAll(".node").forEach(n => n.setAttribute("aria-pressed", n === node));
      const cost = price ? `${rs(price)} a month` : "Part of your plan";
      $("info").replaceChildren(make("b", "", icon), make("h3", "", name), make("p", "", about),
        make("p", on ? "ok" : "", on ? "✓ Connected to your line" : "Not on your plan yet"),
        rows([["Price", cost], ["Billed", "Monthly"]]));
      if (!on && price) $("info").append(addButton(name));
    };
    $("map").append(node);
    if (!i) node.click();
  });
  const names = on => all.filter(x => x[2] === on).map(x => x[1]).join(", ");
  $("lead").textContent = `Your TeleInfo line brings your services together. You have ${names(true) || "no services yet"}.` + (names(false) ? ` You can add ${names(false)}.` : "");
}
function offers(d) {
  const list = [];
  if (d.plan !== "Premium") {
    const total = d.monthly_charges - (d.plan === "Basic" ? 50 : 75) + 95;
    list.push(["🚀", "Move to Premium", "Priority fibre for your home.", "#3b2fb0,#0e8fc4", `${rs(total)} a month`,
      ["Priority fibre internet", "Phone line included", "Your add-ons stay as they are"], "Premium"]);
  }
  if (d.internet_service !== "No" && d.online_security !== "Yes")
    list.push(["🛡️", "Stay protected", `Online security for ${rs(5)} a month.`, "#0b6e62,#12306b", `${rs(5)} a month`,
      ["Helps block harmful links", "Warns you about unsafe sites", "Works on your home internet"], "Security"]);
  list.push(["🤝", "Commit and relax", "A one-year contract.", "#8a2f7c,#33206e", `${rs(d.monthly_charges)} a month`,
    ["Same price for 12 months", "No monthly renewal to think about", "Your services stay as they are"], "One-year contract"]);
  const open = title => { const o = list.find(x => x[1] === title); offerPop(title, o[4], o[5], o[6]); };
  $("more").onclick = () => {
    pop("All offers", "");
    list.forEach(([icon, title, , , price]) => {
      const b = make("button", "pick", `${icon} ${title}, ${price}`);
      b.onclick = () => { $("pop").close(); open(title); };
      $("pop").querySelector("div").append(b);
    });
  };
  const banner = $("banner"), dots = banner.querySelector(".dots");
  let now = 0;
  const show = i => {
    now = i;
    const [, title, text, colors] = list[i];
    banner.style.background = `linear-gradient(140deg,${colors})`;
    banner.querySelector("h2").textContent = title;
    banner.querySelector("p").textContent = text;
    const go = banner.querySelector(".gold"); go.textContent = "View offer"; go.onclick = () => open(title);
    [...dots.children].forEach((b, n) => b.setAttribute("aria-current", n === i));
  };
  list.forEach(([, title], i) => {
    const dot = make("button"); dot.ariaLabel = title; dot.onclick = () => show(i); dots.append(dot);
  });
  show(0);
  setInterval(() => { if (!document.hidden && !$("pop").open && !banner.matches(":hover, :focus-within")) show((now + 1) % list.length); }, 5000);
}
let rating = 5;
const paint = () => [...$("stars").children].forEach((s, i) => s.classList.toggle("lit", i < rating));
for (let n = 1; n <= 5; n++) {
  const s = make("button", "", "★"); s.type = "button"; s.ariaLabel = `${n} stars`;
  s.onclick = () => { rating = n; paint(); };
  $("stars").append(s);
}
paint();
const past = async () => $("past").replaceChildren(...(await api("/portal/feedback")).map(f => make("li", "", `${"★".repeat(f.rating)} ${f.topic}: ${f.message} (${f.created_at})`)));
$("fb").onsubmit = async e => {
  e.preventDefault();
  const send = $("fb").querySelector("button:not([type=button])");
  send.disabled = true;
  try {
    await api("/portal/feedback", { rating, topic: $("fb").topic.value, message: $("fb").message.value });
    $("fb").message.value = ""; $("said").textContent = "Thank you. Your feedback was sent."; past();
  } catch (err) { $("said").textContent = err.message; }
  send.disabled = false;
};
$("out").onclick = async () => { await api("/auth/logout?portal=customer", {}); location.href = "/"; };
$("out").onclick = async () => { await api("/auth/logout?portal=customer", {}); location.href = "/"; };
api("/portal/mine").then(async d => {
  const me = await api("/auth/me?portal=customer");
  const next = new Date(); next.setMonth(next.getMonth() + 1, 1);
  const due = next.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const hasNet = d.internet_service !== "No";
  saved += ":" + me.email;
  try { added = new Set(JSON.parse(localStorage.getItem(saved)) || []); } catch {}
  $("hello").textContent = `Hello, ${d.name}`;
  $("sub").textContent = `Welcome to your ${me.company} account`;
  $("me").setAttribute("href", "people.svg#" + (d.gender === "Male" ? "m" : "w"));
  $("plan").textContent = `${d.plan} ${hasNet ? d.internet_service.replace("Fiber optic", "Fibre") : "Phone"}`;
  $("price").textContent = $("due").textContent = rs(d.monthly_charges);
  $("date").textContent = due;
  const info = PLAN_INFO[d.plan] || PLAN_INFO.Basic;
  const month = info.data + (d.streaming_tv === "Yes" ? 60 : 0) + (d.streaming_movies === "Yes" ? 45 : 0) + (d.online_backup === "Yes" ? 25 : 0);
  document.body.classList.add("is-" + d.plan.toLowerCase());
  $("badge").textContent = info.badge;
  $("speed").textContent = hasNet ? `Up to ${info.speed} Mbps, ${d.multiple_lines === "Yes" ? "2 phone lines" : "1 phone line"}` : "Voice calls";
  $("left").textContent = hasNet ? `${month} GB` : "Calls";
  $("of").textContent = hasNet ? "Unlimited plan" : "No data on this line";
  $("usage").hidden = !hasNet;
  setTimeout(() => $("gauge").style.setProperty("--p", 100), 100);
  $("usage").onclick = () => usagePop(d, month);
  $("billBtn").onclick = () => { pop("Your bill", ""); $("pop").querySelector("div").append(rows([...d.bill_items.map(x => [x.label, rs(x.amount)]), ["Total", rs(d.monthly_charges)]])); };
  $("accBtn").onclick = () => {
    pop("Your account", "");
    const edit = make("button", "pill blue", "Edit details");
    edit.onclick = () => { edit.textContent = "Editing is coming soon"; edit.disabled = true; };
    $("pop").querySelector("div").append(rows([["Name", d.name], ["Email", me.email], ["Provider", me.company], ["Member since", d.joined], ["Contract", d.contract], ["Payment", d.payment_method], ["Paperless billing", d.paperless_billing]]), edit);
  };
  network(d); offers(d); care(d, info, next); past();
});
