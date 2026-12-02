/* metier — google sign-in
   The anon key below is public by design; access control would belong on a server. */

(function () {
  "use strict";

  const SUPABASE_URL = "https://vgwpggbtiimreynjfwsz.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnd3BnZ2J0aWltcmV5bmpmd3N6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNjEyNDIsImV4cCI6MjExMTczNzI0Mn0.lmI6k03BcRDKuHieqIEhu92JqdMgexM0Kkj38IXPmEM";

  const auth = document.getElementById("auth");
  const button = document.getElementById("authButton");
  const label = document.getElementById("authLabel");
  const avatar = document.getElementById("authAvatar");
  const menu = document.getElementById("authMenu");
  const nameNode = document.getElementById("authName");
  const emailNode = document.getElementById("authEmail");
  const signOutButton = document.getElementById("authSignOut");
  const statusNode = document.getElementById("authStatus");
  const roleNode = document.getElementById("authRole");
  const openPanelButton = document.getElementById("openPanel");
  const gateOutButton = document.getElementById("memberGateSignOut");

  if (!auth || !button || !label || !avatar || !menu || !nameNode || !emailNode || !signOutButton) {
    return;
  }

  let client = null;
  let session = null;
  let role = null;
  let roleSource = "none";
  let menuOpen = false;
  let busy = false;

  const setStatus = (message) => {
    if (statusNode) statusNode.textContent = message || "";
  };

  const fullNameOf = (user) => {
    if (!user) return "";
    const meta = user.user_metadata || {};
    const raw = meta.full_name || meta.name || meta.user_name || "";
    const name = String(raw).trim();
    if (name) return name;
    return user.email ? String(user.email).split("@")[0] : "conta";
  };

  const firstNameOf = (user) => fullNameOf(user).split(/\s+/)[0] || "conta";

  const avatarUrlOf = (user) => {
    if (!user) return "";
    const meta = user.user_metadata || {};
    const raw = String(meta.avatar_url || meta.picture || "").trim();
    return /^https:\/\//i.test(raw) ? raw : "";
  };

  const initialOf = (user) => {
    const name = fullNameOf(user).trim();
    return (name.charAt(0) || "?").toUpperCase();
  };

  const setMenu = (open) => {
    menuOpen = Boolean(open && session);
    menu.hidden = !menuOpen;
    if (session) {
      button.setAttribute("aria-expanded", menuOpen ? "true" : "false");
    } else {
      button.removeAttribute("aria-expanded");
    }
  };

  let accessCheck = 0;

  const VALID_ROLES = ["171", "adm", "membro"];

  const clearChecking = () => {
    document.documentElement.classList.remove("is-checking");
  };

  const updateRoleUI = () => {
    const user = session && session.user;
    if (roleNode) {
      roleNode.textContent = user ? (role ? `cargo · ${role}` : "") : "";
      roleNode.hidden = !user || !role;
    }
    if (openPanelButton) {
      openPanelButton.hidden = !user || !role;
    }
  };

  const setPanelContext = () => {
    const user = session && session.user;
    const next =
      user && role
        ? {
            client,
            session,
            email: user.email,
            role,
            source: roleSource,
          }
        : null;

    if (window.MetierPanel && typeof window.MetierPanel.setContext === "function") {
      window.MetierPanel.setContext(next);
    }

    // Mantém a sincronização alinhada à mesma sessão do painel.
    if (window.MetierCloud && typeof window.MetierCloud.setContext === "function") {
      window.MetierCloud.setContext(
        next ? { client, email: next.email, role: next.role } : null
      );
    }
  };

  const staticMember = async (email) => {
    if (typeof window.MetierIsMember !== "function") return false;
    try {
      return await window.MetierIsMember(email);
    } catch (error) {
      return false;
    }
  };

  const resolveRole = async (email) => {
    const normalized = String(email || "").trim().toLowerCase();
    if (!normalized) return { role: null, source: "none" };

    // O e-mail de bootstrap em members.js é o dono da casa. Ele continua
    // 171 mesmo se a tabela ainda não existir ou estiver indisponível.
    const bootstrap = await staticMember(normalized);
    if (bootstrap) return { role: "171", source: "owner" };

    if (!client) return { role: null, source: "none" };

    const { data, error } = await client
      .from("metier_members")
      .select("role")
      .eq("email", normalized)
      .maybeSingle();

    if (!error) {
      if (data && VALID_ROLES.includes(data.role)) {
        return { role: data.role, source: "table" };
      }
      return { role: null, source: "table" };
    }

    // Tabela ainda não criada: o dono já entrou pelo bootstrap acima.
    if (error.code === "PGRST205" || error.status === 404) {
      return { role: null, source: "none", error };
    }

    return { role: null, source: "error", error };
  };

  const syncAccess = async (user) => {
    const check = ++accessCheck;
    const email = user && user.email;

    if (!email) {
      role = null;
      roleSource = "none";
      document.documentElement.classList.remove("is-denied");
      clearChecking();
      updateRoleUI();
      setPanelContext();
      return;
    }

    const result = await resolveRole(email);
    if (check !== accessCheck) return;

    role = result.role;
    roleSource = result.source;
    const denied = !role;
    document.documentElement.classList.toggle("is-denied", denied);
    clearChecking();
    updateRoleUI();
    setPanelContext();

    if (denied) {
      setMenu(false);
      setStatus("");
      if (window.MetierSound && typeof window.MetierSound.pause === "function") {
        window.MetierSound.pause();
      }
      if (gateOutButton) gateOutButton.focus({ preventScroll: true });
    }
  };

  const clearStoredSession = () => {
    try {
      Object.keys(localStorage)
        .filter((key) => key.indexOf("sb-") === 0 && key.slice(-11) === "-auth-token")
        .forEach((key) => localStorage.removeItem(key));
    } catch (error) {}
  };

  const render = () => {
    const user = session && session.user;
    if (!user) {
      role = null;
      roleSource = "none";
    }

    avatar.replaceChildren();
    if (user) {
      const picture = avatarUrlOf(user);
      if (picture) {
        const image = document.createElement("img");
        image.src = picture;
        image.alt = "";
        image.referrerPolicy = "no-referrer";
        image.decoding = "async";
        avatar.append(image);
      } else {
        avatar.textContent = initialOf(user);
      }
      avatar.hidden = false;
      label.textContent = firstNameOf(user);
      button.setAttribute("aria-haspopup", "menu");
      button.setAttribute("aria-expanded", menuOpen ? "true" : "false");
      button.setAttribute(
        "aria-label",
        `conta de ${fullNameOf(user)} — abrir menu`
      );
      nameNode.textContent = fullNameOf(user);
      emailNode.textContent = user.email || "";
      emailNode.hidden = !user.email;
      setStatus("");
    } else {
      avatar.hidden = true;
      label.textContent = busy ? "abrindo..." : "entrar";
      button.removeAttribute("aria-haspopup");
      button.removeAttribute("aria-expanded");
      button.setAttribute("aria-label", "entrar com google");
      nameNode.textContent = "";
      emailNode.textContent = "";
      emailNode.hidden = true;
      setMenu(false);
    }
    button.disabled = busy;
    updateRoleUI();
    syncAccess(user);
  };

  const start = async () => {
    if (!(window.supabase && typeof window.supabase.createClient === "function")) {
      clearChecking();
      setStatus("login indisponível agora");
      button.addEventListener("click", () => setStatus("login indisponível agora"));
      return;
    }

    try {
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    } catch (error) {
      clearChecking();
      setStatus("login indisponível agora");
      button.addEventListener("click", () => setStatus("login indisponível agora"));
      return;
    }

    try {
      const { data } = await client.auth.getSession();
      session = (data && data.session) || null;
    } catch (error) {
      session = null;
    }
    render();

    client.auth.onAuthStateChange((_event, nextSession) => {
      session = nextSession || null;
      if (!session) setMenu(false);
      render();
    });
  };

  window.MetierAuth = {
    client: () => client,
    session: () => session,
    role: () => role,
    source: () => roleSource,
    setRole(nextRole) {
      if (!VALID_ROLES.includes(nextRole)) return;
      role = nextRole;
      updateRoleUI();
      setPanelContext();
    },
    refresh() {
      if (session) syncAccess(session.user);
    },
    async signOut() {
      if (busy) return false;
      busy = true;
      try {
        if (client) await client.auth.signOut();
      } catch (error) {}
      clearStoredSession();
      session = null;
      setMenu(false);
      render();
      busy = false;
      return true;
    },
  };

  button.addEventListener("click", async () => {
    setStatus("");
    if (session) {
      setMenu(!menuOpen);
      return;
    }
    if (!client || busy) return;

    busy = true;
    render();
    const redirectTo = `${location.origin}${location.pathname.replace(/\/index\.html$/, "/")}`;
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        // Abre direto o seletor de contas do Google em vez do formulário de e-mail.
        queryParams: { prompt: "select_account" },
      },
    });

    if (error) {
      busy = false;
      render();
      setStatus("não foi possível abrir o google. tente de novo.");
    }
  });

  signOutButton.addEventListener("click", async () => {
    if (!client || busy) return;
    busy = true;
    signOutButton.disabled = true;
    signOutButton.textContent = "saindo...";
    const { error } = await client.auth.signOut();
    signOutButton.disabled = false;
    signOutButton.textContent = "sair da conta";
    busy = false;

    if (error) {
      setStatus("não foi possível sair agora.");
      render();
      return;
    }

    session = null;
    setMenu(false);
    render();
  });

  if (openPanelButton) {
    openPanelButton.addEventListener("click", () => setMenu(false));
  }

  if (gateOutButton) {
    gateOutButton.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      gateOutButton.disabled = true;
      const originalLabel = gateOutButton.textContent;
      gateOutButton.textContent = "saindo...";

      try {
        if (client) await client.auth.signOut();
      } catch (error) {}

      clearStoredSession();
      session = null;
      setMenu(false);
      document.documentElement.classList.remove("is-denied");
      clearChecking();
      busy = false;
      gateOutButton.disabled = false;
      gateOutButton.textContent = originalLabel;
      render();
      button.focus({ preventScroll: true });
    });
  }

  document.addEventListener("pointerdown", (event) => {
    if (menuOpen && !auth.contains(event.target)) setMenu(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuOpen) {
      setMenu(false);
      button.focus({ preventScroll: true });
    }
  });

  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(location.search);
  const redirectError =
    hashParams.get("error_description") || queryParams.get("error_description");
  if (redirectError) setStatus("login não concluído");

  start();
})();
