const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const post = (url, body) => fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, body: body && JSON.stringify(body)});
const COLORS = ["#2447d6", "#ffc43d", "#19b5ee", "#8a3d8f"];

const form = $("#login");
if (form) form.onsubmit = async e => {
  e.preventDefault();
  const res = await post("/biz/login", Object.fromEntries(new FormData(form))).catch(() => null);
  if (res?.ok) location.href = "business.html";
  else { const d = res && await res.json().catch(() => null); $(".error").textContent = typeof d?.detail === "string" ? d.detail : "Could not log in. Check that the server is running."; }
};
else start();

const money = v => "₹" + Math.round(v * 10).toLocaleString("en-IN");
const count = (list, fn) => list.reduce((o, c) => (o[fn(c)] = (o[fn(c)] || 0) + 1, o), {});
const C = [["#2447d6", "#142a85"], ["#ff9f1c", "#b36a00"], ["#19b5ee", "#0c6f95"], ["#8a3d8f", "#54215a"], ["#1fa77a", "#0d684a"], ["#e0516b", "#93293f"]];
const tip = (k, v) => `data-v="${esc(k)}: ${v} customers"`;
const svg = (body, h = 260) => `<svg viewBox="0 0 420 ${h}">${body}</svg>`;
const text = (x, y, t, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(t)}</text>`;
const path = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const PLAN = ["Basic", "Standard", "Premium"], TERM = ["Month-to-month", "One year", "Two year"];
function cube(all) {
  const n = TERM.map(t => PLAN.map(p => all.filter(c => c.plan === p && c.contract === t).length)), max = Math.max(1, ...n.flat());
  let out = path("M110 420H650L820 290H280Z", "#e8ebff") + path("M110 420V140M110 420H650L820 290", "none", 'stroke="#141c3a" stroke-width="2"');
  for (let t = 0; t <= 4; t++) out += path(`M110 ${420 - t * 62}L280 ${290 - t * 62}H820`, "none", 'stroke="#c9cff0"') + text(100, 425 - t * 62, Math.round(max * t / 4), "end");
  for (let j = 2; j >= 0; j--) PLAN.forEach((p, i) => {
    const x = 160 + i * 175 + j * 68, y = 405 - j * 52, h = 248 * n[j][i] / max, [a, b] = C[i];
    out += `<g data-plan="${p}" data-v="${p}, ${TERM[j]}: ${n[j][i]} customers" tabindex="0"><g class="rise">${path(`M${x} ${y - h}h40v${h}h-40Z`, a)}${path(`M${x + 40} ${y - h}l28 -21v${h}l-28 21Z`, b)}${path(`M${x} ${y - h}l28 -21h40l-28 21Z`, a, 'opacity=".65"')}</g>${text(x + 34, y - h - 28, n[j][i])}</g>`;
  });
  PLAN.forEach((p, i) => out += `<g data-plan="${p}" class="name">${text(191 + i * 175, 446, p + " ▸")}</g>`);
  TERM.forEach((t, j) => out += text(668 + j * 68, 424 - j * 52, t, "start"));
  return `<svg viewBox="0 0 900 490">${out}${text(380, 478, "X: plan")}${text(865, 455, "Z: contract")}${text(70, 120, "Y: customers", "start")}</svg>`;
}
function radar(data) {
  const e = Object.entries(data), max = Math.max(1, ...Object.values(data));
  const at = (i, r) => `${210 + r * Math.sin(i * 2 * Math.PI / e.length)} ${135 - r * Math.cos(i * 2 * Math.PI / e.length)}`;
  const ring = r => "M" + e.map((x, i) => at(i, r)).join("L") + "Z";
  return svg([25, 50, 75, 100].map(r => path(ring(r), "none", 'stroke="#c9cff0"')).join("") + e.map((x, i) => path(`M210 135L${at(i, 100)}`, "none", 'stroke="#c9cff0"')).join("") +
    path("M" + e.map(([k, v], i) => at(i, 100 * v / max)).join("L") + "Z", "#2447d655", 'stroke="#2447d6" stroke-width="3" class="grow"') +
    e.map(([k, v], i) => `<g ${tip(k, v)} data-service="${esc(k)}"><circle cx="${at(i, 100 * v / max).split(" ")[0]}" cy="${at(i, 100 * v / max).split(" ")[1]}" r="6" fill="#ff9f1c"/>${text(...at(i, 118).split(" "), `${k} ${v}`)}</g>`).join(""));
}
function axis(data) {
  const keys = Object.keys(data).sort(), max = Math.max(1, ...Object.values(data));
  const pts = keys.map((k, i) => [60 + i * 330 / Math.max(1, keys.length - 1), 210 - 170 * data[k] / max]);
  return svg([0, 1, 2, 3, 4].map(t => path(`M45 ${210 - t * 42.5}H405`, "none", 'stroke="#dfe3fb"') + text(38, 214 - t * 42.5, Math.round(max * t / 4), "end")).join("") + path("M45 25V210H405", "none", 'stroke="#141c3a"') +
    path("M" + pts.join("L"), "none", 'stroke="#2447d6" stroke-width="4" class="line"') +
    keys.map((k, i) => `<g ${tip("Joined in " + k, data[k])} data-year="${k}"><circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="7" fill="#ff9f1c"/>${text(pts[i][0], 228, k)}</g>`).join("") + text(225, 252, "Year joined") + text(45, 16, "Customers", "start"));
}
function side(data) {
  const e = Object.entries(data), max = Math.max(1, ...Object.values(data)), step = 340 / e.length;
  return svg([0, 1, 2, 3, 4].map(t => path(`M45 ${210 - t * 40}H405`, "none", 'stroke="#dfe3fb"') + text(38, 214 - t * 40, Math.round(max * t / 4), "end")).join("") + path("M45 30V210H405", "none", 'stroke="#141c3a"') +
    e.map(([k, v], i) => {
      const x = 55 + i * step + step / 2 - 25, h = 160 * v / max, y = 210 - h, [a, b] = C[i % 6];
      return `<g ${tip(k, v)} data-age="${esc(k)}"><g class="rise">${path(`M${x} ${y}v${h}a25 8 0 0 0 50 0v${-h}Z`, a)}${path(`M${x + 30} ${y + 7}v${h}a25 8 0 0 0 20-7v${-h}Z`, b)}<ellipse cx="${x + 25}" cy="${y}" rx="25" ry="8" fill="${a}" stroke="#fff"/></g>${text(x + 25, y - 14, v)}${text(x + 25, 232, k)}</g>`;
    }).join("") + text(225, 254, "Age group") + text(45, 18, "Customers", "start"));
}
function ring(data) {
  const e = Object.entries(data), total = Object.values(data).reduce((a, b) => a + b, 0) || 1;
  let at = -Math.PI / 2;
  const slices = e.map(([k, v], i) => {
    const a = at, b = at += Math.min(v / total, .9999) * 2 * Math.PI, m = (a + b) / 2;
    const p = t => `${210 + 150 * Math.cos(t)} ${95 + 75 * Math.sin(t)}`;
    return {k, v, i, m, d: `M210 95L${p(a)}A150 75 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}Z`};
  }).sort((x, y) => Math.sin(x.m) - Math.sin(y.m));
  return svg(slices.map(q => `<g class="slice3" ${tip(q.k, q.v)} data-slice="${esc(q.k)}" style="--x:${18 * Math.cos(q.m)}px;--y:${12 * Math.sin(q.m)}px">${Array.from({length: 22}, (_, n) => path(q.d, C[q.i % 6][1], `transform="translate(0 ${22 - n})"`)).join("")}${path(q.d, C[q.i % 6][0])}</g>`).join("") +
    e.map(([k, v], i) => `<rect x="${30 + (i % 2) * 210}" y="${215 + Math.floor(i / 2) * 24}" width="13" height="13" rx="3" fill="${C[i % 6][0]}"/>${text(50 + (i % 2) * 210, 226 + Math.floor(i / 2) * 24, `${k}: ${v}`, "start")}`).join(""));
}

async function start() {
  if (!$("#stats")) return;
  const res = await fetch("/biz/dashboard");
  if (res.status === 401) return location.replace("business-login.html");
  if (!res.ok) return $("#company").textContent = "Could not load. Please refresh.";
  const {company, customers: all, feedback} = await res.json();
  $("#company").textContent = `Welcome back, ${company}`;
  
  const revenue = Math.round(all.reduce((s, c) => s + c.monthly_charges, 0));
  const rating = feedback.length ? (feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1) : "-";
  $("#stats").innerHTML = [["👥", all.length, "customers"], ["$", money(revenue), "monthly revenue"], ["🧾", money(revenue / (all.length || 1)), "average bill"], ["★", rating, "rating out of 5"]]
    .map(([icon, v, k]) => `<div><i aria-hidden="true">${icon}</i><span><b>${v}</b>${k}</span></div>`).join("");
  const services = {};
  [["online_security", "Secure"], ["online_backup", "Backup"], ["device_protection", "Device"], ["tech_support", "Help"], ["streaming_tv", "TV"], ["streaming_movies", "Films"]]
    .forEach(([k, n]) => services[n] = all.filter(c => c[k] === "Yes").length);
  const ages = {"18–29": 0, "30–44": 0, "45–64": 0, "65+": 0};
  all.forEach(c => { const g = !c.age ? "No age" : c.age < 30 ? "18–29" : c.age < 45 ? "30–44" : c.age < 65 ? "45–64" : "65+"; ages[g] = (ages[g] || 0) + 1; });
  const pay = count(all, c => c.payment_method.replace(" (automatic)", ""));
  const charts = [["Services customers use", radar(services), "A service with fewer users may be worth offering to more people."],
    ["Growth of your customer base", axis(count(all, c => c.joined.slice(0, 4))), "Customers still with you, by the year they joined."],
    ["Who you serve, by age", side(ages), "Match your offers to the ages you serve."],
    ["How they pay", ring(pay), "The payment methods your customers choose."]];
  $("#charts").innerHTML = `<figure class="wide3d"><h3>Plans and contracts in 3D</h3>${cube(all)}</figure>` + charts.map(c => `<figure data-note="${c[2]}"><h3>${c[0]}</h3>${c[1]}</figure>`).join("");
  const popup = body => {
    $("#zoom").innerHTML = body + `<form method="dialog"><button class="btn">Close</button></form>`;
    $("#zoom").className = "see";
    $("#tip").textContent = "";
    $("#zoom").showModal();
  };
  const planInfo = name => {
    const [net, price, line] = {Basic: ["DSL", 50, "The entry plan for everyday use."], Standard: ["Fiber optic", 75, "The step up to faster fibre internet."], Premium: ["Fiber optic", 95, "The top-priced fibre plan."]}[name];
    const mine = all.filter(c => c.plan === name), used = Object.entries(services).map(([k]) => k);
    const share = [["online_security", "Online security", 5], ["online_backup", "Online backup", 5], ["device_protection", "Device protection", 5], ["tech_support", "Tech support", 5], ["streaming_tv", "Streaming TV", 10], ["streaming_movies", "Streaming movies", 10]]
      .map(([k, n, cost]) => `<tr><td>${n}<td>+${money(cost)}<td>${mine.filter(c => c[k] === "Yes").length} use it`).join("");
    popup(`<h3>${name} plan</h3><p>${line}</p><p><strong>${net} internet, from ${money(price)} a month.</strong> ${mine.length} customers, average bill ${money(mine.reduce((s, c) => s + c.monthly_charges, 0) / (mine.length || 1))}.</p><table><tr><th>Optional extra<th>Price<th>On this plan${share}</table>`);
  };
  const EXTRAS = [["Secure", "online_security", "Online security", 5, "Extra protection while online."], ["Backup", "online_backup", "Online backup", 5, "Keeps a spare copy of files online."], ["Device", "device_protection", "Device protection", 5, "Cover for the customer's equipment."], ["Help", "tech_support", "Tech support", 5, "Help with technical problems."], ["TV", "streaming_tv", "Streaming TV", 10, "TV shows over the internet."], ["Films", "streaming_movies", "Streaming movies", 10, "Movies over the internet."]];
  const pct = (n, of) => Math.round(100 * n / (of || 1)) + "%";
  const facts = rows => `<ul>${rows.map(r => `<li>${r}</li>`).join("")}</ul>`;
  const top = (list, key) => Object.entries(count(list, c => c[key])).sort((a, b) => b[1] - a[1])[0]?.[0] || "none";
  const serviceInfo = label => {
    const [, key, name, cost, about] = EXTRAS.find(x => x[0] === label), users = all.filter(c => c[key] === "Yes");
    popup(`<h3>${name}</h3><p>${about}</p>` + facts([`Price: ${money(cost)} a month`, `${users.length} customers use it (${pct(users.length, all.length)} of all)`, ...PLAN.map(p => `${p}: ${users.filter(c => c.plan === p).length} users`)]));
  };
  const ageInfo = group => {
    const [lo, hi] = {"18–29": [1, 29], "30–44": [30, 44], "45–64": [45, 64], "65+": [65, 200]}[group] || [0, 0];
    const mine = all.filter(c => lo ? c.age >= lo && c.age <= hi : !c.age);
    const used = EXTRAS.map(x => [x[2], mine.filter(c => c[x[1]] === "Yes").length]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    popup(`<h3>Age ${esc(group)}</h3><p>${mine.length} customers (${pct(mine.length, all.length)})</p><p><strong>Most used services</strong></p>` + facts(used.map(([n, v]) => `${n}: ${v} (${pct(v, mine.length)})`)) +
      facts([`Favourite plan: ${top(mine, "plan")}`, `Usual contract: ${top(mine, "contract")}`, `Average bill: ${money(mine.reduce((t, c) => t + c.monthly_charges, 0) / (mine.length || 1))}`]));
  };
  const payInfo = name => {
    const mine = all.filter(c => c.payment_method.replace(" (automatic)", "") === name);
    popup(`<h3>${esc(name)}</h3><p><strong>${pct(mine.length, all.length)}</strong> of your customers pay this way, and ${pct(all.length - mine.length, all.length)} use other methods.</p>` + facts([`${mine.length} customers`, `Favourite plan: ${top(mine, "plan")}`, `Average bill: ${money(mine.reduce((t, c) => t + c.monthly_charges, 0) / (mine.length || 1))}`]));
  };
  const yearInfo = year => {
    const upTo = y => all.filter(c => +c.joined.slice(0, 4) <= y).length, now = upTo(year), before = upTo(year - 1);
    popup(`<h3>Growth review</h3>` + facts([before ? `In this period your base grew by ${pct(now - before, before)}.` : "This is where your present customer base begins.", `By the end of it you had ${pct(now, all.length)} of today's customers.`, now < all.length ? `Since then it has grown from ${pct(now, all.length)} to 100%, a rise of ${pct(all.length - now, now)}.` : "This is your base today."]) + "<p><small>Counts customers who are still with you.</small></p>");
  };
  $("#charts").onclick = e => {
    const hit = sel => e.target.closest(sel);
    if (hit("[data-plan]")) return planInfo(hit("[data-plan]").dataset.plan);
    if (hit("[data-service]")) return serviceInfo(hit("[data-service]").dataset.service);
    if (hit("[data-age]")) return ageInfo(hit("[data-age]").dataset.age);
    if (hit("[data-year]")) return yearInfo(+hit("[data-year]").dataset.year);
    const slice = hit("[data-slice]");
    if (slice) {
      slice.classList.add("out");
      setTimeout(() => { payInfo(slice.dataset.slice); slice.classList.remove("out"); }, 600);
    }
  };
  $("#charts").onpointerover = e => $("#tip").textContent = e.target.closest("[data-v]")?.dataset.v || "";
  $("#charts").onpointerleave = () => $("#tip").textContent = "";
  const seen = new IntersectionObserver(l => l.forEach(x => x.isIntersecting && x.target.classList.add("see")), {threshold: .2});
  document.querySelectorAll("figure").forEach(f => seen.observe(f));

  $("#summary").innerHTML = [["Total customers", all.length], ...PLAN.map(p => [p, all.filter(c => c.plan === p).length]), ["With you 3+ years", all.filter(c => c.tenure_months >= 36).length]].map(([k, v]) => `<div><b>${v.toLocaleString()}</b>${k}</div>`).join("");
  let page = 1, rows = [];
  let timer, latest = 0;
  const get = async params => {
    const res = await fetch("/biz/customers?" + new URLSearchParams(params));
    if (!res.ok) throw new Error(res.status);
    return res.json();
  };
  const find = async () => {
    const ticket = ++latest, form = {...Object.fromEntries(new FormData($("#find"))), page};
    $("#found").textContent = "Searching…";
    try {
      let data = await get(form), note = "";
      const words = form.q.trim().split(/\s+/).filter(w => w.length > 2);
      for (const w of words) {
        if (data.total) break;
        data = await get({...form, q: w.slice(0, 4), page: 1});
        note = "No exact match. Did you mean: ";
      }
      if (ticket !== latest) return;
      rows = data.rows;
      $("#found").textContent = data.total ? note + `${data.total} found, page ${page} of ${Math.ceil(data.total / 8)}` : "Result not found. Please check the details and try again.";
      $("#results").innerHTML = rows.map((c, i) => `<button class="row" data-i="${i}"><code>${c.cid}</code><b>${esc(c.name)}</b><span>${esc(c.phone)}</span><span>${c.plan}</span><span>${c.tenure_months} months</span></button>`).join("");
      $(".pager").hidden = data.total <= 8 || note !== "";
      $("#prev").disabled = page === 1;
      $("#next").disabled = page * 8 >= data.total;
    } catch (err) {
      $("#found").textContent = "Search could not reach the server. Restart it, then refresh this page.";
    }
  };
  const fresh = () => { page = 1; clearTimeout(timer); timer = setTimeout(find, 250); };
  $("#find").oninput = fresh;
  $("#find").onsubmit = e => { e.preventDefault(); fresh(); };
  $("#prev").onclick = () => { page--; find(); };
  $("#next").onclick = () => { page++; find(); };
  $("#results").onclick = e => {
    const c = rows[e.target.closest(".row")?.dataset.i];
    if (c) popup(`<h3>${esc(c.name)}</h3><p><code>${c.cid}</code> · ${esc(c.phone)}</p><p>${c.plan} plan, ${money(c.monthly_charges)} a month<br>${esc(c.contract)} contract<br>${c.tenure_months} months with you<br>${esc(c.internet_service)} internet<br>Pays by ${esc(c.payment_method)}</p><p><a class="btn" href="churn.html?id=${c.id}">Check this customer</a></p>`);
  };
  find();
  const stars = n => "★".repeat(n) + "☆".repeat(5 - n);
  const talk = [...new Map(feedback.map(f => [f.message, f])).values()].slice(0, 10).map(f => `<blockquote><b>${stars(f.rating)}</b><p>${esc(f.message)}</p><small>${esc(f.name)}, ${esc(f.topic)}, ${f.date}${feedback.filter(x => x.message === f.message).length > 1 ? `. ${feedback.filter(x => x.message === f.message).length} comments say this` : ""}</small></blockquote>`).join("");
  $("#score").innerHTML = feedback.length ? `<div class="ring big" style="--p:${rating * 20}"><b>${rating}</b>out of 5</div><div>` + [5, 4, 3, 2, 1].map(n => {
    const v = feedback.filter(f => f.rating === n).length;
    return `<div class="rate"><span>${n} ★</span><i><u style="width:${100 * v / feedback.length}%"></u></i>${v}</div>`;
  }).join("") + "</div>" : "";
  $("#voices").innerHTML = talk ? `<div class="track">${talk}<div class="copy" aria-hidden="true">${talk}</div></div>` : "<p>No feedback yet.</p>";

  const reveal = new IntersectionObserver(l => l.forEach(x => x.isIntersecting && x.target.classList.add("show")), {threshold: .05});
  document.querySelectorAll("section:not(.hero) > .in").forEach(el => { el.classList.add("rv"); reveal.observe(el); });
  document.querySelectorAll("#stats b").forEach(el => {
    const text = el.textContent, end = parseFloat(text.replace(/[₹,]/g, "")), t0 = performance.now();
    if (isNaN(end) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    (function step(t) {
      const p = Math.min(1, Math.max(0, t - t0) / 1200);
      el.textContent = p < 1 ? (text[0] === "₹" ? "₹" : "") + Math.round(end * p).toLocaleString("en-IN") : text;
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  });
  const rest = new IntersectionObserver(l => l.forEach(x => x.target.classList.toggle("off", !x.isIntersecting)));
  document.querySelectorAll("main > section, body > section").forEach(el => rest.observe(el));
  $("#logout").onclick = async () => { await post("/auth/logout?portal=business"); location.href = "business-login.html"; };
}
