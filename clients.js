/* metier — clientes
   Cadastro local de empresas clientes: contato, compra, site e serviços.
   Os dados ficam no localStorage deste navegador; nada é enviado. */

(function () {
  "use strict";

  const root = document.getElementById("clients");
  if (!root) return;

  const closeButton = document.getElementById("clientsClose");
  const countNode = document.getElementById("clientsCount");
  const form = document.getElementById("clientForm");
  const modeNode = document.getElementById("clientFormMode");
  const cancelButton = document.getElementById("clientCancel");
  const nameInput = document.getElementById("clientName");
  const phoneInput = document.getElementById("clientPhone");
  const dateInput = document.getElementById("clientDate");
  const siteInput = document.getElementById("clientSite");
  const servicesBox = document.getElementById("clientServices");
  const submitButton = document.getElementById("clientSubmit");
  const statusNode = document.getElementById("clientStatus");
  const searchInput = document.getElementById("clientSearch");
  const summaryNode = document.getElementById("clientsSummary");
  const list = document.getElementById("clientsList");
  const emptyNode = document.getElementById("clientsEmpty");
  const noteNode = document.getElementById("clientsNote");

  if (!form || !list) return;

  const STORAGE = "metier.clients.v1";
  const SYNC_STORAGE = "metier.clients.sync.v1";
  const CLOUD_KEY = "clients";
  const SERVICES = [
    { id: "site", label: "site" },
    { id: "video", label: "edição de vídeo" },
    { id: "identidade", label: "identidade visual" },
    { id: "landing", label: "landing page" },
    { id: "design", label: "design gráfico" },
    { id: "lojas", label: "lojas virtuais" }
  ];
  const SERVICE_IDS = SERVICES.map((item) => item.id);
  const SERVICE_LABELS = SERVICES.reduce((map, item) => {
    map[item.id] = item.label;
    return map;
  }, {});

  let clients = [];
  let editingId = null;
  let expandedId = null;
  let pendingDelete = null;
  let deleteTimer = 0;
  let search = "";
  let closeTimer = 0;
  let closeToken = 0;
  let syncTimer = 0;
  let syncing = false;
  let syncMeta = { remoteAt: "", dirty: false };

  const normalize = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const makeId = () => {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `client-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  };

  const setStatus = (message, isError) => {
    if (!statusNode) return;
    statusNode.textContent = message || "";
    statusNode.classList.toggle("is-error", Boolean(isError));
  };

  const setFormEnabled = (enabled) => {
    if (submitButton) submitButton.disabled = !enabled;
  };

  const parseClient = (item) => {
    if (!item || typeof item !== "object" || !item.name) return null;

    return {
      id: String(item.id || makeId()),
      name: String(item.name).slice(0, 80),
      phone: String(item.phone || "").slice(0, 24),
      purchaseDate: /^\d{4}-\d{2}-\d{2}$/.test(item.purchaseDate || "")
        ? item.purchaseDate
        : "",
      site: String(item.site || "").slice(0, 200),
      services: Array.isArray(item.services)
        ? item.services.filter((id) => SERVICE_IDS.includes(id))
        : [],
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now()
    };
  };

  const load = () => {
    let saved = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(STORAGE) || "null");
    } catch (error) {
      saved = null;
    }
    if (!Array.isArray(saved)) return [];

    return saved.map(parseClient).filter(Boolean);
  };

  const readSync = () => {
    try {
      const raw = JSON.parse(window.localStorage.getItem(SYNC_STORAGE) || "null");
      if (raw && typeof raw === "object") {
        return {
          remoteAt: String(raw.remoteAt || ""),
          dirty: Boolean(raw.dirty)
        };
      }
    } catch (error) {}
    return { remoteAt: "", dirty: false };
  };

  const writeSync = () => {
    try {
      window.localStorage.setItem(SYNC_STORAGE, JSON.stringify(syncMeta));
    } catch (error) {}
  };

  const setCloudNote = (message, isError) => {
    if (!noteNode) return;
    noteNode.textContent = message || "";
    noteNode.classList.toggle("is-error", Boolean(isError));
  };

  const persist = () => {
    try {
      window.localStorage.setItem(STORAGE, JSON.stringify(clients));
      return true;
    } catch (error) {
      setStatus("não foi possível salvar neste navegador.", true);
      return false;
    }
  };

  const markDirty = () => {
    syncMeta.dirty = true;
    writeSync();
  };

  const mergeLists = (localList, remoteList) => {
    const byId = new Map();

    localList.forEach((item) => {
      if (item) byId.set(item.id, item);
    });

    remoteList.forEach((raw) => {
      const item = parseClient(raw);
      if (!item) return;
      const current = byId.get(item.id);
      if (!current || item.updatedAt >= current.updatedAt) {
        byId.set(item.id, item);
      }
    });

    return Array.from(byId.values());
  };

  const pushCloud = async () => {
    if (!syncMeta.dirty) return;
    if (!window.MetierCloud || typeof window.MetierCloud.push !== "function") return;

    if (syncing) {
      window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => {
        void pushCloud();
      }, 1200);
      return;
    }

    syncing = true;
    const snapshot = clients.slice();

    try {
      const result = await window.MetierCloud.push(CLOUD_KEY, snapshot);

      if (result.ok) {
        syncMeta.dirty = false;
        if (result.updatedAt) syncMeta.remoteAt = result.updatedAt;
        writeSync();
        setCloudNote("salvo na nuvem · sincronizado entre dispositivos.");
      } else if (result.reason === "missing") {
        setCloudNote("salvo neste navegador. sincronização ainda não ativada.");
      } else if (result.reason === "network") {
        setCloudNote("salvo neste navegador. sem conexão com a nuvem.");
      }
    } finally {
      syncing = false;
    }
  };

  const queuePush = () => {
    window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => {
      void pushCloud();
    }, 700);
  };

  const pullCloud = async () => {
    if (!window.MetierCloud || typeof window.MetierCloud.pull !== "function") return;
    if (syncing) return;

    syncing = true;

    try {
      const result = await window.MetierCloud.pull(CLOUD_KEY);

      if (!result.ok) {
        if (result.reason === "missing") {
          setCloudNote("salvo neste navegador. sincronização ainda não ativada.");
        } else if (result.reason === "network") {
          setCloudNote("salvo neste navegador. sem conexão com a nuvem.");
        }
        return;
      }

      const row = result.row;

      if (!row) {
        if (clients.length) {
          markDirty();
          queuePush();
        } else {
          setCloudNote("salvo na nuvem · sincronizado entre dispositivos.");
        }
        return;
      }

      const remote = Array.isArray(row.payload)
        ? row.payload.map(parseClient).filter(Boolean)
        : [];
      const remoteAt = String(row.updated_at || "");
      if (!remoteAt) return;

      if (!syncMeta.remoteAt) {
        clients = mergeLists(clients, remote);
        persist();
        syncMeta.remoteAt = remoteAt;
        syncMeta.dirty = true;
        writeSync();
        render();
        queuePush();
        return;
      }

      if (remoteAt === syncMeta.remoteAt) {
        if (syncMeta.dirty) queuePush();
        else setCloudNote("salvo na nuvem · sincronizado entre dispositivos.");
        return;
      }

      if (!syncMeta.dirty) {
        clients = remote;
        persist();
        syncMeta.remoteAt = remoteAt;
        syncMeta.dirty = false;
        writeSync();
        render();
        setCloudNote("salvo na nuvem · sincronizado entre dispositivos.");
        return;
      }

      // Mudou aqui e na nuvem: mantém a versão mais recente de cada ficha.
      clients = mergeLists(clients, remote);
      persist();
      syncMeta.remoteAt = remoteAt;
      syncMeta.dirty = true;
      writeSync();
      render();
      queuePush();
    } finally {
      syncing = false;
    }
  };

  const save = () => {
    if (!persist()) return false;
    markDirty();
    queuePush();
    return true;
  };

  const formatDate = (iso) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
    const parts = iso.split("-");
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  const siteHref = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return "";
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  };

  const siteLabel = (value) =>
    String(value || "")
      .replace(/^https?:\/\//i, "")
      .replace(/\/$/, "");

  const sorted = () =>
    clients.slice().sort((a, b) => {
      if (a.purchaseDate && b.purchaseDate && a.purchaseDate !== b.purchaseDate) {
        return a.purchaseDate < b.purchaseDate ? 1 : -1;
      }
      if (a.purchaseDate && !b.purchaseDate) return -1;
      if (!a.purchaseDate && b.purchaseDate) return 1;
      return a.name.localeCompare(b.name, "pt-BR");
    });

  const visible = () => {
    const term = normalize(search);
    if (!term) return sorted();
    return sorted().filter((client) => {
      const haystack = normalize(
        [
          client.name,
          client.phone,
          client.site,
          formatDate(client.purchaseDate),
          ...client.services.map((id) => SERVICE_LABELS[id] || id)
        ].join(" ")
      );
      return haystack.includes(term);
    });
  };

  const countLabel = (value) =>
    value === 1 ? "1 cliente" : `${value} clientes`;

  const serviceCountLabel = (value) =>
    value === 1 ? "1 serviço" : `${value} serviços`;

  const render = () => {
    const rows = visible();
    const total = clients.length;

    if (expandedId && !clients.some((client) => client.id === expandedId)) {
      expandedId = null;
    }

    if (countNode) countNode.textContent = countLabel(total);
    if (summaryNode) {
      summaryNode.textContent = search ? `${rows.length} de ${total}` : "compra recente";
    }

    list.replaceChildren();

    if (!rows.length) {
      if (emptyNode) {
        emptyNode.hidden = false;
        emptyNode.textContent = total
          ? "nenhum cliente combina com a busca."
          : "nenhum cliente cadastrado ainda.";
      }
      return;
    }

    if (emptyNode) emptyNode.hidden = true;

    rows.forEach((client) => {
      const expanded = expandedId === client.id;

      const item = document.createElement("li");
      item.className = "clients__card";
      item.dataset.client = client.id;
      if (expanded) item.classList.add("is-expanded");
      if (pendingDelete === client.id) item.classList.add("is-confirming");

      const top = document.createElement("div");
      top.className = "clients__card-top";

      const identity = document.createElement("div");
      identity.className = "clients__identity";

      const name = document.createElement("h3");
      name.className = "clients__name";
      name.textContent = client.name;
      identity.append(name);

      const metaBits = [];
      if (client.purchaseDate) metaBits.push(`compra ${formatDate(client.purchaseDate)}`);
      if (client.services.length) metaBits.push(serviceCountLabel(client.services.length));
      if (metaBits.length) {
        const meta = document.createElement("p");
        meta.className = "clients__meta";
        meta.textContent = metaBits.join(" · ");
        identity.append(meta);
      }

      top.append(identity);

      const actions = document.createElement("div");
      actions.className = "clients__actions";

      const view = document.createElement("button");
      view.className = "clients__action clients__action--view";
      view.type = "button";
      view.dataset.view = client.id;
      view.setAttribute("aria-expanded", expanded ? "true" : "false");
      view.setAttribute("aria-label", `${expanded ? "fechar" : "ver"} ficha de ${client.name}`);
      view.textContent = expanded ? "fechar" : "ver";
      actions.append(view);

      const edit = document.createElement("button");
      edit.className = "clients__action";
      edit.type = "button";
      edit.dataset.edit = client.id;
      edit.textContent = editingId === client.id ? "editando" : "editar";
      actions.append(edit);

      const remove = document.createElement("button");
      remove.className = "clients__action clients__action--danger";
      remove.type = "button";
      remove.dataset.delete = client.id;
      remove.textContent = pendingDelete === client.id ? "confirmar?" : "excluir";
      actions.append(remove);

      top.append(actions);
      item.append(top);

      const details = document.createElement("div");
      details.className = "clients__details";
      details.id = `clientDetails-${client.id}`;
      details.hidden = !expanded;
      view.setAttribute("aria-controls", details.id);

      const grid = document.createElement("dl");
      grid.className = "clients__details-grid";

      const addRow = (label, value, options) => {
        const settings = options || {};
        const row = document.createElement("div");
        if (settings.wide) row.className = "clients__details-row--wide";

        const term = document.createElement("dt");
        term.textContent = label;

        const description = document.createElement("dd");
        if (settings.node) {
          description.append(settings.node);
        } else {
          description.textContent = value || "não informado";
        }

        row.append(term, description);
        grid.append(row);
      };

      addRow("telefone", client.phone);
      addRow("compra", formatDate(client.purchaseDate), {
        wide: !client.site
      });

      if (client.site) {
        const link = document.createElement("a");
        link.className = "clients__link";
        link.href = siteHref(client.site);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `${siteLabel(client.site)} ↗`;
        addRow("site", "", { wide: true, node: link });
      }

      const tags = document.createElement("ul");
      tags.className = "clients__tags";
      if (client.services.length) {
        client.services.forEach((id) => {
          const tag = document.createElement("li");
          tag.textContent = SERVICE_LABELS[id] || id;
          tags.append(tag);
        });
      } else {
        const tag = document.createElement("li");
        tag.textContent = "nenhum";
        tags.append(tag);
      }
      addRow("serviços", "", { wide: true, node: tags });

      details.append(grid);
      item.append(details);

      list.append(item);
    });
  };

  const syncExpanded = (card, expanded) => {
    if (!card) return;
    expandedId = expanded ? card.dataset.client : null;
    card.classList.toggle("is-expanded", expanded);

    const details = card.querySelector(".clients__details");
    if (details) details.hidden = !expanded;

    const view = card.querySelector("[data-view]");
    if (view) {
      view.textContent = expanded ? "fechar" : "ver";
      view.setAttribute("aria-expanded", expanded ? "true" : "false");
      const name = card.querySelector(".clients__name");
      view.setAttribute(
        "aria-label",
        `${expanded ? "fechar" : "ver"} ficha de ${name ? name.textContent : "cliente"}`
      );
    }
  };

  const toggleExpanded = (card) => {
    if (!card) return;
    const id = card.dataset.client;
    const opening = id !== expandedId;

    Array.from(list.querySelectorAll(".clients__card")).forEach((other) => {
      if (other !== card && other.dataset.client === expandedId) {
        syncExpanded(other, false);
      }
    });

    syncExpanded(card, opening);
  };

  const syncMode = () => {
    if (modeNode) modeNode.textContent = editingId ? "editar cliente" : "novo cliente";
    if (submitButton) {
      submitButton.textContent = editingId ? "salvar alterações" : "salvar cliente";
    }
    if (cancelButton) cancelButton.hidden = !editingId;
  };

  const resetForm = (options) => {
    form.reset();
    editingId = null;
    pendingDelete = null;
    window.clearTimeout(deleteTimer);
    syncMode();
    setStatus("");
    if (options && options.focus && nameInput) {
      nameInput.focus({ preventScroll: true });
    }
    render();
  };

  const fillForm = (client) => {
    editingId = client.id;
    pendingDelete = null;
    window.clearTimeout(deleteTimer);

    nameInput.value = client.name;
    phoneInput.value = client.phone;
    dateInput.value = client.purchaseDate;
    siteInput.value = client.site;

    Array.from(servicesBox.querySelectorAll('input[type="checkbox"]')).forEach((box) => {
      box.checked = client.services.includes(box.value);
    });

    syncMode();
    render();
    setStatus("editando cliente. altere e salve.");
    nameInput.focus({ preventScroll: true });
    nameInput.select();
  };

  const validateSite = (raw) => {
    const value = String(raw || "").trim();
    if (!value) return "";
    let candidate = value;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    }
    let parsed = null;
    try {
      parsed = new URL(candidate);
    } catch (error) {
      return null;
    }
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    if (!parsed.hostname || (!parsed.hostname.includes(".") && parsed.hostname !== "localhost")) {
      return null;
    }
    return parsed.href;
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const purchaseDate = dateInput.value;
    const site = validateSite(siteInput.value);
    const services = Array.from(
      servicesBox.querySelectorAll('input[type="checkbox"]:checked')
    ).map((box) => box.value);

    if (!name) {
      setStatus("digite o nome da empresa.", true);
      nameInput.focus();
      return;
    }

    const digits = phone.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) {
      setStatus("digite um telefone válido com ddd.", true);
      phoneInput.focus();
      return;
    }

    if (!purchaseDate) {
      setStatus("escolha a data da compra.", true);
      dateInput.focus();
      return;
    }

    if (site === null) {
      setStatus("o site precisa ser um endereço http ou https válido.", true);
      siteInput.focus();
      return;
    }

    if (!services.length) {
      setStatus("marque pelo menos um serviço contratado.", true);
      return;
    }

    const existing = clients.find((client) => client.id === editingId);
    const now = Date.now();
    const record = {
      id: existing ? existing.id : makeId(),
      name,
      phone,
      purchaseDate,
      site,
      services,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    };

    setFormEnabled(false);
    const previous = clients.slice();
    clients = existing
      ? clients.map((client) => (client.id === record.id ? record : client))
      : clients.concat(record);

    if (!save()) {
      clients = previous;
      setFormEnabled(true);
      return;
    }

    form.reset();
    editingId = null;
    expandedId = record.id;
    pendingDelete = null;
    syncMode();
    render();
    setStatus(existing ? "cliente atualizado." : "cliente salvo.");
    setFormEnabled(true);
    nameInput.focus({ preventScroll: true });
  });

  if (cancelButton) {
    cancelButton.addEventListener("click", () => resetForm({ focus: true }));
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      search = searchInput.value;
      render();
    });
  }

  list.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const view = target.closest("[data-view]");
    if (view) {
      const card = view.closest(".clients__card");
      if (card) toggleExpanded(card);
      return;
    }

    const edit = target.closest("[data-edit]");
    if (edit) {
      const client = clients.find((item) => item.id === edit.dataset.edit);
      if (client) fillForm(client);
      return;
    }

    const remove = target.closest("[data-delete]");
    if (!remove) return;

    const id = remove.dataset.delete;

    if (pendingDelete !== id) {
      pendingDelete = id;
      render();
      setStatus("clique em confirmar? para excluir este cliente.");
      window.clearTimeout(deleteTimer);
      deleteTimer = window.setTimeout(() => {
        if (pendingDelete === id) {
          pendingDelete = null;
          render();
          setStatus("");
        }
      }, 5000);
      const next = list.querySelector(`[data-delete="${id}"]`);
      if (next) next.focus({ preventScroll: true });
      return;
    }

    const previous = clients.slice();
    clients = clients.filter((client) => client.id !== id);
    pendingDelete = null;
    window.clearTimeout(deleteTimer);

    if (!save()) {
      clients = previous;
      render();
      return;
    }

    if (expandedId === id) expandedId = null;
    if (editingId === id) resetForm();
    render();
    setStatus("cliente excluído.");
    if (searchInput) searchInput.focus({ preventScroll: true });
  });

  const isOpen = () => root.classList.contains("is-open");

  const open = () => {
    window.clearTimeout(closeTimer);
    closeToken += 1;

    if (isOpen()) {
      if (nameInput) nameInput.focus({ preventScroll: true });
      return;
    }

    if (root.hidden) {
      root.hidden = false;
      void root.offsetWidth;
    }
    root.classList.add("is-open");
    syncMode();
    render();
    void pullCloud();
    window.setTimeout(() => {
      if (isOpen() && nameInput) nameInput.focus({ preventScroll: true });
    }, 110);
  };

  const close = (options) => {
    const settings = options || {};
    if (root.hidden) return;

    if (settings.immediate) {
      window.clearTimeout(closeTimer);
      closeToken += 1;
      root.classList.remove("is-open");
      root.hidden = true;
      if (window.MetierPanel && typeof window.MetierPanel.clientsClosed === "function") {
        window.MetierPanel.clientsClosed({ focus: false });
      }
      return;
    }

    root.classList.remove("is-open");
    const token = ++closeToken;
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      if (token !== closeToken) return;
      root.hidden = true;
      if (window.MetierPanel && typeof window.MetierPanel.clientsClosed === "function") {
        window.MetierPanel.clientsClosed({ focus: !settings.silent });
      }
    }, 360);
  };

  if (closeButton) closeButton.addEventListener("click", () => close());

  window.MetierClients = { open, close, isOpen, sync: pullCloud };

  syncMeta = readSync();
  clients = load();
  syncMode();
  render();
  setCloudNote("salvo neste navegador.");
})();
