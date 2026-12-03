/* metier — painel de cargos
   Lê e grava a tabela public.metier_members no Supabase.
   O RLS do banco repete as permissões da interface. */

(function () {
  "use strict";

  const panel = document.getElementById("panel");
  if (!panel) return;

  const openButton = document.getElementById("openPanel");
  const closeButton = document.getElementById("panelClose");
  const signOutButton = document.getElementById("panelSignOut");
  const tabs = Array.from(panel.querySelectorAll("[data-panel-tab]"));
  const views = Array.from(panel.querySelectorAll("[data-panel-view]"));
  const form = document.getElementById("roleForm");
  const emailInput = document.getElementById("roleEmail");
  const roleSelect = document.getElementById("roleSelect");
  const ownerOption = document.getElementById("roleOwnerOption");
  const submitButton = document.getElementById("roleSubmit");
  const roleStatus = document.getElementById("roleStatus");
  const list = document.getElementById("roleList");
  const listStatus = document.getElementById("listStatus");
  const hint = document.getElementById("panelHint");
  const roleBadge = document.getElementById("panelRoleBadge");
  const tracker = document.getElementById("tracker");
  const trackerTab = document.getElementById("panelTabTracker");
  const trackerFrame = document.getElementById("trackerFrame");
  const trackerLoading = document.getElementById("trackerLoading");
  const trackerLoadingText = document.getElementById("trackerLoadingText");
  const trackerRetry = document.getElementById("trackerRetry");
  const trackerExternal = document.getElementById("trackerExternal");
  const trackerClose = document.getElementById("trackerClose");
  const lobbyTab = document.getElementById("panelTabLobby");
  const estimateTab = document.getElementById("panelTabEstimate");
  const studioTab = document.getElementById("panelTabStudio");
  const clientsTab = document.getElementById("panelTabClients");
  const ideasTab = document.getElementById("panelTabIdeas");

  const RANK = { "171": 3, adm: 2, membro: 1 };
  const VALID_ROLES = Object.keys(RANK);

  let context = null;
  let members = [];
  let activeTab = "set";
  let busy = false;
  let loadTicket = 0;
  let trayOpen = false;
  let trackerOpen = false;
  let trackerHideTimer = 0;
  let trackerLoadTimer = 0;
  let trackerWakeToken = 0;
  let trackerHealthSeen = false;

  const normalize = (email) => String(email || "").trim().toLowerCase();
  const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const selfEmail = () => (context && context.email) || "";
  const canManage = () => Boolean(context && (context.role === "171" || context.role === "adm"));
  const canGrantOwner = () => Boolean(context && context.role === "171");
  const grantableRoles = () => (canGrantOwner() ? ["membro", "adm", "171"] : ["membro", "adm"]);

  const canEditMember = (member) => {
    if (!canManage() || !member) return false;
    if (normalize(member.email) === selfEmail()) return false;
    if (context.role === "171") return true;
    return member.role !== "171";
  };

  const describeError = (error) => {
    if (!error) return "";
    if (error.code === "PGRST205" || error.status === 404) {
      return "banco de cargos ainda não configurado. rode o SQL de cargos no Supabase.";
    }
    if (error.code === "42501" || error.status === 403) {
      return "seu cargo não permite essa alteração.";
    }
    if (error.status === 401) {
      return "sessão expirada. saia e entre de novo.";
    }
    if (error.code === "23514") {
      return "cargo inválido.";
    }
    if (error.code === "P0001" && /last 171/i.test(error.message || "")) {
      return "o último 171 não pode ser rebaixado.";
    }
    return error.message || "não foi possível concluir agora.";
  };

  const setStatus = (node, message) => {
    if (node) node.textContent = message || "";
  };

  const setBusy = (active) => {
    busy = active;
    if (submitButton) {
      submitButton.disabled = active;
      submitButton.textContent = active ? "aplicando..." : "aplicar cargo";
    }
  };

  const setTab = (name) => {
    if (name === "set" && !canManage()) name = "members";
    activeTab = name;
    tabs.forEach((tab) => {
      const isSet = tab.dataset.panelTab === "set";
      tab.hidden = isSet && !canManage();
      const selected = tab.dataset.panelTab === name;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
    });
    views.forEach((view) => {
      view.hidden = view.dataset.panelView !== name;
    });
  };

  const syncPermissions = () => {
    const manage = canManage();
    if (roleBadge) {
      const nextRole = context && context.role ? context.role : "";
      roleBadge.textContent = nextRole || "—";
      if (nextRole) roleBadge.dataset.role = nextRole;
      else delete roleBadge.dataset.role;
    }
    if (ownerOption) ownerOption.hidden = !canGrantOwner();
    if (!canGrantOwner() && roleSelect && roleSelect.value === "171") {
      roleSelect.value = "membro";
    }
    if (hint) {
      if (!context || !context.role) {
        hint.textContent = "";
      } else if (context.role === "171") {
        hint.textContent = "Como 171, você pode definir membro, adm ou 171 para qualquer e-mail.";
      } else if (context.role === "adm") {
        hint.textContent = "Como adm, você pode definir membro ou adm. Só o 171 pode definir 171.";
      } else {
        hint.textContent = "Seu cargo é membro. Você pode ver a lista, mas não pode setar cargos.";
      }
    }
    if (!manage) setTab("members");
    else setTab(activeTab);
  };

  const sortMembers = (rows) => rows.slice().sort((a, b) => {
    const rank = (RANK[b.role] || 0) - (RANK[a.role] || 0);
    if (rank !== 0) return rank;
    return normalize(a.email).localeCompare(normalize(b.email));
  });

  const renderMembers = () => {
    if (!list) return;
    list.replaceChildren();

    if (!members.length) {
      const empty = document.createElement("li");
      empty.className = "panel__empty";
      empty.textContent = "Nenhum membro registrado ainda.";
      list.append(empty);
      return;
    }

    members.forEach((member) => {
      const row = document.createElement("li");
      row.className = "panel__row";

      const identity = document.createElement("div");
      identity.className = "panel__identity";

      const email = document.createElement("span");
      email.className = "panel__email";
      email.textContent = member.email;
      identity.append(email);

      if (normalize(member.email) === selfEmail()) {
        const self = document.createElement("span");
        self.className = "panel__self";
        self.textContent = "você";
        identity.append(self);
      }

      row.append(identity);

      let select = null;

      if (canEditMember(member)) {
        const wrap = document.createElement("span");
        wrap.className = "panel__row-control";

        select = document.createElement("select");
        select.className = "panel__row-select";
        select.setAttribute("aria-label", `Cargo de ${member.email}`);

        grantableRoles().forEach((role) => {
          const option = document.createElement("option");
          option.value = role;
          option.textContent = role;
          select.append(option);
        });

        select.value = member.role;
        wrap.append(select);
        row.append(wrap);
      } else {
        const role = document.createElement("span");
        role.className = `panel__role panel__role--${member.role}`;
        role.textContent = member.role;
        if (context && context.role === "adm" && member.role === "171") {
          role.title = "só o 171 pode alterar outro 171";
        }
        row.append(role);
      }

      list.append(row);

      // O listener entra depois do select no DOM e com o valor inicial já
      // definido; assim a montagem da lista não dispara "change" sozinha.
      if (select) {
        select.addEventListener("change", () => {
          updateMemberRole(member.email, select.value, select);
        });
      }
    });
  };

  const showSetup = () => {
    if (!list) return;
    list.replaceChildren();
    const item = document.createElement("li");
    item.className = "panel__empty panel__empty--setup";

    const title = document.createElement("strong");
    title.textContent = "Banco de cargos ainda não configurado.";
    const text = document.createElement("span");
    text.textContent = "Rode metier-supabase-cargos.sql no SQL Editor do Supabase para ativar os cargos e a lista de membros.";
    item.append(title, text);
    list.append(item);
  };

  const loadMembers = async () => {
    if (!context || !context.client) {
      setStatus(listStatus, "login indisponível agora.");
      return;
    }

    const ticket = ++loadTicket;
    setStatus(listStatus, "carregando...");
    if (list) list.setAttribute("aria-busy", "true");

    const { data, error } = await context.client
      .from("metier_members")
      .select("email, role, updated_at")
      .order("email", { ascending: true });

    if (ticket !== loadTicket) return;
    if (list) list.removeAttribute("aria-busy");

    if (error) {
      members = [];
      showSetup();
      setStatus(listStatus, describeError(error));
      return;
    }

    members = sortMembers((data || []).filter((row) => VALID_ROLES.includes(row.role)));
    renderMembers();
    setStatus(listStatus, "");
  };

  const applyRole = async (email, role) => {
    return context.client
      .from("metier_members")
      .upsert(
        { email, role, updated_by: selfEmail() },
        { onConflict: "email" }
      );
  };

  const checkTarget = (email, role) => {
    if (!canManage()) return "seu cargo não permite setar cargos.";
    if (!canGrantOwner() && role === "171") return "só o cargo 171 pode definir outro 171.";
    if (normalize(email) === selfEmail()) return "você não pode alterar o próprio cargo.";
    const existing = members.find((member) => normalize(member.email) === normalize(email));
    if (context.role === "adm" && existing && existing.role === "171") {
      return "só o cargo 171 pode alterar outro 171.";
    }
    return "";
  };

  const updateMemberRole = async (email, role, select) => {
    if (busy) {
      loadMembers();
      return;
    }

    const problem = checkTarget(email, role);
    if (problem) {
      setStatus(listStatus, problem);
      loadMembers();
      return;
    }

    busy = true;
    if (select) select.disabled = true;
    setStatus(listStatus, "");

    const { error } = await applyRole(normalize(email), role);

    busy = false;
    if (select) select.disabled = false;

    if (error) {
      setStatus(listStatus, describeError(error));
      await loadMembers();
      return;
    }

    setStatus(listStatus, `${email} agora é ${role}.`);
    await loadMembers();
  };

  const focusTray = () => {
    window.setTimeout(() => {
      if (canManage() && activeTab === "set" && emailInput) {
        emailInput.focus({ preventScroll: true });
      } else if (closeButton) {
        closeButton.focus({ preventScroll: true });
      }
    }, 70);
  };

  const lobbyIsOpen = () =>
    Boolean(window.MetierLobby && window.MetierLobby.isOpen && window.MetierLobby.isOpen());

  const estimateIsOpen = () =>
    Boolean(window.MetierEstimate && window.MetierEstimate.isOpen && window.MetierEstimate.isOpen());

  const studioIsOpen = () =>
    Boolean(window.MetierStudio && window.MetierStudio.isOpen && window.MetierStudio.isOpen());

  const clientsIsOpen = () =>
    Boolean(window.MetierClients && window.MetierClients.isOpen && window.MetierClients.isOpen());

  const ideasIsOpen = () =>
    Boolean(window.MetierIdeas && window.MetierIdeas.isOpen && window.MetierIdeas.isOpen());

  const clearLobbyTab = () => {
    if (!lobbyTab) return;
    lobbyTab.classList.remove("is-active");
    lobbyTab.setAttribute("aria-selected", "false");
  };

  const clearEstimateTab = () => {
    if (!estimateTab) return;
    estimateTab.classList.remove("is-active");
    estimateTab.setAttribute("aria-selected", "false");
  };

  const clearStudioTab = () => {
    if (!studioTab) return;
    studioTab.classList.remove("is-active");
    studioTab.setAttribute("aria-selected", "false");
  };

  const clearClientsTab = () => {
    if (!clientsTab) return;
    clientsTab.classList.remove("is-active");
    clientsTab.setAttribute("aria-selected", "false");
  };

  const clearIdeasTab = () => {
    if (!ideasTab) return;
    ideasTab.classList.remove("is-active");
    ideasTab.setAttribute("aria-selected", "false");
  };

  const dismissLobby = () => {
    clearLobbyTab();
    if (lobbyIsOpen()) {
      window.MetierLobby.close({ silent: true, immediate: true });
    }
  };

  const dismissEstimate = () => {
    clearEstimateTab();
    if (estimateIsOpen()) {
      window.MetierEstimate.close({ silent: true, immediate: true });
    }
  };

  const dismissStudio = () => {
    clearStudioTab();
    if (studioIsOpen()) {
      window.MetierStudio.close({ silent: true, immediate: true });
    }
  };

  const dismissClients = () => {
    clearClientsTab();
    if (clientsIsOpen()) {
      window.MetierClients.close({ silent: true, immediate: true });
    }
  };

  const dismissIdeas = () => {
    clearIdeasTab();
    if (ideasIsOpen()) {
      window.MetierIdeas.close({ silent: true, immediate: true });
    }
  };

  const clearRailSelection = () => {
    tabs.forEach((tab) => {
      tab.classList.remove("is-active");
      tab.setAttribute("aria-selected", "false");
    });
    if (trackerTab) {
      trackerTab.classList.remove("is-active");
      trackerTab.setAttribute("aria-selected", "false");
    }
    clearLobbyTab();
    clearEstimateTab();
    clearStudioTab();
    clearClientsTab();
    clearIdeasTab();
  };

  const openLobby = () => {
    if (!context || !context.role || !lobbyTab || !window.MetierLobby) return;
    if (lobbyIsOpen()) {
      window.MetierLobby.close();
      return;
    }

    dismissEstimate();
    dismissStudio();
    dismissClients();
    dismissIdeas();
    if (trackerOpen) closeTracker({ immediate: true, restoreFocus: false });
    if (trayOpen) collapseTray({ restoreFocus: false });

    panel.hidden = false;
    clearRailSelection();
    lobbyTab.classList.add("is-active");
    lobbyTab.setAttribute("aria-selected", "true");
    window.MetierLobby.open();
  };

  const openEstimate = () => {
    if (!context || !context.role || !estimateTab || !window.MetierEstimate) return;
    if (estimateIsOpen()) {
      window.MetierEstimate.close();
      return;
    }

    dismissLobby();
    dismissStudio();
    dismissClients();
    dismissIdeas();
    if (trackerOpen) closeTracker({ immediate: true, restoreFocus: false });
    if (trayOpen) collapseTray({ restoreFocus: false });

    clearRailSelection();
    estimateTab.classList.add("is-active");
    estimateTab.setAttribute("aria-selected", "true");
    window.MetierEstimate.open();
  };

  const openStudio = () => {
    if (!context || !context.role || !studioTab || !window.MetierStudio) return;
    if (studioIsOpen()) {
      window.MetierStudio.close();
      return;
    }

    dismissLobby();
    dismissEstimate();
    dismissClients();
    dismissIdeas();
    if (trackerOpen) closeTracker({ immediate: true, restoreFocus: false });
    if (trayOpen) collapseTray({ restoreFocus: false });

    clearRailSelection();
    studioTab.classList.add("is-active");
    studioTab.setAttribute("aria-selected", "true");
    window.MetierStudio.open();
  };

  const openClients = () => {
    if (!context || !context.role || !clientsTab || !window.MetierClients) return;
    if (clientsIsOpen()) {
      window.MetierClients.close();
      return;
    }

    dismissLobby();
    dismissEstimate();
    dismissStudio();
    dismissIdeas();
    if (trackerOpen) closeTracker({ immediate: true, restoreFocus: false });
    if (trayOpen) collapseTray({ restoreFocus: false });

    clearRailSelection();
    clientsTab.classList.add("is-active");
    clientsTab.setAttribute("aria-selected", "true");
    window.MetierClients.open();
  };

  const openIdeas = () => {
    if (!context || !context.role || !ideasTab || !window.MetierIdeas) return;
    if (ideasIsOpen()) {
      window.MetierIdeas.close();
      return;
    }

    dismissLobby();
    dismissEstimate();
    dismissStudio();
    dismissClients();
    if (trackerOpen) closeTracker({ immediate: true, restoreFocus: false });
    if (trayOpen) collapseTray({ restoreFocus: false });

    clearRailSelection();
    ideasTab.classList.add("is-active");
    ideasTab.setAttribute("aria-selected", "true");
    window.MetierIdeas.open();
  };

  const openTray = (options = {}) => {
    if (!context || !context.role) return;
    dismissLobby();
    dismissEstimate();
    dismissStudio();
    dismissClients();
    dismissIdeas();
    if (trackerOpen) closeTracker({ immediate: true, restoreFocus: false });
    const wasOpen = trayOpen && panel.classList.contains("is-open");

    panel.hidden = false;

    if (!wasOpen) {
      setStatus(roleStatus, "");
      setStatus(listStatus, "");
      syncPermissions();
      loadMembers();
      void panel.offsetWidth;
      panel.classList.add("is-open");
      trayOpen = true;
    }

    if (options.focus) focusTray();
  };

  const collapseTray = (options = {}) => {
    if (!trayOpen) return;
    trayOpen = false;
    panel.classList.remove("is-open");
    if (options.restoreFocus !== false) {
      const current = tabs.find(
        (tab) => !tab.hidden && tab.dataset.panelTab === activeTab
      );
      const fallback = tabs.find((tab) => !tab.hidden);
      const target = current || fallback;
      if (target) target.focus({ preventScroll: true });
    }
  };

  const trackerUrl = () => {
    if (!tracker) return "";
    const host = location.hostname;
    const isLocal = !host || host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
    const raw = isLocal ? tracker.dataset.localUrl : tracker.dataset.url;
    try {
      return new URL(raw || "", location.href).href;
    } catch (error) {
      return raw || "";
    }
  };

  const setTrackerLoading = (message, isError, showRetry = false) => {
    if (!trackerLoading) return;
    trackerLoading.hidden = false;
    trackerLoading.classList.toggle("is-error", Boolean(isError));
    if (trackerRetry) trackerRetry.hidden = !showRetry;
    if (trackerLoadingText && message) trackerLoadingText.textContent = message;
  };

  const trackerHealthUrl = () => {
    const base = trackerUrl();
    if (!base) return "";
    try {
      const url = new URL("api/health", base);
      url.searchParams.set("wake", String(Date.now()));
      return url.href;
    } catch (error) {
      return "";
    }
  };

  const trackerIconUrl = () => {
    const base = trackerUrl();
    if (!base) return "";
    try {
      const url = new URL("favicon.svg", base);
      url.searchParams.set("wake", String(Date.now()));
      return url.href;
    } catch (error) {
      return "";
    }
  };

  const fetchTrackerHealth = async () => {
    const url = trackerHealthUrl();
    if (!url) return false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(url, {
        cache: "no-store",
        mode: "cors",
        signal: controller.signal
      });
      if (!response.ok) return false;
      const data = await response.json();
      return Boolean(data && data.ok);
    } catch (error) {
      return false;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const probeTrackerIcon = () => new Promise((resolve) => {
    const url = trackerIconUrl();
    if (!url) {
      resolve(false);
      return;
    }
    const image = new Image();
    let settled = false;
    const finish = (ready) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(ready);
    };
    const timer = window.setTimeout(() => finish(false), 6000);
    image.onload = () => finish(image.naturalWidth > 0);
    image.onerror = () => finish(false);
    image.src = url;
  });

  const trackerReady = async () => {
    if (await fetchTrackerHealth()) {
      trackerHealthSeen = true;
      return true;
    }
    if (trackerHealthSeen) return false;
    return probeTrackerIcon();
  };

  const loadTrackerFrame = () => {
    if (!trackerFrame) return;
    const url = trackerUrl();
    if (!url) {
      setTrackerLoading("tracker indisponível · abra em nova aba", true, true);
      return;
    }
    setTrackerLoading("carregando tracker...", false, false);
    trackerFrame.dataset.loaded = "";
    const separator = url.includes("?") ? "&" : "?";
    trackerFrame.src = `${url}${separator}wake=${Date.now()}`;
    window.clearTimeout(trackerLoadTimer);
    trackerLoadTimer = window.setTimeout(() => {
      if (trackerFrame.dataset.loaded !== "1") {
        setTrackerLoading("tracker não respondeu · tente de novo", true, true);
      }
    }, 20000);
  };

  const wakeTracker = async () => {
    if (!trackerFrame) return;
    const token = ++trackerWakeToken;
    const started = Date.now();
    window.clearTimeout(trackerLoadTimer);
    setTrackerLoading("acordando o tracker...", false, false);
    while (token === trackerWakeToken && trackerOpen) {
      if (await trackerReady()) {
        if (token !== trackerWakeToken) return;
        loadTrackerFrame();
        return;
      }
      if (token !== trackerWakeToken) return;
      const elapsed = Math.round((Date.now() - started) / 1000);
      if (elapsed >= 100) {
        setTrackerLoading("o tracker não acordou · tente de novo ou abra em nova aba", true, true);
        return;
      }
      setTrackerLoading(
        elapsed < 8 ? "acordando o tracker..." : `acordando o tracker · ${elapsed}s`,
        false,
        false
      );
      await new Promise((resolve) => window.setTimeout(resolve, 2500));
    }
  };

  const openTracker = () => {
    if (!context || !context.role || !tracker) return;
    if (trackerOpen) {
      if (trackerClose) trackerClose.focus({ preventScroll: true });
      return;
    }

    dismissLobby();
    dismissEstimate();
    dismissStudio();
    dismissClients();
    dismissIdeas();
    if (trayOpen) collapseTray({ restoreFocus: false });
    window.clearTimeout(trackerHideTimer);

    tracker.hidden = false;

    if (trackerTab) {
      tabs.forEach((tab) => {
        tab.classList.remove("is-active");
        tab.setAttribute("aria-selected", "false");
      });
      trackerTab.classList.add("is-active");
      trackerTab.setAttribute("aria-selected", "true");
    }

    void tracker.offsetWidth;
    tracker.classList.add("is-open");
    trackerOpen = true;

    const url = trackerUrl();
    if (trackerExternal) trackerExternal.href = url;

    if (trackerFrame) {
      const loaded = trackerFrame.dataset.loaded === "1";
      if (!loaded) {
        wakeTracker();
      } else if (trackerLoading) {
        trackerLoading.hidden = true;
        if (trackerRetry) trackerRetry.hidden = true;
      }
    }

    window.setTimeout(() => {
      if (trackerClose) trackerClose.focus({ preventScroll: true });
    }, 90);
  };

  const closeTracker = (options = {}) => {
    if (!trackerOpen || !tracker) return;
    trackerOpen = false;
    trackerWakeToken += 1;
    window.clearTimeout(trackerHideTimer);
    window.clearTimeout(trackerLoadTimer);
    tracker.classList.remove("is-open");

    if (options.immediate) {
      tracker.hidden = true;
    } else {
      trackerHideTimer = window.setTimeout(() => {
        tracker.hidden = true;
      }, 420);
    }

    if (trackerTab) {
      trackerTab.classList.remove("is-active");
      trackerTab.setAttribute("aria-selected", "false");
    }

    setTab(activeTab);

    if (options.restoreFocus !== false && trackerTab) {
      trackerTab.focus({ preventScroll: true });
    }
  };

  if (trackerFrame) {
    trackerFrame.addEventListener("load", () => {
      if (!trackerFrame.getAttribute("src")) return;
      window.clearTimeout(trackerLoadTimer);
      trackerFrame.dataset.loaded = "1";
      if (trackerLoading) trackerLoading.hidden = true;
      if (trackerRetry) trackerRetry.hidden = true;
    });
  }

  if (trackerRetry) {
    trackerRetry.addEventListener("click", () => {
      if (!trackerOpen) return;
      wakeTracker();
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;

    const email = normalize(emailInput.value);
    const role = roleSelect.value;

    if (!validEmail(email)) {
      setStatus(roleStatus, "digite um e-mail válido.");
      emailInput.focus();
      return;
    }

    const problem = checkTarget(email, role);
    if (problem) {
      setStatus(roleStatus, problem);
      return;
    }

    setBusy(true);
    setStatus(roleStatus, "");
    const { error } = await applyRole(email, role);
    setBusy(false);

    if (error) {
      setStatus(roleStatus, describeError(error));
      return;
    }

    emailInput.value = "";
    setStatus(roleStatus, `${email} agora é ${role}.`);
    await loadMembers();
  });

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      if (tab.hidden) return;
      const wasOpen = trayOpen && panel.classList.contains("is-open");
      setTab(tab.dataset.panelTab);
      openTray();
      if (tab.dataset.panelTab === "members" && wasOpen) loadMembers();
    });
  });

  if (lobbyTab) lobbyTab.addEventListener("click", openLobby);
  if (trackerTab) trackerTab.addEventListener("click", () => openTracker());
  if (estimateTab) estimateTab.addEventListener("click", openEstimate);
  if (studioTab) studioTab.addEventListener("click", openStudio);
  if (clientsTab) clientsTab.addEventListener("click", openClients);
  if (ideasTab) ideasTab.addEventListener("click", openIdeas);

  if (openButton) openButton.addEventListener("click", () => openLobby());

  if (signOutButton) {
    signOutButton.addEventListener("click", async () => {
      if (signOutButton.disabled) return;
      signOutButton.disabled = true;
      const done =
        window.MetierAuth && typeof window.MetierAuth.signOut === "function"
          ? await window.MetierAuth.signOut()
          : false;
      signOutButton.disabled = false;
      if (!done) setStatus(roleStatus, "não foi possível sair agora.");
    });
  }
  if (closeButton) closeButton.addEventListener("click", () => collapseTray());
  if (trackerClose) trackerClose.addEventListener("click", () => closeTracker());

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (lobbyIsOpen()) {
      event.preventDefault();
      window.MetierLobby.close();
      return;
    }
    if (estimateIsOpen()) {
      event.preventDefault();
      window.MetierEstimate.close();
      return;
    }
    if (studioIsOpen()) {
      event.preventDefault();
      window.MetierStudio.close();
      return;
    }
    if (clientsIsOpen()) {
      event.preventDefault();
      window.MetierClients.close();
      return;
    }
    if (ideasIsOpen()) {
      event.preventDefault();
      window.MetierIdeas.close();
      return;
    }
    if (trackerOpen) {
      event.preventDefault();
      closeTracker();
      return;
    }
    if (trayOpen) collapseTray();
  });

  window.MetierPanel = {
    setContext(next) {
      const hadContext = Boolean(context && context.role);
      const previousRole = context && context.role;
      context = next && next.role ? {
        client: next.client || null,
        session: next.session || null,
        email: normalize(next.email),
        role: VALID_ROLES.includes(next.role) ? next.role : "membro",
        source: next.source || "table",
      } : null;

      document.body.classList.toggle("is-member", Boolean(context));

      if (!context) {
        closeTracker({ immediate: true, restoreFocus: false });
        dismissLobby();
        dismissEstimate();
        dismissStudio();
        dismissClients();
        dismissIdeas();
        trayOpen = false;
        panel.hidden = true;
        panel.classList.remove("is-open");
        syncPermissions();
        return;
      }

      syncPermissions();

      if (!hadContext) {
        activeTab = canManage() ? "set" : "members";
        setTab(activeTab);
        openLobby();
        return;
      }

      if (previousRole !== context.role) {
        setStatus(roleStatus, "");
        setTab(activeTab);
      }

      if (trayOpen) loadMembers();
    },
    setRole(role) {
      if (!context || !VALID_ROLES.includes(role)) return;
      context.role = role;
      syncPermissions();
      if (trayOpen) loadMembers();
    },
    lobbyClosed(options) {
      clearLobbyTab();
      if (context && context.role) {
        setTab(activeTab);
        // Fechar o lobby pelo usuário abre o painel de verdade (setar/membros)
        // em vez de deixar só o rail sem conteúdo. Fechamentos programáticos
        // (silent) continuam sem abrir a gaveta.
        if (options && options.focus) openTray();
      }
      if (options && options.focus && lobbyTab) {
        lobbyTab.focus({ preventScroll: true });
      }
    },
    estimateClosed(options) {
      clearEstimateTab();
      if (context && context.role) setTab(activeTab);
      if (options && options.focus && estimateTab) {
        estimateTab.focus({ preventScroll: true });
      }
    },
    studioClosed(options) {
      clearStudioTab();
      if (context && context.role) setTab(activeTab);
      if (options && options.focus && studioTab) {
        studioTab.focus({ preventScroll: true });
      }
    },
    clientsClosed(options) {
      clearClientsTab();
      if (context && context.role) setTab(activeTab);
      if (options && options.focus && clientsTab) {
        clientsTab.focus({ preventScroll: true });
      }
    },
    ideasClosed(options) {
      clearIdeasTab();
      if (context && context.role) setTab(activeTab);
      if (options && options.focus && ideasTab) {
        ideasTab.focus({ preventScroll: true });
      }
    },
    close() {
      collapseTray();
    },
  };
})();
