const $ = s => document.querySelector(s);
const colors = ["#1b2440", "#c9a45c", "#2e6471", "#5d79a8"];
const views = {
  service: ["Where a monthly bill goes", [["Base plan", 50], ["Streaming", 10], ["Security", 5], ["Extra line", 5]], "Data used (GB)", [62, 74, 68, 86, 81, 92], "GB used"],
  business: ["Connections by service", [["Fibre", 52], ["DSL", 30], ["Phone only", 18]], "Active connections", [310, 334, 352, 371, 398, 420], "connections"]
};
const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function show(name) {
  const [t1, parts, t2, values, unit] = views[name];
  const total = parts.reduce((sum, p) => sum + p[1], 0);
  let start = 0;
  $("#t1").textContent = t1;
  $("#t2").textContent = t2;
  $("#donut").innerHTML = '<svg viewBox="0 0 42 42" role="img" aria-label="' + t1 + '">' + parts.map((p, i) => {
    const size = p[1] / total * 100;
    const ring = `<circle cx="21" cy="21" r="15.915" stroke="${colors[i]}" stroke-dasharray="${size} ${100 - size}" stroke-dashoffset="${-start}"/>`;
    start += size;
    return ring;
  }).join("") + "</svg>";
  $("#legend").innerHTML = parts.map((p, i) => `<li><i style="background:${colors[i]}"></i>${p[0]} ${Math.round(p[1] / total * 100)}%</li>`).join("");
  const top = Math.max(...values);
  $("#bars").innerHTML = values.map((v, i) => `<button style="height:${v / top * 100}%" data-t="${months[i]}: ${v} ${unit}"><span>${v}</span><span>${months[i]}</span></button>`).join("");
  $("#pick").textContent = "Select a bar to read it.";
}
$("#bars").onclick = e => { const bar = e.target.closest("button"); if (bar) $("#pick").textContent = bar.dataset.t; };
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tabs button").forEach(x => x.setAttribute("aria-pressed", x === b));
  show(b.dataset.v);
});
const about = [
  ["See what you have", "Your plan, add-ons and monthly charges sit together, so you know what you pay for.", "See which plans and services your subscribers use, in one list."],
  ["Visual clarity", "Charts show where your money goes without reading a long statement.", "Spot the most popular services and plan types quickly."],
  ["Direct feedback", "Rate your service and send a comment from your account.", "Feedback from your own customers is collected against your company."]
];
document.querySelectorAll(".cards button[data-a]").forEach(b => b.onclick = () => {
  const [title, customer, business] = about[b.dataset.a];
  const box = $("#info");
  box.querySelector("h3").textContent = title;
  const p = box.querySelectorAll("p");
  p[0].textContent = customer;
  p[1].textContent = business;
  box.querySelector(".art").innerHTML = [35, 55, 45, 75].map(h => `<i style="height:${h}px"></i>`).join("");
  box.showModal();
});
show("service");
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => {
  $("#go h3").textContent = b.dataset.go;
  $("#go").showModal();
});
