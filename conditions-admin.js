/* Contenus publics et administration de Studio Mes Outils.
   Compatible avec la table site_content : id BOOLEAN + colonnes texte séparées. */
(() => {
  "use strict";

  const ADMIN_USER_ID = "2ff5330e-77ef-44cb-8f5f-56a29cbb4ff6";
  const $ = id => document.getElementById(id);
  const fields = {
    intro: "editIntro",
    conditions: "editConditions",
    privacy: "editPrivacy",
    news: "editNews",
    upcoming: "editUpcoming"
  };
  const columns = "intro,conditions,privacy,news,upcoming";
  const defaults = {
    intro: "Retrouve ici les informations de Studio Mes Outils, les nouveautés de la version actuelle et les prochaines évolutions.",
    conditions: "Bienvenue sur Studio Mes Outils. Les outils sont proposés pour faciliter certaines tâches du quotidien. Tu es responsable de l'utilisation que tu en fais et des décisions prises à partir de leurs résultats. Vérifie les informations importantes avant de t'y fier.",
    privacy: "Les informations saisies dans les outils peuvent être conservées dans le stockage local de ton navigateur. Si tu utilises les fonctions de compte ou de synchronisation, certaines données peuvent être transmises et enregistrées dans le projet Supabase associé au site, selon les fonctions utilisées. Évite de saisir des informations confidentielles ou sensibles dans les outils.",
    news: "La version actuelle comprend un accueil modernisé, une boîte à outils avec des pages indépendantes, ainsi que plusieurs outils : calculatrice, chronomètre et minuteur, générateur aléatoire, bloc-notes, convertisseur, générateur de couleurs, mots de passe, QR codes, liste de tâches, agenda, compteur de texte et lancer de dés.\n\nLes préférences d'apparence permettent de choisir un arrière-plan, une couleur d'accentuation et un thème clair ou sombre.",
    upcoming: "Les prochaines évolutions seront annoncées ici au fur et à mesure de leur préparation."
  };

  let client = null;
  let user = null;
  let currentContent = { ...defaults };

  const setText = (id, value) => {
    const node = $(id);
    if (node) node.textContent = value == null ? "" : String(value);
  };
  const status = message => {
    const node = $("adminStatus");
    if (node) node.textContent = message;
  };
  const publicStatus = message => {
    const node = $("publicStatus");
    if (node) node.textContent = message;
  };
  const showPublic = data => {
    currentContent = { ...defaults, ...(data || {}) };
    setText("pageIntro", currentContent.intro);
    setText("publicConditions", currentContent.conditions);
    setText("publicPrivacy", currentContent.privacy);
    setText("publicNews", currentContent.news);
    setText("publicUpcoming", currentContent.upcoming);
  };

  async function loadPublic() {
    if (!client) return;
    const { data, error } = await client
      .from("site_content")
      .select(columns)
      .eq("id", true)
      .maybeSingle();
    if (error) {
      showPublic(defaults);
      publicStatus("Impossible de charger les textes enregistrés : " + error.message);
      return;
    }
    showPublic(data || defaults);
  }

  function showEditor(allowed) {
    const login = $("loginArea");
    const editor = $("editorArea");
    const setup = $("setupArea");
    if (login) login.hidden = !!user;
    if (editor) editor.hidden = !allowed;
    if (setup) setup.hidden = !user || allowed;
    if (user) setText("adminIdentity", user.email || user.id);
  }

  async function checkUser(nextUser) {
    user = nextUser;
    const adminUiExists = !!$("adminLogin");
    if (!adminUiExists) return;

    const allowed = !!user && user.id === ADMIN_USER_ID;
    showEditor(allowed);
    if (!user) {
      status("Non connecté");
      return;
    }
    if (!allowed) {
      setText("adminUserId", user.id);
      status("Compte connecté, mais non autorisé à modifier cette page.");
      return;
    }

    status("Chargement des textes…");
    const { data, error } = await client
      .from("site_content")
      .select(columns)
      .eq("id", true)
      .maybeSingle();
    if (error) {
      status("Erreur de lecture : " + error.message);
      return;
    }
    const content = { ...defaults, ...(data || {}) };
    currentContent = content;
    for (const [key, id] of Object.entries(fields)) {
      const input = $(id);
      if (input) input.value = content[key] || "";
    }
    status("Tu peux modifier les textes des deux pages puis enregistrer.");
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const panel = $("adminPanel");
    const toggle = $("toggleAdmin");
    if (toggle && panel) {
      toggle.addEventListener("click", () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
        if (!panel.hidden) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      if (window.location.hash === "#administration") {
        panel.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    if (!window.supabase || !window.STUDIO_SUPABASE_URL || !window.STUDIO_SUPABASE_ANON_KEY) {
      showPublic(defaults);
      publicStatus("Supabase n'est pas configuré. Les textes par défaut sont affichés.");
      return;
    }

    client = window.supabase.createClient(
      window.STUDIO_SUPABASE_URL,
      window.STUDIO_SUPABASE_ANON_KEY
    );
    await loadPublic();

    // La page Nouveautés ne contient pas le panneau d'administration : elle ne fait que lire les contenus.
    if (!$("adminLogin")) return;

    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) status("Impossible de vérifier la session : " + sessionError.message);
    await checkUser(sessionData?.session?.user || null);

    client.auth.onAuthStateChange((_event, session) => {
      // Différer légèrement le contrôle pour ne pas bloquer le callback Supabase.
      Promise.resolve().then(() => checkUser(session?.user || null));
    });

    const loginForm = $("adminLogin");
    if (loginForm) loginForm.addEventListener("submit", async event => {
      event.preventDefault();
      status("Connexion…");
      const { error } = await client.auth.signInWithPassword({
        email: $("adminEmail").value.trim(),
        password: $("adminPassword").value
      });
      if (error) {
        status("Connexion impossible : " + error.message);
        return;
      }
      const { data } = await client.auth.getUser();
      await checkUser(data.user);
    });

    const copyButton = $("copyAdminId");
    if (copyButton) copyButton.addEventListener("click", async () => {
      if (!user) return;
      try {
        await navigator.clipboard.writeText(user.id);
        status("Identifiant copié.");
      } catch (_) {
        status("Sélectionne et copie l'identifiant affiché.");
      }
    });

    const saveButton = $("saveContent");
    if (saveButton) saveButton.addEventListener("click", async () => {
      if (!user || user.id !== ADMIN_USER_ID) {
        status("Enregistrement refusé : compte administrateur non autorisé.");
        return;
      }
      const content = {};
      for (const [key, id] of Object.entries(fields)) {
        const input = $(id);
        content[key] = input ? input.value.trim() : (currentContent[key] || "");
      }

      status("Enregistrement…");
      const row = { ...content, updated_at: new Date().toISOString(), updated_by: user.id };
      const { data: existing, error: lookupError } = await client
        .from("site_content")
        .select("id")
        .eq("id", true)
        .maybeSingle();
      if (lookupError) {
        status("Erreur de vérification : " + lookupError.message);
        return;
      }

      const result = existing
        ? await client.from("site_content").update(row).eq("id", true)
        : await client.from("site_content").insert({ id: true, ...row });
      if (result.error) {
        status("Erreur d'enregistrement : " + result.error.message);
        return;
      }

      showPublic(content);
      status("Modifications enregistrées. Les deux pages sont mises à jour.");
    });

    const logoutButton = $("logoutAdmin");
    if (logoutButton) logoutButton.addEventListener("click", async () => {
      const { error } = await client.auth.signOut();
      if (error) status(error.message);
      else {
        await checkUser(null);
        status("Déconnecté.");
      }
    });
  });
})();
