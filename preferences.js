(() => {
  "use strict";
  const KEY = "studio-appearance-v1";
  const defaults = { background: 8, accent: "#9078ff", theme: "dark" };
  const read = () => {
    try { return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; }
    catch (_) { return { ...defaults }; }
  };
  const apply = (settings) => {
    const s = { ...defaults, ...settings };
    document.documentElement.dataset.theme = s.theme === "light" ? "light" : "dark";
    document.documentElement.style.setProperty("--accent", s.accent);
    document.documentElement.style.setProperty("--purple", s.accent);
    document.documentElement.style.setProperty("--background-image", `url("assets/backgrounds/fond-${String(s.background).padStart(2,"0")}.webp")`);
    document.documentElement.dataset.background = String(s.background);
  };
  const save = (settings) => {
    localStorage.setItem(KEY, JSON.stringify(settings));
    apply(settings);
  };
  const current = read();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => apply(current), { once: true });
  } else apply(current);
  window.StudioAppearance = { read, save, apply, defaults };
})();