fetch("/portal/offers").then(r => r.ok ? r.json() : []).then(offers => {
  if (!offers.length) return;
  const box = document.createElement("section");
  box.className = "card";
  box.setAttribute("role", "status");
  box.style.cssText = "border-left:8px solid #ffc43d;margin-bottom:20px";
  box.innerHTML = "<h2>\ud83c\udf81 A thank-you offer for you</h2><ul></ul><small>Write to connect.loges@gmail.com to use it.</small>";
  offers.forEach(text => box.querySelector("ul").appendChild(document.createElement("li")).textContent = text);
  document.querySelector("main").prepend(box);
});
