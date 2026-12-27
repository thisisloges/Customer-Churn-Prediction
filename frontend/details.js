const $ = id => document.getElementById(id);
const form = $("details"), steps = [...form.querySelectorAll("section")];
const PRICE = { Basic: 500, Standard: 750, Premium: 950, streaming_tv: 100, streaming_movies: 100 };
let step = 0;

async function api(url, body) {
  const res = await fetch(url, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (res.status === 401) location.href = "customer-login.html";
  if (!res.ok) throw new Error("Could not save. Please check your details and try again.");
  return res.json();
}

function show() {
  steps.forEach((s, i) => s.hidden = i !== step);
  form.querySelectorAll(".bars i").forEach((bar, i) => bar.classList.toggle("on", i <= step));
  $("count").textContent = `Step ${step + 1} of ${steps.length}`;
  $("why").textContent = steps[step].dataset.why;
  $("back").style.visibility = step ? "visible" : "hidden";
  $("next").textContent = step === steps.length - 1 ? "See my account" : "Next";
  $("totalbox").hidden = step === 0;
  $("error").textContent = "";
}

function total() {
  const data = new FormData(form);
  let sum = PRICE[data.get("plan")] || 0;
  data.getAll("addons").forEach(name => sum += PRICE[name] || 50);
  if (data.get("multiple_lines") === "Yes") sum += 50;
  $("sum").textContent = "₹" + sum.toLocaleString("en-IN");
}

form.addEventListener("change", e => {
  if (e.target.name === "dependents") {
    const yes = e.target.value === "Yes";
    $("countbox").hidden = !yes;
    form.dependents_count.disabled = !yes; // a disabled box is not checked or sent
    if (yes) form.dependents_count.focus();
  }
  total();
  $("error").textContent = "";
});
$("back").onclick = () => { step--; show(); };
// Enter and the Next button both come here
form.addEventListener("submit", async e => {
  e.preventDefault();
  const wrong = [...steps[step].querySelectorAll("input")].find(input => !input.checkValidity());
  if (wrong) {
    $("error").textContent = wrong.name === "age" ? "Enter an age from 18 to 110." : wrong.name === "dependents_count" ? "Enter a number from 1 to 10." : "Please answer every question on this step.";
    wrong.focus();
    return;
  }
  if (step < steps.length - 1) { step++; show(); scrollTo(0, 0); return; }
  const data = new FormData(form), body = Object.fromEntries(data);
  Object.assign(body, { age: Number(body.age), dependents_count: Number(body.dependents_count || 0), addons: data.getAll("addons"), consent: $("consent").checked });
  $("next").disabled = true;
  try {
    await api("/portal/profile", body);
    location.href = "customer.html";
  } catch (err) {
    $("error").textContent = err.message;
    $("next").disabled = false;
  }
});

// The pop-up cannot be skipped
$("ask").addEventListener("cancel", e => e.preventDefault());
$("ask").addEventListener("close", () => {
  if (!$("consent").checked) return $("ask").showModal();
  form.hidden = false;
  form.age.focus();
});
$("out").onclick = async e => { e.preventDefault(); await api("/auth/logout?portal=customer", {}); location.href = "/"; };

api("/portal/profile").then(me => {
  if (me.complete) return location.replace("customer.html");
  $("who").textContent = ", " + me.name.split(" ")[0];
  show();
  $("ask").showModal();
});
