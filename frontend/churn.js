const SHAPE = {blue: "M80 250L120 90L160 250M95 190H145M108 140H132M90 70a45 45 0 0 1 60 0M72 50a75 75 0 0 1 96 0M250 60h50v95h-50zM265 143h20M330 200h80v45h-50l-14 16v-16h-16z", white: "M30 40h100v55H75l-18 18V95H30zM230 30h55v105h-55zM247 122h20M300 210a50 50 0 0 1 80 0M318 225a28 28 0 0 1 44 0M340 243h1M60 230a30 30 0 1 0 1 0", gold: "M0 220C90 100 150 290 240 170S360 90 420 140M40 95V80M58 95V65M76 95V50M94 95V35M290 230h70v50h-70zM325 230v50M290 250h70"};
const draw = (w, h, c, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round">${body}</svg>`)}")`;
const person = (x, y) => `<circle cx="${x}" cy="${y}" r="11"/><path d="M${x - 19} ${y + 38}q0-24 19-24t19 24"/>`;
// Side story: tower, phone, a connected person, then a broken link and someone drifting away
const SIDE = `<path d="M45 130L70 45L95 130M54 100H86M54 100L79 75M86 100L61 75M55 30q-13 15 0 30M85 30q13 15 0 30M42 20q-24 25 0 50M98 20q24 25 0 50"/><path d="M70 135C70 175 110 165 110 200" stroke-dasharray="4 8"/><rect x="92" y="205" width="38" height="66" rx="7"/><path d="M104 260h14M92 240C50 240 45 275 45 295" stroke-dasharray="4 8"/>${person(45, 310)}<path d="M45 358v38m-12 14l24 12m0-12l-24 12M45 430v28"/>${person(100, 480)}<path d="M112 530h20m-7-7l8 7-8 7M45 462q10 30 32 30" stroke-dasharray="4 8"/>`;
const WEB = `<path d="M20 60L170 130L330 40L470 170L580 90M170 130L120 300L300 260L470 170L520 330L300 260M120 300L20 360" stroke-width="1"/>` + [[20,60],[170,130],[330,40],[470,170],[580,90],[120,300],[300,260],[520,330],[20,360]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join("");
const BG = {blue: ["#ffb02e", "radial-gradient(circle at 75% 0,#3a55ad,#1b2760 60%,#101a3d)"], white: ["#2447d6", "linear-gradient(160deg,#eef2ff,#cfdcff)"], gold: ["#0b4fc0", "linear-gradient(120deg,#ffc414,#ff9500)"]};
document.querySelectorAll("[data-bg]").forEach(s => { const [c, g] = BG[s.dataset.bg]; s.style.background = `${draw(600, 400, c + "24", WEB)},${g}`; s.style.setProperty("--side", draw(150, 560, c + "70", SIDE)); });
const per = v => Math.round(v * 100);
const brief = (title, text) => { $("#pop").innerHTML = `<h3>${esc(title)}</h3><p>${esc(text)}</p><form method="dialog"><button class="btn">Close</button></form>`; $("#pop").showModal(); };
const arc = (a, b, color, y) => { const p = v => `${200 - 160 * Math.cos(v * Math.PI)} ${200 + y - 160 * Math.sin(v * Math.PI)}`; return `<path d="M${p(a)}A160 160 0 0 1 ${p(b)}" fill="none" stroke="${color}" stroke-width="44"/>`; };
$("#gauge").innerHTML = arc(0, 1, "#101a3d", 14) + arc(0, .3, "#00a35c", 0) + arc(.3, .6, "#ffd000", 0) + arc(.6, 1, "#e3002f", 0) + [[57,132,"Low"],[200,45,"Medium"],[336,115,"High"]].map(([x,y,t]) => `<text x="${x}" y="${y}" text-anchor="middle" font-weight="700" font-size="15" fill="${t === "Medium" ? "#101a3d" : "#fff"}">${t}</text>`).join("") + `<path id="needle" d="M192 200L200 55L208 200Z" fill="#101a3d"/><circle cx="200" cy="200" r="18" fill="#101a3d"/>`;
const show = v => {
  const n = per(v), word = n >= 60 ? "High" : n >= 30 ? "Medium" : "Low";
  $("#needle").style.rotate = `${v * 180 - 90}deg`;
  $("#level").textContent = `${n}% · ${word} risk${n >= 80 ? " · Urgent" : n >= 60 ? " · Offer advised" : ""}`;
};
let asked = 0;
async function check(body) {
  const turn = ++asked;
  $("#msg").textContent = "Checking…";
  const res = await fetch("/biz/risk", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}).catch(() => null);
  if (turn !== asked) return;
  if (res?.status === 401) return location.replace("business-login.html");
  if (!res?.ok) { $("#msg").textContent = "Could not check. Look at the details and try again."; return $("#msg").scrollIntoView({block: "center"}); }
  const d = await res.json(); if (turn !== asked) return;
  $("#sent").textContent = "";
  const c = d.customer, f = d.factors, offers = f.filter(x => x.offer).slice(0, 4);
  $("#msg").textContent = ""; $("#out").hidden = false; $("#who").textContent = d.name; show(d.risk);
  const mark = (box, b) => box.querySelectorAll(".tap").forEach(x => x.classList.toggle("on", x === b));
  const list = (box, items, html, pick) => { box.innerHTML = items.map((x, i) => `<button class="tap why" data-i="${i}">${html(x)}</button>`).join(""); box.onclick = e => { const b = e.target.closest("[data-i]"); if (b) { mark(box, b); pick(items[b.dataset.i]); } }; };
  $("#detail").textContent = "";
  list($("#why"), f.filter((x, i) => !/contract/.test(x.offer) || i === f.findIndex(y => /contract/.test(y.offer))).slice(0, 4), x => `<div class="rhead"><b>${!x.offer ? "⏳" : /contract/.test(x.offer) ? "📄" : /bill/.test(x.offer) ? "💰" : /payment/.test(x.offer) ? "💳" : "🛠️"} ${esc(x.reason)}</b><span>+${per(x.drop)} point${per(x.drop) === 1 ? "" : "s"}</span></div><i style="width:${Math.max(8, 100 * x.drop / f[0].drop)}%"></i><small>${x.offer ? "You can act on this now" : "Only time changes this"}</small>`, x => $("#detail").textContent = `Changing only this would take the risk from ${per(d.risk)}% to ${per(x.after)}%. It is an estimate, not a proven cause.`);
  if (!f.length) $("#why").textContent = "No single detail stands out.";
  const HOW = {"Move to a one-year contract": "Offer a yearly price that rewards staying.", "Move to a two-year contract": "Give your best price for a two-year promise.", "10% off the monthly bill": "A loyalty discount on the coming bills.", "Set up automatic card payment": "Help them switch on automatic payment.", "Add tech support": "Quick help with problems, ₹50 more a month.", "Add online security": "Safer browsing, ₹50 more a month."};
  const word = v => per(v) >= 60 ? "High" : per(v) >= 30 ? "Medium" : "Low";
  const column = (i, v) => { if (i) $("#token").style.left = `${100 - per(v)}%`; $("#v" + i).textContent = per(v) + "%"; $("#c" + i).style.height = `${Math.max(10, per(v) / Math.max(1, per(d.risk)) * 150)}px`; };
  const TALK = {"Move to a one-year contract": "We value you. Stay for a year and we have a better price for you.", "Move to a two-year contract": "Stay with us for two years and get our best price.", "10% off the monthly bill": "As a thank you, we can take 10% off your coming bills.", "Set up automatic card payment": "Shall we set up automatic payment, so you never miss a bill?", "Add tech support": "Would quick help with technical problems be useful to you?", "Add online security": "Can we help you browse more safely with online security?"};
  let picked; const move = x => { picked = x; $("#say").hidden = false; $("#line2").textContent = TALK[x.offer]; $("#copy").textContent = "Copy line"; $("#sent").textContent = d.sent?.includes(x.offer) ? "Already sent to this customer." : body.id && per(d.risk) < 60 ? "Sending opens at 60% risk." : ""; send.disabled = !!d.sent?.includes(x.offer); column(1, x.after); $("#effect").textContent = `${x.offer}: chance of leaving goes from ${per(d.risk)}% (${word(d.risk)}) to ${per(x.after)}% (${word(x.after)}).${per(x.after) >= 60 ? " Still high, so call them as well." : ""}${x.drop < .03 ? " This is only a small change." : ""}`; };
  const send = $("#send"); send.hidden = !(body.id && per(d.risk) >= 60 && offers.length); send.textContent = per(d.risk) >= 80 ? "Urgent: send this offer" : "Send this offer"; send.onclick = async () => { send.disabled = true; const r = await post("/biz/offer", {id: body.id, offer: picked.offer}).catch(() => null); send.disabled = !!r?.ok; if (r?.ok) d.sent.push(picked.offer); $("#sent").textContent = r?.ok ? (await r.json()).message : "Could not send. Please try again."; }; $("#calm").textContent = per(d.risk) < 30 ? "This customer is settled. A thank-you is enough." : "Pick a move and watch the risk fall.";
  column(0, d.risk); column(1, d.risk); $("#say").hidden = true;
  $("#copy").onclick = () => Promise.resolve().then(() => navigator.clipboard.writeText($("#line2").textContent)).then(() => $("#copy").textContent = "Copied", () => $("#copy").textContent = "Select the line and copy it");
  const chips = (id, list) => $(id).innerHTML = list.map(x => `<b>${esc(x)}</b>`).join("");
  chips("#facts", [c.contract, `${money(c.monthly_charges)} a month`, `${c.tenure_months} months`, c.internet_service === "No" ? "No internet" : `${c.internet_service} internet`]);
  const good = [[c.contract !== "Month-to-month", "Longer contract"], [c.payment_method?.includes("automatic"), "Pays automatically"], [c.tenure_months >= 24, "Loyal for 2+ years"], [c.tech_support === "Yes", "Has tech support"], [c.online_security === "Yes", "Has online security"], [c.multiple_lines === "Yes", "Has an extra line"]].filter(x => x[0]).map(x => x[1]);
  chips("#good", good.length ? good : ["Little is holding them yet"]);
  list($("#offers"), offers, x => `<b>${x === offers[0] ? "⭐ Best move: " : ""}${esc(x.offer)}</b><small>${HOW[x.offer] || ""}</small><small><b>Risk ${per(d.risk)}% → ${per(x.after)}%</b></small>`, move);
  if (offers.length) { move(offers[0]); mark($("#offers"), $("#offers").children[0]); }
  else { $("#offers").textContent = "No listed move lowers this risk. A personal call may help."; $("#effect").textContent = ""; }
  const t = c.tenure_months, at = t < 6 ? 0 : t < 24 ? 1 : 2, pos = Math.min(96, t < 6 ? t / 6 * 33 : t < 24 ? 33 + (t - 6) / 18 * 33 : 66 + (t - 24) / 48 * 34);
  const stages = [["👋 First hello", "0 to 5 months", "Call to welcome them and fix problems fast."], ["🤝 Settling in", "6 to 23 months", "Check that the plan still fits."], ["🏆 Loyal", "2 years or more", "Thank them with a reward."]];
  $("#jt").textContent = body.id ? `${d.name}’s journey so far` : "This person’s journey so far";
  $("#line").innerHTML = `<i style="width:${Math.max(3, pos)}%"></i><b style="left:${Math.min(88, Math.max(8, pos))}%">📍 ${t} month${t === 1 ? "" : "s"} with you</b>`;
  $("#road").innerHTML = stages.map((s, i) => `<div class="${i === at ? "now" : ""}"><b>${s[0]}</b><br>${s[1]}</div>`).join("");
  $("#advice").textContent = `Next step: ${stages[at][2]}${at < 2 ? ` ${(at ? 24 : 6) - t} months to the next milestone.` : ""}`;
  $("#out section").scrollIntoView();
}
let timer, latest = 0;
async function search() {
  const mine = ++latest;
  const res = await fetch("/biz/customers?" + new URLSearchParams({q: $("#q").value, plan: $("#plan").value, contract: $("#contract").value}));
  if (res.status === 401) return location.replace("business-login.html");
  if (!res.ok) return $("#found").textContent = "Could not search. Please refresh.";
  const {rows, total} = await res.json();
  if (mine !== latest) return;
  $("#list").innerHTML = rows.slice(0, 8).map(c => `<button class="tap" data-id="${c.id}"><span class="av">${esc(c.name[0])}</span><b>${esc(c.name)}</b><br>${c.cid}, ${esc(c.plan)}</button>`).join("");
  $("#found").textContent = `${total} found${total > 8 ? ", showing 8. Type to narrow down." : ""}`;
}
$("#choose").oninput = () => { document.querySelectorAll(".sel").forEach(x => x.classList.remove("sel")); clearTimeout(timer); timer = setTimeout(search, 300); };
$("#list").onclick = e => { const b = e.target.closest("[data-id]"); if (b) check({id: +b.dataset.id}); };
const YN = ["No", "Yes"];
const FIELDS = {gender: ["Gender", ["Female", "Male"]], senior_citizen: ["Aged 65 or more", YN], partner: ["Has a partner", YN], dependents: ["Has dependents", YN], tenure_months: ["Months with you"], monthly_charges: ["Monthly bill (₹)"], phone_service: ["Phone service", ["Yes", "No"]], multiple_lines: ["Extra phone line", YN], internet_service: ["Internet", ["Fiber optic", "DSL", "No"]], online_security: ["Online security", YN], online_backup: ["Online backup", YN], device_protection: ["Device protection", YN], tech_support: ["Tech support", YN], streaming_tv: ["Streaming TV", YN], streaming_movies: ["Streaming movies", YN], contract: ["Contract", ["Month-to-month", "One year", "Two year"]], paperless_billing: ["Paperless billing", YN], payment_method: ["Payment", ["Electronic check", "Mailed check", "Bank transfer (automatic)", "Credit card (automatic)"]]};
$("#manual").innerHTML = Object.entries(FIELDS).map(([k, [label, list]]) => `<label>${label}${list ? `<select name="${k}">${list.map(v => `<option>${v}</option>`).join("")}</select>` : `<input name="${k}" type="number" min="${k === "tenure_months" ? 0 : 1}" step="1" required>`}</label>`).join("") + `<button class="btn">Check this person</button>`;
$("#manual").onsubmit = e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  d.tenure_months = +d.tenure_months; d.monthly_charges = d.monthly_charges / 10;
  if (d.internet_service === "No") ["online_security", "online_backup", "device_protection", "tech_support", "streaming_tv", "streaming_movies"].forEach(k => d[k] = "No internet service");
  if (d.phone_service === "No") d.multiple_lines = "No phone service";
  check({details: d});
};
const tab = manual => { $("#manual").hidden = !manual; $("#choose").hidden = manual; $("#t1").classList.toggle("on", !manual); $("#t2").classList.toggle("on", manual); };
$("#t1").onclick = () => tab(false); $("#t2").onclick = () => tab(true);
async function mix() {
  const res = await fetch("/biz/dashboard");
  if (!res.ok) return;
  const all = (await res.json()).customers, n = fn => all.filter(fn).length;
  const groups = [["Customers", () => true], ["Month-to-month", c => c.contract === TERM[0]], ["Under 6 months", c => c.tenure_months < 6], ["Pay by hand", c => !c.payment_method.includes("automatic")]];
  $("#kpi").innerHTML = groups.map(([k, fn], i) => `<button data-g="${i}"><b>${n(fn)}</b>${k}<br><small>Check this group →</small></button>`).join("");
  $("#kpi").onclick = e => {
    const b = e.target.closest("[data-g]");
    if (!b) return;
    $("#kpi").querySelectorAll("button").forEach(x => x.classList.toggle("sel", x === b));
    const [label, fn] = groups[b.dataset.g], rows = all.filter(fn);
    ++latest; tab(false); $("#q").value = $("#plan").value = $("#contract").value = "";
    $("#list").innerHTML = rows.slice(0, 8).map(c => `<button class="tap" data-id="${c.id}"><span class="av">${esc(c.name[0])}</span><b>${esc(c.name)}</b><br>${c.cid}, ${esc(c.plan)}</button>`).join("");
    $("#found").textContent = `${label}: ${rows.length} found${rows.length > 8 ? ", showing 8. Search to find others" : ""}. Press a name to check them.`;
    $("#choose").scrollIntoView({block: "center"});
  };
  const stay = {"0–5 mo": n(c => c.tenure_months < 6), "6–23 mo": n(c => c.tenure_months >= 6 && c.tenure_months < 24), "2 yrs+": n(c => c.tenure_months >= 24)};
  const pay = count(all, c => c.payment_method.replace(" (automatic)", ""));
  $("#charts").innerHTML = `<figure class="wide3d"><h3>Plans and contracts</h3>${cube(all)}<p>${TERM.map(t => `<button class="tap" data-term="${t}">${t}</button>`).join(" ")}</p></figure><figure><h3>How long they have stayed</h3>${side(stay).replace("Age group", "Time with you")}</figure><figure><h3>How they pay</h3>${ring(pay)}</figure>`;
  const watch = new IntersectionObserver(l => l.forEach(x => x.isIntersecting && x.target.classList.add("see")), {threshold: .2});
  document.querySelectorAll("figure").forEach(x => watch.observe(x));
  const TERMS = {"Month-to-month": "They can leave in any month, so this group needs attention first.", "One year": "Committed for a year. Get in touch before renewal.", "Two year": "The longest commitment you offer."};
  $("#charts").onclick = e => {
    const hit = e.target.closest("[data-term],[data-v],[data-plan]");
    if (!hit) return;
    const plan = !hit.dataset.v && hit.dataset.plan;
    if (plan) return brief(plan, `${n(c => c.plan === plan)} of ${all.length} customers are on this plan.`);
    const t = hit.dataset.term;
    if (t) return brief(t, `${n(c => c.contract === t)} of ${all.length} customers. ${TERMS[t]}`);
    const text = hit.dataset.v, term = TERM.find(x => text.includes(x));
    brief(text.split(":")[0], `${text.split(": ")[1]} of ${all.length}. ${term ? TERMS[term] : hit.dataset.age ? "Time with you shows how settled they are." : /Credit|Bank/.test(text) ? "Automatic payment means fewer moments to rethink." : "Paying by hand gives a monthly moment to rethink."}`);
  };
}
async function first() {
  const res = await fetch("/biz/callfirst").catch(() => null);
  if (!res?.ok) return $("#atrisk").textContent = "Could not load this list. Please refresh.";
  const d = await res.json();
  $("#atrisk").textContent = d.high ? `${d.high} customer${d.high === 1 ? " is" : "s are"} at high risk, with ${money(d.bill)} in monthly bills.` : "No one is at high risk today. These are the closest.";
  $("#today").textContent = `📡 ${d.high} customer${d.high === 1 ? " needs" : "s need"} your attention today.`;
  $("#top").innerHTML = d.top.map((c, i) => `<button class="tap" data-id="${c.id}"><span class="av">${i + 1}</span><b>${esc(c.name)}</b><br>${per(c.risk)}% risk, ${money(c.bill)} a month<i class="rb" style="width:${per(c.risk)}%"></i></button>`).join("");
}
$("#top").onclick = e => { const b = e.target.closest("[data-id]"); if (b) check({id: +b.dataset.id}); };
$("#pop").onclick = e => { const r = $("#pop").getBoundingClientRect(); if (e.detail && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) $("#pop").close(); };
const rest = new IntersectionObserver(l => l.forEach(x => x.target.classList.toggle("off", !x.isIntersecting)));
document.querySelectorAll("section").forEach(x => rest.observe(x));
search(); mix(); first();
const id = +new URLSearchParams(location.search).get("id");
if (id) check({id});
