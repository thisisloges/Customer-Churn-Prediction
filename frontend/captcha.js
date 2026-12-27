(() => {
  const form = document.querySelector("input[type=password]")?.form;
  if (!form) return;
  const box = document.createElement("div");
  box.style.margin = "6px 0 0";
  (form.querySelector("button[type=submit], button:not([type])") || form.lastElementChild).before(box);
  let widget;
  window.captchaReady = async () => {
    const {key} = await (await fetch("/captcha-key")).json();
    widget = turnstile.render(box, {sitekey: key});
  };
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=captchaReady";
  script.onerror = () => box.textContent = "The human check could not load. Check your internet and refresh.";
  document.head.append(script);
  const send = window.fetch;
  window.fetch = async (url, options = {}) => {
    const guarded = options.method === "POST" && /\/(auth\/login|biz\/login|portal\/signup)$/.test(url);
    if (!guarded) return send(url, options);
    const token = widget === undefined ? "" : turnstile.getResponse(widget) || "";
    try {
      return await send(url, {...options, headers: {...options.headers, "X-Captcha": token}});
    } finally {
      if (widget !== undefined) turnstile.reset(widget); // each token works only once
    }
  };
})();
