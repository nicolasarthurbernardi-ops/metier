/* metier — lobby
   A primeira porta do painel: palavras da casa, arquivo em preto e branco
   e o chat interno dos membros. O chat fica no navegador e, com sessão
   ativa, sincroniza entre todos pelo Supabase (chave "lobby:chat"). */

(function () {
  "use strict";

  const root = document.getElementById("lobby");
  if (!root) return;

  const closeButton = document.getElementById("lobbyClose");
  const nameNode = document.getElementById("lobbyName");
  const roleNode = document.getElementById("lobbyRole");
  const dateNode = document.getElementById("lobbyDate");
  const quoteNode = document.getElementById("lobbyQuote");
  const countNode = document.getElementById("lobbyQuoteCount");
  const nextButton = document.getElementById("lobbyQuoteNext");
  const langButtons = Array.from(root.querySelectorAll("[data-lobby-lang]"));
  const chatList = document.getElementById("lobbyChatList");
  const chatForm = document.getElementById("lobbyChatForm");
  const chatInput = document.getElementById("lobbyChatInput");
  const chatSend = document.getElementById("lobbyChatSend");
  const chatNote = document.getElementById("lobbyChatNote");
  const renameOpen = document.getElementById("lobbyRenameOpen");
  const aliasForm = document.getElementById("lobbyAliasForm");
  const aliasInput = document.getElementById("lobbyAliasInput");
  const aliasCancel = document.getElementById("lobbyAliasCancel");

  if (!quoteNode || !chatList || !chatForm || !chatInput || !chatSend) return;

  const CHAT_STORAGE = "metier.lobby.chat.v1";
  const NAME_STORAGE = "metier.lobby.name.v1";
  const ALIAS_STORAGE = "metier.lobby.aliases.v1";
  const CLOUD_KEY = "lobby:chat";
  const MAX_MESSAGES = 180;
  const MAX_TEXT = 600;
  const POLL_MS = 6500;
  const QUOTE_MS = 9000;

  const QUOTES = {
    pt: [
      "A elegância começa onde a pressa termina.",
      "O detalhe é a assinatura de quem não aceita o quase.",
      "Fazemos devagar o que queremos que dure.",
      "A casa não corre. A casa compõe."
    ],
    fr: [
      "L’élégance commence là où la hâte s’arrête.",
      "Le détail est la signature de ceux qui refusent le presque.",
      "Nous faisons lentement ce que nous voulons voir durer.",
      "La maison ne court pas. Elle compose."
    ],
    it: [
      "L’eleganza comincia dove finisce la fretta.",
      "Il dettaglio è la firma di chi non accetta il quasi.",
      "Facciamo lentamente ciò che vogliamo duri.",
      "La casa non corre. La casa compone."
    ]
  };

  const VALID_ROLES = ["171", "adm", "membro"];
  const timeFormat = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
  });
  const dayFormat = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit"
  });
  const dateFormat = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long"
  });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let language = "pt";
  let quoteIndex = 0;
  let quoteTimer = 0;
  let closeTimer = 0;
  let closeToken = 0;
  let pollTimer = 0;
  let messages = [];
  let pushBusy = false;
  let pushQueued = false;
  let pendingPush = false;
  let alias = readAlias();
  let aliases = readAliases();

  const normalize = (value) => String(value || "").trim().toLowerCase();

  function readAlias() {
    try {
      return String(window.localStorage.getItem(NAME_STORAGE) || "").trim().slice(0, 28);
    } catch (error) {
      return "";
    }
  }

  const saveAlias = (value) => {
    alias = String(value || "").trim().slice(0, 28);
    try {
      if (alias) window.localStorage.setItem(NAME_STORAGE, alias);
      else window.localStorage.removeItem(NAME_STORAGE);
    } catch (error) {}
  };

  function readAliases() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(ALIAS_STORAGE) || "{}");
      return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    } catch (error) {
      return {};
    }
  }

  const saveAliases = () => {
    try {
      window.localStorage.setItem(ALIAS_STORAGE, JSON.stringify(aliases));
    } catch (error) {}
  };

  const mergeAliases = (incoming) => {
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return false;
    const me = identity();
    let changed = false;
    Object.keys(incoming).slice(0, 120).forEach((rawEmail) => {
      const email = normalize(rawEmail).slice(0, 140);
      if (!email || email === me.email) return;
      const name = String(incoming[rawEmail] || "").trim().slice(0, 48);
      if (!name || aliases[email] === name) return;
      aliases[email] = name;
      changed = true;
    });
    if (changed) saveAliases();
    return changed;
  };

  const session = () => {
    if (window.MetierAuth && typeof window.MetierAuth.session === "function") {
      return window.MetierAuth.session();
    }
    return null;
  };

  const identity = () => {
    const current = session();
    const user = current && current.user;
    const meta = (user && user.user_metadata) || {};
    const cloudEmail =
      window.MetierCloud && typeof window.MetierCloud.email === "function"
        ? window.MetierCloud.email()
        : "";
    const email = normalize((user && user.email) || cloudEmail);
    const googleName = String(meta.full_name || meta.name || meta.user_name || "").trim();
    const fallback = email ? email.split("@")[0] : "membro";
    const chosen = (alias || googleName || fallback).trim();
    const first = chosen.split(/\s+/)[0] || "membro";
    const role =
      window.MetierAuth && typeof window.MetierAuth.role === "function"
        ? window.MetierAuth.role()
        : "";

    return {
      email,
      fullName: chosen,
      first,
      role: VALID_ROLES.includes(role) ? role : ""
    };
  };

  const dateLabel = () => {
    const label = dateFormat.format(new Date());
    return label.charAt(0).toUpperCase() + label.slice(1);
  };

  const applyIdentity = () => {
    const me = identity();
    if (nameNode) nameNode.textContent = me.first;
    if (roleNode) roleNode.textContent = me.role ? `cargo · ${me.role}` : "private house";
    if (dateNode) dateNode.textContent = dateLabel();
    if (renameOpen) renameOpen.textContent = alias ? "trocar nome" : "nome na casa";
  };

  const rememberAlias = () => {
    const me = identity();
    if (!me.email || !me.fullName) return;
    if (aliases[me.email] === me.fullName) return;
    aliases[me.email] = me.fullName;
    saveAliases();
    if (cloudEnabled()) void pushChat();
  };

  const openAliasForm = () => {
    if (!aliasForm || !aliasInput) return;
    aliasInput.value = alias;
    aliasForm.hidden = false;
    window.setTimeout(() => aliasInput.focus({ preventScroll: true }), 30);
  };

  const closeAliasForm = () => {
    if (!aliasForm) return;
    aliasForm.hidden = true;
    if (renameOpen) renameOpen.focus({ preventScroll: true });
  };

  if (renameOpen) renameOpen.addEventListener("click", openAliasForm);

  if (aliasCancel) aliasCancel.addEventListener("click", closeAliasForm);

  if (aliasForm && aliasInput) {
    aliasForm.addEventListener("submit", (event) => {
      event.preventDefault();
      saveAlias(aliasInput.value);
      applyIdentity();
      rememberAlias();
      renderChat();
      closeAliasForm();
    });
  }

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !aliasForm || aliasForm.hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      closeAliasForm();
    },
    true
  );

  /* ——— palavras da casa ————————————————————————— */

  const renderQuote = (animate) => {
    const list = QUOTES[language] || QUOTES.pt;
    quoteIndex = ((quoteIndex % list.length) + list.length) % list.length;

    quoteNode.textContent = list[quoteIndex];
    if (countNode) {
      countNode.textContent = `${String(quoteIndex + 1).padStart(2, "0")} / ${String(
        list.length
      ).padStart(2, "0")}`;
    }

    langButtons.forEach((button) => {
      const active = button.dataset.lobbyLang === language;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (animate) {
      quoteNode.classList.remove("is-in");
      void quoteNode.offsetWidth;
      quoteNode.classList.add("is-in");
    }
  };

  const queueQuote = () => {
    window.clearTimeout(quoteTimer);
    if (reducedMotion.matches) return;
    quoteTimer = window.setTimeout(() => {
      quoteIndex += 1;
      renderQuote(true);
      queueQuote();
    }, QUOTE_MS);
  };

  const stopQuote = () => {
    window.clearTimeout(quoteTimer);
    quoteTimer = 0;
  };

  langButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const next = button.dataset.lobbyLang;
      if (!QUOTES[next]) return;
      language = next;
      quoteIndex = 0;
      renderQuote(true);
      queueQuote();
    });
  });

  if (nextButton) {
    nextButton.addEventListener("click", () => {
      quoteIndex += 1;
      renderQuote(true);
      queueQuote();
    });
  }

  /* ——— chat da casa ————————————————————————————— */

  const safeMessage = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const text = String(raw.text || "").trim().slice(0, MAX_TEXT);
    if (!text) return null;

    const at = Number(raw.at) || Date.now();
    const email = normalize(raw.email).slice(0, 140);
    const fallback = email ? email.split("@")[0] : "membro";
    const name = String(raw.name || fallback).trim().slice(0, 48) || fallback;
    const role = VALID_ROLES.includes(raw.role) ? raw.role : "";
    const id = String(raw.id || `${at}-${Math.random().toString(36).slice(2, 9)}`).slice(0, 90);

    return { id, email, name, role, text, at };
  };

  const readLocal = () => {
    try {
      const raw = JSON.parse(window.localStorage.getItem(CHAT_STORAGE) || "[]");
      return Array.isArray(raw) ? raw.map(safeMessage).filter(Boolean) : [];
    } catch (error) {
      return [];
    }
  };

  const saveLocal = () => {
    try {
      window.localStorage.setItem(CHAT_STORAGE, JSON.stringify(messages));
    } catch (error) {}
  };

  const mergeMessages = (incoming) => {
    const map = new Map();
    messages.concat(incoming).forEach((raw) => {
      const message = safeMessage(raw);
      if (!message) return;
      const existing = map.get(message.id);
      if (!existing || message.at >= existing.at) map.set(message.id, message);
    });

    messages = Array.from(map.values())
      .sort((a, b) => a.at - b.at)
      .slice(-MAX_MESSAGES);
  };

  const cloudEnabled = () =>
    Boolean(
      window.MetierCloud &&
        typeof window.MetierCloud.enabled === "function" &&
        window.MetierCloud.enabled()
    );

  const setChatNote = (message) => {
    if (chatNote) chatNote.textContent = message;
  };

  const formatWhen = (at) => {
    const date = new Date(at);
    if (Number.isNaN(date.getTime())) return "";
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    return sameDay ? timeFormat.format(date) : `${dayFormat.format(date)} · ${timeFormat.format(date)}`;
  };

  const renderChat = (options = {}) => {
    const nearBottom =
      chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight < 90;

    chatList.replaceChildren();

    if (!messages.length) {
      const empty = document.createElement("p");
      empty.className = "lobby__chat-empty";
      empty.textContent = "a casa está em silêncio. comece a conversa.";
      chatList.append(empty);
      return;
    }

    const me = identity();

    messages.forEach((message) => {
      const item = document.createElement("article");
      item.className = "lobby__msg";
      const self = Boolean(me.email && message.email === me.email);
      if (self) item.classList.add("is-self");
      const displayName = aliases[message.email] || message.name;

      const avatar = document.createElement("span");
      avatar.className = "lobby__msg-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = (displayName.charAt(0) || "?").toUpperCase();

      const body = document.createElement("div");
      body.className = "lobby__msg-body";

      const head = document.createElement("div");
      head.className = "lobby__msg-head";

      const name = document.createElement("span");
      name.className = "lobby__msg-name";
      name.textContent = self ? "você" : displayName.split(/\s+/)[0];
      name.title = [displayName, message.email].filter(Boolean).join(" · ");

      head.append(name);

      if (message.role) {
        const role = document.createElement("span");
        role.className = "lobby__msg-role";
        role.textContent = message.role;
        head.append(role);
      }

      const time = document.createElement("time");
      time.className = "lobby__msg-time";
      time.dateTime = new Date(message.at).toISOString();
      time.textContent = formatWhen(message.at);
      head.append(time);

      const text = document.createElement("p");
      text.className = "lobby__msg-text";
      text.textContent = message.text;

      body.append(head, text);
      item.append(avatar, body);
      chatList.append(item);
    });

    if (options.force || nearBottom) {
      chatList.scrollTop = chatList.scrollHeight;
    }
  };

  const pullChat = async (options = {}) => {
    if (!cloudEnabled()) {
      if (!options.quiet) setChatNote("salvo neste navegador · sem nuvem agora.");
      return;
    }

    try {
      const response = await window.MetierCloud.pull(CLOUD_KEY);
      if (!response.ok) {
        if (!options.quiet) setChatNote("salvo neste navegador · nuvem indisponível.");
        return;
      }

      if (!response.row) {
        if (pendingPush) {
          void pushChat();
        } else {
          setChatNote("a conversa fica entre os membros da casa.");
        }
        return;
      }

      const payload = response.row.payload;
      const remote = payload && Array.isArray(payload.messages) ? payload.messages : [];
      const aliasesChanged = mergeAliases(payload && payload.aliases);
      if (!remote.length) {
        if (aliasesChanged) renderChat();
        return;
      }

      const before = messages.length;
      mergeMessages(remote);

      if (messages.length !== before || aliasesChanged || !options.quiet) {
        saveLocal();
        renderChat();
      }

      setChatNote("sincronizado entre membros.");
    } catch (error) {
      if (!options.quiet) setChatNote("salvo neste navegador · sem conexão.");
    }
  };

  const pushChat = async () => {
    if (!cloudEnabled()) {
      pendingPush = true;
      setChatNote("salvo neste navegador · sem nuvem agora.");
      return;
    }

    if (pushBusy) {
      pushQueued = true;
      return;
    }

    pushBusy = true;
    pendingPush = false;

    const me = identity();
    if (me.email && me.fullName && aliases[me.email] !== me.fullName) {
      aliases[me.email] = me.fullName;
      saveAliases();
    }

    try {
      // Puxa o que chegou desde a última leitura e envia a conversa unida.
      try {
        const latest = await window.MetierCloud.pull(CLOUD_KEY);
        if (latest.ok && latest.row && latest.row.payload) {
          const payload = latest.row.payload;
          mergeAliases(payload.aliases);
          const remote = Array.isArray(payload.messages) ? payload.messages : [];
          if (remote.length) {
            mergeMessages(remote);
            saveLocal();
            renderChat();
          }
        }
      } catch (error) {}

      const response = await window.MetierCloud.push(CLOUD_KEY, {
        messages,
        aliases,
        updatedAt: Date.now()
      });

      if (response.ok) {
        setChatNote("sincronizado entre membros.");
      } else {
        pendingPush = true;
        setChatNote("salvo neste navegador · sem nuvem agora.");
      }
    } catch (error) {
      pendingPush = true;
      setChatNote("salvo neste navegador · sem conexão.");
    } finally {
      pushBusy = false;
      if (pushQueued) {
        pushQueued = false;
        void pushChat();
      }
    }
  };

  const schedulePoll = () => {
    window.clearTimeout(pollTimer);
    if (!isOpen()) return;
    pollTimer = window.setTimeout(async () => {
      await pullChat({ quiet: true });
      if (pendingPush) void pushChat();
      schedulePoll();
    }, POLL_MS);
  };

  const stopPoll = () => {
    window.clearTimeout(pollTimer);
    pollTimer = 0;
  };

  const sendMessage = () => {
    const text = String(chatInput.value || "").trim().slice(0, MAX_TEXT);
    if (!text) return;

    const me = identity();
    const message = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      email: me.email,
      name: me.fullName,
      role: me.role,
      text,
      at: Date.now()
    };

    messages = messages.concat(message).slice(-MAX_MESSAGES);
    saveLocal();
    renderChat({ force: true });

    chatInput.value = "";
    chatSend.disabled = true;
    autoGrow();

    setChatNote(cloudEnabled() ? "enviando para a casa..." : "salvo neste navegador.");
    void pushChat();
  };

  const autoGrow = () => {
    chatInput.style.height = "auto";
    chatInput.style.height = `${Math.min(112, Math.max(38, chatInput.scrollHeight))}px`;
  };

  chatInput.addEventListener("input", () => {
    chatSend.disabled = !String(chatInput.value || "").trim();
    autoGrow();
  });

  chatInput.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    chatForm.requestSubmit();
  });

  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage();
  });

  /* ——— abrir e fechar ——————————————————————————— */

  const isOpen = () => root.classList.contains("is-open");

  const open = () => {
    window.clearTimeout(closeTimer);
    closeToken += 1;

    if (aliasForm) aliasForm.hidden = true;
    applyIdentity();
    messages = readLocal();
    renderChat({ force: true });
    renderQuote(false);
    setChatNote(cloudEnabled() ? "sincronizando..." : "salvo neste navegador.");

    if (isOpen()) {
      if (closeButton) closeButton.focus({ preventScroll: true });
      return;
    }

    if (root.hidden) {
      root.hidden = false;
      void root.offsetWidth;
    }

    document.body.classList.add("is-lobby-open");
    root.classList.add("is-open");
    queueQuote();
    schedulePoll();
    void pullChat({ quiet: false });

    window.setTimeout(() => {
      if (!isOpen()) return;
      chatList.scrollTop = chatList.scrollHeight;
      if (closeButton) closeButton.focus({ preventScroll: true });
    }, 140);
  };

  const close = (options = {}) => {
    if (root.hidden) return;

    stopPoll();
    stopQuote();
    root.classList.remove("is-open");

    const finish = (focus) => {
      root.hidden = true;
      if (aliasForm) aliasForm.hidden = true;
      document.body.classList.remove("is-lobby-open");
      if (window.MetierPanel && typeof window.MetierPanel.lobbyClosed === "function") {
        window.MetierPanel.lobbyClosed({ focus });
      }
    };

    if (options.immediate) {
      window.clearTimeout(closeTimer);
      closeToken += 1;
      finish(false);
      return;
    }

    const token = ++closeToken;
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      if (token !== closeToken) return;
      finish(!options.silent);
    }, 360);
  };

  if (closeButton) closeButton.addEventListener("click", () => close());

  if (window.MetierCloud && typeof window.MetierCloud.onChange === "function") {
    window.MetierCloud.onChange(() => {
      if (isOpen()) {
        void pullChat({ quiet: false });
        if (pendingPush) void pushChat();
      }
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && isOpen()) {
      void pullChat({ quiet: true });
      if (pendingPush) void pushChat();
    }
  });

  window.MetierLobby = { open, close, isOpen };

  messages = readLocal();
  renderQuote(false);
  applyIdentity();
})();
