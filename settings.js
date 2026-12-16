(() => {
  "use strict";
  const api = window.StudioAppearance;
  if (!api) return;
  const state = api.read();
  const status = document.getElementById("settingsStatus");
  const save = (patch) => {
    Object.assign(state, patch);
    api.save(state);
    render();
    if (status) status.textContent = "Paramètres enregistrés automatiquement.";
  };
  function render() {
    document.querySelectorAll("[data-background]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.background) === Number(state.background))));
    document.querySelectorAll("[data-accent]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.accent.toLowerCase() === state.accent.toLowerCase())));
    document.getElementById("customAccent").value = state.accent;
    document.getElementById("darkTheme").setAttribute("aria-pressed", String(state.theme === "dark"));
    document.getElementById("lightTheme").setAttribute("aria-pressed", String(state.theme === "light"));
  }
  document.querySelectorAll("[data-background]").forEach(b => b.addEventListener("click", () => save({ background: Number(b.dataset.background) })));
  document.querySelectorAll("[data-accent]").forEach(b => b.addEventListener("click", () => save({ accent: b.dataset.accent })));
  document.getElementById("customAccent").addEventListener("input", e => save({ accent: e.target.value }));
  document.getElementById("darkTheme").addEventListener("click", () => save({ theme: "dark" }));
  document.getElementById("lightTheme").addEventListener("click", () => save({ theme: "light" }));
  document.getElementById("resetSettings").addEventListener("click", () => {
    Object.assign(state, api.defaults);
    api.save(state);
    render();
    if (status) status.textContent = "Les paramètres d'origine ont été restaurés.";
  });
  render();
})();