(() => {
  try { if (localStorage.getItem("cookies-ok")) return; } catch {}
  const bar = document.createElement("div");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Cookie notice");
  bar.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:50;max-width:620px;margin:auto;display:flex;gap:14px;align-items:center;padding:14px 18px;background:#101a3d;color:#fff8e8;border:2px solid #ffc43d;border-radius:8px 24px;font-size:14px";
  bar.innerHTML = '<span>🍪 We use one essential cookie to keep you logged in. No advertising or tracking cookies.</span><button style="padding:8px 18px;border:0;border-radius:20px;background:#ffc43d;color:#101a3d;font-weight:700;cursor:pointer">OK</button>';
  bar.querySelector("button").onclick = () => { try { localStorage.setItem("cookies-ok", "1"); } catch {} bar.remove(); };
  document.body.append(bar);
})();
