const BILL_COLORS = ["#18213d", "#2f5f6b", "#c9a96a", "#5d7aa6", "#7a9e91", "#9b8eb5", "#d4b483", "#41558c"];
const ADDON_LIST = [
  ["online_security", "Online security"],
  ["online_backup", "Online backup"],
  ["device_protection", "Device protection"],
  ["tech_support", "Tech support"],
  ["streaming_tv", "Streaming TV"],
  ["streaming_movies", "Streaming movies"],
];

const money = value => "₹" + Number((value || 0) * 10).toFixed(2);

async function api(url, body) {
  const res = await fetch(url, body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data.detail === "string" ? data.detail : "Please check your details";
    throw Object.assign(new Error(message), { status: res.status });
  }
  return data;
}

const form = document.querySelector("form[data-action]");
if (form) form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = form.querySelector("button:not([type=button])"), label = button.textContent;
  const errorBox = form.querySelector(".error");
  errorBox.textContent = "";
  const data = Object.fromEntries(new FormData(form));
  const { action, portal = "customer" } = form.dataset;
  if (action !== "signup") {
    data.portal = portal;
  }
  button.disabled = true;
  button.textContent = "Please wait...";
  try {
    await api(action === "signup" ? "/portal/signup" : "/auth/login", data);
    location.href = portal === "business" ? "business.html" : action === "signup" ? "customer-details.html" : "customer.html";
  } catch (err) {
    errorBox.textContent = err.message;
    button.disabled = false;
    button.textContent = label;
  }
});

document.querySelector("[data-logout]")?.addEventListener("click", async (e) => {
  const button = e.currentTarget;
  button.disabled = true;
  try {
    await api("/auth/logout?portal=" + encodeURIComponent(button.dataset.logout), {});
    location.href = "/";
  } catch (err) {
    button.disabled = false;
    alert("Could not log out right now. Please try again.");
  }
});

function table(rows) {
  const t = document.createElement("table");
  rows.forEach(row => {
    const tr = t.insertRow();
    row.forEach(value => tr.insertCell().textContent = value);
  });
  return t;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function box(title, ...children) {
  const card = el("section", "card");
  card.append(el("h2", "", title), ...children);
  return card;
}

function billSection(me) {
  const total = Math.max(Number(me.monthly_charges) || 0, 0);
  const items = Array.isArray(me.bill_items) && me.bill_items.length
    ? me.bill_items.map(i => ({ label: i.label, amount: Math.max(Number(i.amount) || 0, 0) }))
    : [{ label: me.plan + " plan", amount: total }];
  const denom = items.reduce((sum, i) => sum + i.amount, 0) || 1;

  const r = 56;
  const circ = 2 * Math.PI * r;
  const svg = svgEl("svg", {
    class: "donut",
    viewBox: "0 0 156 156",
    role: "img",
    "aria-label": "Monthly bill breakdown totalling " + money(total),
  });
  svg.append(svgEl("circle", { class: "donut-bg", cx: 78, cy: 78, r }));

  let offset = 0;
  items.forEach((item, idx) => {
    if (item.amount <= 0) return;
    const len = (item.amount / denom) * circ;
    const color = BILL_COLORS[idx % BILL_COLORS.length];
    svg.append(svgEl("circle", {
      class: "donut-seg",
      cx: 78,
      cy: 78,
      r,
      stroke: color,
      "stroke-dasharray": len.toFixed(2) + " " + circ.toFixed(2),
      "stroke-dashoffset": (-offset).toFixed(2),
      transform: "rotate(-90 78 78)",
    }));
    offset += len;
  });

  const centerTotal = svgEl("text", { class: "donut-total", x: 78, y: 76 });
  centerTotal.textContent = money(total);
  const centerSub = svgEl("text", { class: "donut-sub", x: 78, y: 94 });
  centerSub.textContent = "per month";
  svg.append(centerTotal, centerSub);

  const list = el("div");
  items.forEach((item, idx) => {
    const color = BILL_COLORS[idx % BILL_COLORS.length];
    const row = el("div", "row");
    const left = el("span", "bill-label");
    const swatch = el("span", "swatch");
    swatch.style.background = color;
    left.append(swatch, el("span", "", item.label));
    row.append(left, el("span", "", money(item.amount)));

    const bar = el("div", "bar");
    const fill = el("i");
    fill.style.width = ((item.amount / denom) * 100).toFixed(1) + "%";
    fill.style.background = color;
    bar.append(fill);
    list.append(row, bar);
  });

  const layout = el("div", "bill-layout");
  layout.append(svg, list);
  return box("Your monthly bill", layout);
}

function renderFeedbackList(container, entries) {
  if (!entries.length) {
    container.replaceChildren(el("p", "note", "No feedback sent yet. Tell us how your service is going."));
    return;
  }
  const nodes = entries.map(entry => {
    const item = el("article", "feedback-item");
    const meta = el("div", "feedback-meta");
    const stars = "★".repeat(entry.rating) + "☆".repeat(5 - entry.rating);
    meta.append(
      el("span", "feedback-stars", stars),
      el("span", "", entry.topic + " · " + entry.created_at)
    );
    item.append(meta, el("p", "", entry.message));
    return item;
  });
  container.replaceChildren(...nodes);
}

function feedbackSection(initialEntries) {
  const card = el("section", "card section-card");
  card.append(el("h2", "", "Share feedback"));

  const grid = el("div", "feedback-grid");
  const fbForm = el("form", "feedback-form");

  const ratingGroup = el("fieldset", "rating-group");
  ratingGroup.append(el("legend", "", "Rating"));
  const starsWrap = el("div", "stars");
  for (let n = 5; n >= 1; n--) {
    const input = el("input");
    input.type = "radio";
    input.name = "rating";
    input.id = "rating-" + n;
    input.value = String(n);
    if (n === 5) input.checked = true;
    const lbl = el("label", "", "★");
    lbl.htmlFor = input.id;
    lbl.setAttribute("aria-label", n + (n === 1 ? " star" : " stars"));
    starsWrap.append(input, lbl);
  }
  ratingGroup.append(starsWrap);

  const topicLabel = el("label", "", "Topic");
  const topicSelect = el("select");
  topicSelect.name = "topic";
  ["Service quality", "Billing", "Plans & offers", "Website", "Other"].forEach(t => {
    topicSelect.add(new Option(t, t));
  });
  topicLabel.append(topicSelect);

  const msgLabel = el("label", "", "Message");
  const msgInput = el("textarea");
  msgInput.name = "message";
  msgInput.minLength = 3;
  msgInput.maxLength = 1000;
  msgInput.required = true;
  msgInput.placeholder = "Share what you like or what we could improve...";
  msgLabel.append(msgInput);

  const submitBtn = el("button", "btn", "Send feedback");
  submitBtn.type = "submit";
  const status = el("p", "success");
  status.setAttribute("role", "status");
  const errBox = el("p", "error");
  errBox.setAttribute("role", "alert");

  fbForm.append(ratingGroup, topicLabel, msgLabel, submitBtn, status, errBox);

  const historyWrap = el("div");
  historyWrap.append(el("h3", "", "Your recent feedback"));
  const listEl = el("div", "feedback-list");
  let entries = [...initialEntries];
  renderFeedbackList(listEl, entries);
  historyWrap.append(listEl);

  fbForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.textContent = "";
    errBox.textContent = "";
    const message = msgInput.value.trim();
    if (message.length < 3) {
      errBox.textContent = "Please write at least 3 characters.";
      msgInput.focus();
      return;
    }
    const rating = Number(fbForm.querySelector("input[name=rating]:checked")?.value || 5);
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
    try {
      const saved = await api("/portal/feedback", {
        rating,
        topic: topicSelect.value,
        message,
      });
      entries = [saved, ...entries];
      renderFeedbackList(listEl, entries);
      fbForm.reset();
      fbForm.querySelector("#rating-5").checked = true;
      status.textContent = "Thank you! Your feedback has been saved.";
    } catch (err) {
      if (err.status === 401) location.href = "customer-login.html";
      else errBox.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send feedback";
    }
  });

  grid.append(fbForm, historyWrap);
  card.append(grid);
  return card;
}

function dashboard(me, feedbackEntries) {
  const banner = el("header", "banner");
  const hello = el("div");
  const internetText = me.internet_service === "No" ? "No internet" : me.internet_service + " internet";
  hello.append(
    el("h1", "", "Hello, " + me.name),
    el("p", "", me.plan + " plan · " + internetText + " · Member since " + me.joined)
  );
  banner.append(hello, el("div", "price", money(me.monthly_charges) + " / month"));

  const services = el("div", "chips");
  const hasInternet = me.internet_service !== "No";
  const hasPhone = me.phone_service === "Yes";
  services.append(
    el("span", hasInternet ? "chip" : "chip off", hasInternet ? "✓ Internet (" + me.internet_service + ")" : "No internet"),
    el("span", hasPhone ? "chip" : "chip off", hasPhone ? "✓ Phone" : "No phone")
  );
  if (hasPhone) {
    const extra = me.multiple_lines === "Yes";
    services.append(el("span", extra ? "chip" : "chip off", (extra ? "✓ " : "+ ") + "Extra phone line"));
  }
  ADDON_LIST.forEach(([key, label]) => {
    const active = hasInternet && me[key] === "Yes";
    const text = !hasInternet ? label + " (needs internet)" : (active ? "✓ " : "+ ") + label;
    services.append(el("span", active ? "chip" : "chip off", text));
  });

  const accountCard = box("Account", table([
    ["Contract", me.contract],
    ["Payment", me.payment_method],
    ["Paperless billing", me.paperless_billing],
  ]));
  accountCard.classList.add("section-card");

  const offers = el("div", "cards");
  const list = [];
  if (me.plan !== "Premium") list.push(["Move to Premium", "Priority fibre for your home."]);
  if (hasInternet && me.online_security !== "Yes") list.push(["Stay protected", "Add online security for ₹50 a month."]);
  if (hasInternet && me.streaming_tv !== "Yes") list.push(["Watch more", "Add streaming TV for ₹100 a month."]);
  if (me.contract === "Month-to-month") list.push(["Commit and relax", "Ask about our one-year contract."]);
  if (list.length) {
    list.forEach(([title, text]) => offers.append(box(title, el("p", "", text))));
  } else {
    offers.append(box("You're all set", el("p", "", "You already have our top plan and core extras.")));
  }

  const offersHeading = el("h2", "section-title", "Offers for you");
  const top = el("div", "grid");
  top.append(box("Your services", services), billSection(me));

  content.replaceChildren(
    banner,
    top,
    accountCard,
    offersHeading,
    offers,
    el("p", "note section-card", "Plans, prices and offers."),
    feedbackSection(feedbackEntries)
  );
}

const content = document.getElementById("content");
if (content) (async () => {
  const page = content.dataset.page;
  try {
    if (page === "customer") {
      const [me, feedbackEntries] = await Promise.all([
        api("/portal/mine"),
        api("/portal/feedback").catch(() => []),
      ]);
      dashboard(me, feedbackEntries);
    } else {
      const list = await api("/portal/customers");
      content.replaceChildren(list.length ? table([
        ["Name", "Plan", "Contract", "Monthly", "Joined"],
        ...list.map(c => [c.name, c.plan, c.contract, money(c.monthly_charges), c.joined])
      ]) : el("p", "note", "No customers yet."));
    }
  } catch (err) {
    if (err.status === 401) location.href = page + "-login.html";
    else content.replaceChildren(el("p", "error", err.message));
  }
})();

const SIGNAL_DATA = {
  service: {
    donutTotal: "₹950.00",
    donutSub: "a month",
    donut: [
      { label: "Base plan", value: 75, color: "#18213d" },
      { label: "Streaming", value: 10, color: "#c9a96a" },
      { label: "Security", value: 5, color: "#2f5f6b" },
      { label: "Extra line", value: 5, color: "#5d7aa6" },
    ],
    bars: [62, 74, 68, 86, 81, 92],
  },
  business: {
    donutTotal: "420",
    donutSub: "connections",
    donut: [
      { label: "Fibre 58%", value: 58, color: "#18213d" },
      { label: "DSL 27%", value: 27, color: "#2f5f6b" },
      { label: "Phone 15%", value: 15, color: "#c9a96a" },
    ],
    line: [
      { label: "Jul", value: 310 },
      { label: "Aug", value: 336 },
      { label: "Sep", value: 352 },
      { label: "Oct", value: 378 },
      { label: "Nov", value: 398 },
      { label: "Dec", value: 420 },
    ],
  },
};

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function renderSignalDonut(viewKey) {
  const svg = document.querySelector(`[data-donut="${viewKey}"]`);
  const legend = document.querySelector(`[data-legend="${viewKey}"]`);
  if (!svg || !legend) return;
  const spec = SIGNAL_DATA[viewKey];
  const r = 56, circ = 2 * Math.PI * r;
  const total = spec.donut.reduce((sum, s) => sum + s.value, 0) || 1;
  const segments = [];
  svg.replaceChildren(svgEl("circle", { class: "donut-bg", cx: 78, cy: 78, r }));

  let offset = 0;
  spec.donut.forEach(item => {
    const len = (item.value / total) * circ;
    const seg = svgEl("circle", {
      class: "donut-seg",
      cx: 78,
      cy: 78,
      r,
      stroke: item.color,
      "stroke-dasharray": (reducedMotion() ? len.toFixed(2) : "0") + " " + circ.toFixed(2),
      "stroke-dashoffset": (-offset).toFixed(2),
      transform: "rotate(-90 78 78)",
    });
    svg.append(seg);
    segments.push({ seg, len });
    offset += len;
  });

  const centerVal = svgEl("text", { class: "donut-total", x: 78, y: 76 });
  centerVal.textContent = spec.donutTotal;
  const centerSub = svgEl("text", { class: "donut-sub", x: 78, y: 94 });
  centerSub.textContent = spec.donutSub;
  svg.append(centerVal, centerSub);

  legend.replaceChildren(...spec.donut.map(item => {
    const span = el("span");
    const dot = el("i", "legend-dot");
    dot.style.background = item.color;
    span.append(dot, document.createTextNode(item.label));
    return span;
  }));

  if (!reducedMotion()) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      segments.forEach(({ seg, len }) => {
        seg.setAttribute("stroke-dasharray", len.toFixed(2) + " " + circ.toFixed(2));
      });
    }));
  }
}

function renderServiceBars() {
  const wrap = document.querySelector('[data-bars="service"]');
  if (!wrap) return;
  const values = SIGNAL_DATA.service.bars;
  const max = Math.max(...values, 1);
  const fills = [];
  wrap.replaceChildren(...values.map(val => {
    const col = el("div", "bar-col");
    const num = el("span", "bar-val", String(val));
    const track = el("div", "bar-track");
    const fill = el("div", "bar-fill");
    const target = Math.round((val / max) * 100) + "%";
    if (reducedMotion()) fill.style.height = target;
    else fills.push({ fill, target });
    track.append(fill);
    col.append(num, track);
    return col;
  }));
  if (!reducedMotion()) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fills.forEach(({ fill, target }) => { fill.style.height = target; });
    }));
  }
}

function renderBusinessLine() {
  const svg = document.querySelector('[data-line="business"]');
  if (!svg) return;
  const pts = SIGNAL_DATA.business.line;
  const w = 260, h = 150, padL = 22, padR = 16, padT = 22, padB = 26;
  const minV = 280, maxV = 440;
  const xAt = i => padL + (i / (pts.length - 1)) * (w - padL - padR);
  const yAt = v => padT + ((maxV - v) / (maxV - minV)) * (h - padT - padB);

  svg.classList.remove("is-ready");
  svg.replaceChildren();

  [300, 360, 420].forEach(tick => {
    const y = yAt(tick);
    svg.append(svgEl("line", { class: "line-grid", x1: padL, y1: y, x2: w - padR, y2: y }));
  });

  const coords = pts.map((p, i) => [xAt(i), yAt(p.value), p]);
  const lineD = coords.map(([x, y], i) => (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
  const baseY = h - padB;
  const areaD = lineD + ` L${coords[coords.length - 1][0].toFixed(1)} ${baseY} L${coords[0][0].toFixed(1)} ${baseY} Z`;

  svg.append(svgEl("path", { class: "line-area", d: areaD }));
  const path = svgEl("path", { class: "line-path", d: lineD });
  svg.append(path);

  const length = typeof path.getTotalLength === "function" ? Math.ceil(path.getTotalLength()) : 460;
  path.style.strokeDasharray = String(length);
  path.style.strokeDashoffset = reducedMotion() ? "0" : String(length);

  coords.forEach(([x, y, p]) => {
    svg.append(svgEl("circle", { class: "line-dot", cx: x.toFixed(1), cy: y.toFixed(1), r: 4 }));
    const lbl = svgEl("text", { class: "line-lbl", x: x.toFixed(1), y: h - 8 });
    lbl.textContent = p.label;
    const val = svgEl("text", { class: "line-val", x: x.toFixed(1), y: (y - 9).toFixed(1) });
    val.textContent = String(p.value);
    svg.append(lbl, val);
  });

  if (reducedMotion()) {
    svg.classList.add("is-ready");
  } else {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      svg.classList.add("is-ready");
      path.style.strokeDashoffset = "0";
    }));
  }
}

const signalTabs = [...document.querySelectorAll("[data-signal-tab]")];
if (signalTabs.length) {
  function showSignalView(viewKey) {
    signalTabs.forEach(tab => {
      const active = tab.dataset.signalTab === viewKey;
      tab.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("[data-signal-panel]").forEach(panel => {
      panel.classList.toggle("hidden", panel.dataset.signalPanel !== viewKey);
    });
    renderSignalDonut(viewKey);
    if (viewKey === "service") renderServiceBars();
    else renderBusinessLine();
  }

  signalTabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => showSignalView(tab.dataset.signalTab));
    tab.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = signalTabs[(idx + (e.key === "ArrowRight" ? 1 : signalTabs.length - 1)) % signalTabs.length];
      next.focus();
      showSignalView(next.dataset.signalTab);
    });
  });

  showSignalView("service");
}

const reveals = document.querySelectorAll(".reveal");
if (reveals.length) {
  if (reducedMotion() || typeof IntersectionObserver === "undefined") {
    reveals.forEach(node => node.classList.add("visible"));
  } else {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });
    reveals.forEach(node => observer.observe(node));
  }
}
