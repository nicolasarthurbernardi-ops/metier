/* metier — orçamento
   Calculadora de preço para os serviços da casa. O valor final é uma
   referência: sai daqui como faixa, com proposta pronta para o WhatsApp.
   O rascunho fica no localStorage e, com sessão ativa, na nuvem. */

(function () {
  "use strict";

  const root = document.getElementById("estimate");
  if (!root) return;

  const closeButton = document.getElementById("estimateClose");
  const badgeNode = document.getElementById("estimateBadge");
  const form = document.getElementById("estimateForm");
  const clientInput = document.getElementById("estimateClient");
  const serviceSelect = document.getElementById("estimateService");
  const scopeInput = document.getElementById("estimateScope");
  const scopeLabel = document.getElementById("estimateScopeLabel");
  const scopeHint = document.getElementById("estimateScopeHint");
  const finishSelect = document.getElementById("estimateFinish");
  const extrasBox = document.getElementById("estimateExtras");
  const resetButton = document.getElementById("estimateReset");
  const generateButton = document.getElementById("estimateGenerate");
  const rangeNode = document.getElementById("estimateRange");
  const unitNode = document.getElementById("estimateUnit");
  const suggestedNode = document.getElementById("estimateSuggested");
  const breakdownNode = document.getElementById("estimateBreakdown");
  const termsNode = document.getElementById("estimateTerms");
  const proposalNode = document.getElementById("estimateProposalText");
  const copyButton = document.getElementById("estimateCopy");
  const statusNode = document.getElementById("estimateStatus");
  const noteNode = document.getElementById("estimateNote");

  if (!form || !serviceSelect || !scopeInput) return;

  const STORAGE = "metier.estimate.v1";
  const CLOUD_PREFIX = "estimate";
  const MIN_MONTHS = 3;

  const SERVICES = {
    site: {
      label: "site institucional",
      scopeLabel: "páginas do site",
      noun: "página",
      plural: "páginas",
      base: [2200, 3800],
      included: 4,
      unit: [280, 480],
      step: 1,
      min: 1,
      max: 30,
      defaultScope: 5
    },
    landing: {
      label: "landing page",
      scopeLabel: "seções da página",
      noun: "seção",
      plural: "seções",
      base: [1400, 2400],
      included: 5,
      unit: [120, 220],
      step: 1,
      min: 3,
      max: 16,
      defaultScope: 6
    },
    loja: {
      label: "loja virtual",
      scopeLabel: "produtos cadastrados",
      noun: "produto",
      plural: "produtos",
      base: [4200, 7200],
      included: 20,
      unit: [18, 32],
      step: 10,
      min: 10,
      max: 1000,
      defaultScope: 40
    },
    identidade: {
      label: "identidade visual",
      scopeLabel: "peças da marca",
      noun: "peça",
      plural: "peças",
      base: [1600, 2900],
      included: 4,
      unit: [120, 220],
      step: 1,
      min: 2,
      max: 30,
      defaultScope: 6
    },
    social: {
      label: "social media",
      scopeLabel: "posts por mês",
      noun: "post",
      plural: "posts",
      base: [900, 1600],
      included: 12,
      unit: [45, 80],
      step: 4,
      min: 4,
      max: 60,
      defaultScope: 12,
      recurring: true
    },
    trafego: {
      label: "tráfego pago",
      scopeLabel: "campanhas ativas",
      noun: "campanha",
      plural: "campanhas",
      base: [800, 1500],
      included: 1,
      unit: [250, 450],
      step: 1,
      min: 1,
      max: 8,
      defaultScope: 1,
      recurring: true
    },
    sistema: {
      label: "sistema / agendamento",
      scopeLabel: "telas do sistema",
      noun: "tela",
      plural: "telas",
      base: [4800, 9000],
      included: 6,
      unit: [350, 650],
      step: 1,
      min: 3,
      max: 30,
      defaultScope: 8
    },
    video: {
      label: "edição de vídeo",
      scopeLabel: "vídeos entregues",
      noun: "vídeo",
      plural: "vídeos",
      base: [500, 950],
      included: 1,
      unit: [350, 650],
      step: 1,
      min: 1,
      max: 20,
      defaultScope: 1
    },
    design: {
      label: "design gráfico",
      scopeLabel: "peças gráficas",
      noun: "peça",
      plural: "peças",
      base: [350, 650],
      included: 1,
      unit: [150, 280],
      step: 1,
      min: 1,
      max: 30,
      defaultScope: 3
    }
  };

  const FINISH = {
    essencial: { label: "essencial", factor: 0.85 },
    profissional: { label: "profissional", factor: 1 },
    premium: { label: "premium", factor: 1.35 }
  };

  const EXTRAS = {
    copy: { label: "textos e copy", range: [300, 600] },
    identidade: { label: "identidade visual", range: [900, 1600] },
    seo: { label: "seo e performance", range: [400, 800] },
    integracoes: { label: "integrações e pagamentos", range: [600, 1200] },
    fotos: { label: "imagens e tratamento", range: [250, 500] },
    manutencao: { label: "manutenção por 1 mês", range: [250, 450] },
    urgente: { label: "entrega prioritária", factor: 0.25 }
  };

  const EXTRA_ORDER = ["copy", "identidade", "seo", "integracoes", "fotos", "manutencao"];
  const EXTRA_IDS = EXTRA_ORDER.concat("urgente");
  const money = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0
  });

  let closeTimer = 0;
  let closeToken = 0;
  let saveTimer = 0;
  let cloudTimer = 0;
  let cloudBusy = false;
  let stateUpdatedAt = 0;
  let restoring = false;

  const formatMoney = (value) => money.format(Math.max(0, Math.round(value))).replace(/\u00a0/g, " ");

  const formatRange = (min, max) => `${formatMoney(min)} – ${formatMoney(max)}`;

  const setStatus = (message, isError) => {
    if (!statusNode) return;
    statusNode.textContent = message || "";
    statusNode.classList.toggle("is-error", Boolean(isError));
  };

  const setNote = (message) => {
    if (noteNode) noteNode.textContent = message || "";
  };

  const currentEmail = () => {
    const cloudEmail =
      window.MetierCloud && typeof window.MetierCloud.email === "function"
        ? window.MetierCloud.email()
        : "";
    if (cloudEmail) return String(cloudEmail).toLowerCase();

    const session =
      window.MetierAuth && typeof window.MetierAuth.session === "function"
        ? window.MetierAuth.session()
        : null;
    return String((session && session.user && session.user.email) || "").toLowerCase();
  };

  const localKey = () => {
    const email = currentEmail();
    return email ? `${STORAGE}:${email}` : STORAGE;
  };

  const cloudKey = () => {
    const email = currentEmail();
    return email ? `${CLOUD_PREFIX}:${email}` : "";
  };

  const cloudEnabled = () =>
    Boolean(window.MetierCloud && typeof window.MetierCloud.push === "function" && window.MetierCloud.enabled());

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const parseScope = (value, service) => {
    const number = Number.parseInt(String(value || ""), 10);
    const fallback = service.defaultScope;
    return clamp(Number.isFinite(number) ? number : fallback, service.min, service.max);
  };

  const checkedExtras = () =>
    Array.from(extrasBox.querySelectorAll('input[type="checkbox"]:checked'))
      .map((box) => box.value)
      .filter((id) => EXTRA_IDS.includes(id));

  const currentServiceId = () =>
    SERVICES[serviceSelect.value] ? serviceSelect.value : "site";

  const readState = () => {
    try {
      const raw = JSON.parse(window.localStorage.getItem(localKey()) || "null");
      return raw && typeof raw === "object" ? raw : null;
    } catch (error) {
      return null;
    }
  };

  const writeState = (state) => {
    try {
      window.localStorage.setItem(localKey(), JSON.stringify(state));
    } catch (error) {}
  };

  const buildState = () => ({
    updatedAt: Date.now(),
    client: String(clientInput.value || "").trim().slice(0, 80),
    service: currentServiceId(),
    scope: parseScope(scopeInput.value, SERVICES[currentServiceId()]),
    finish: FINISH[finishSelect.value] ? finishSelect.value : "profissional",
    extras: checkedExtras()
  });

  const compute = (state) => {
    const service = SERVICES[state.service] || SERVICES.site;
    const finish = FINISH[state.finish] || FINISH.profissional;
    const quantity = parseScope(state.scope, service);
    const extraUnits = Math.max(0, quantity - service.included);
    const baseMin = service.base[0] + extraUnits * service.unit[0];
    const baseMax = service.base[1] + extraUnits * service.unit[1];

    let min = baseMin * finish.factor;
    let max = baseMax * finish.factor;
    const lines = [
      {
        label: `${service.label} · ${quantity} ${quantity === 1 ? service.noun : service.plural}`,
        value: formatRange(baseMin, baseMax)
      }
    ];

    if (finish.factor !== 1) {
      lines.push({
        label: `acabamento ${finish.label}`,
        value: `×${finish.factor.toFixed(2).replace(/0$/, "").replace(".", ",")}`
      });
    }

    const extras = state.extras.filter((id) => EXTRA_IDS.includes(id));
    let extraMin = 0;
    let extraMax = 0;

    EXTRA_ORDER.forEach((id) => {
      if (!extras.includes(id)) return;
      const extra = EXTRAS[id];
      extraMin += extra.range[0];
      extraMax += extra.range[1];
      lines.push({ label: extra.label, value: formatRange(extra.range[0], extra.range[1]) });
    });

    min += extraMin;
    max += extraMax;

    const urgent = extras.includes("urgente");
    if (urgent) {
      min *= 1 + EXTRAS.urgente.factor;
      max *= 1 + EXTRAS.urgente.factor;
      lines.push({ label: EXTRAS.urgente.label, value: "+25%" });
    }

    const roundFloor = (value) => Math.floor(value / 50) * 50;
    const roundCeil = (value) => Math.ceil(value / 50) * 50;
    const finalMin = Math.max(50, roundFloor(min));
    const finalMax = Math.max(finalMin + 50, roundCeil(max));
    const suggested = Math.round((finalMin + finalMax) / 2 / 50) * 50;

    return {
      service,
      finish,
      quantity,
      recurring: Boolean(service.recurring),
      extras,
      urgent,
      extrasLabels: EXTRA_ORDER.filter((id) => extras.includes(id)).map((id) => EXTRAS[id].label),
      lines,
      min: finalMin,
      max: finalMax,
      suggested
    };
  };

  const termsFor = (result) => {
    if (result.recurring) {
      return `mensal · mínimo de ${MIN_MONTHS} meses · valores em reais`;
    }
    const maintenance = result.extras.includes("manutencao");
    return `50% na aprovação · 50% na entrega · valores em reais${maintenance ? " · manutenção inclusa por 1 mês" : ""}`;
  };

  const listJoin = (items) => {
    if (!items.length) return "";
    if (items.length === 1) return items[0];
    return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
  };

  const proposalFor = (state, result) => {
    const client = String(state.client || "").trim();
    const scope = `${result.quantity} ${result.quantity === 1 ? result.service.noun : result.service.plural}`;
    const range = `${formatMoney(result.min)} e ${formatMoney(result.max)}`;
    const perMonth = result.recurring ? " por mês" : "";
    const head = client
      ? `Olá! Tudo bem? Separei uma estimativa para ${client}:`
      : "Olá! Tudo bem? Separei uma estimativa:";
    const lines = [
      head,
      "",
      `Para ${result.service.label} com ${scope}, a estimativa fica entre ${range}${perMonth}.`
    ];

    if (result.extrasLabels.length) {
      lines.push(`Inclui ${listJoin(result.extrasLabels)}.`);
    }

    lines.push(`Condições: ${termsFor(result)}.`);

    if (result.urgent) {
      lines.push("Consigo priorizar a entrega.");
    }

    lines.push(
      "",
      "Os valores são uma referência e ficam válidos por 7 dias. Se quiser, detalho o escopo e o próximo passo."
    );

    return lines.join("\n");
  };

  const render = () => {
    const state = buildState();
    const result = compute(state);

    if (rangeNode) rangeNode.textContent = formatRange(result.min, result.max);
    if (unitNode) {
      unitNode.textContent = result.recurring
        ? `por mês · mínimo de ${MIN_MONTHS} meses`
        : "projeto único · 50% na aprovação + 50% na entrega";
    }
    if (suggestedNode) {
      suggestedNode.textContent = `valor sugerido: ${formatMoney(result.suggested)}${result.recurring ? " /mês" : ""}`;
    }

    if (breakdownNode) {
      breakdownNode.textContent = "";
      result.lines.forEach((line) => {
        const item = document.createElement("li");
        const label = document.createElement("span");
        const value = document.createElement("strong");
        label.textContent = line.label;
        value.textContent = line.value;
        item.append(label, value);
        breakdownNode.appendChild(item);
      });
    }

    if (termsNode) termsNode.textContent = termsFor(result);

    const proposal = proposalFor(state, result);
    if (proposalNode) {
      proposalNode.textContent = proposal;
      proposalNode.closest(".estimate__proposal").classList.toggle("has-result", Boolean(proposal));
    }

    if (badgeNode) {
      badgeNode.textContent = result.recurring ? "mensal" : "estimativa";
    }

    return { state, result, proposal };
  };

  const setServiceShape = (service, resetScope) => {
    if (!service) return;
    scopeInput.min = String(service.min);
    scopeInput.max = String(service.max);
    scopeInput.step = String(service.step);
    if (scopeLabel) scopeLabel.textContent = service.scopeLabel;
    scopeInput.setAttribute("aria-label", service.scopeLabel);

    if (resetScope) {
      scopeInput.value = String(service.defaultScope);
    } else {
      scopeInput.value = String(parseScope(scopeInput.value, service));
    }

    const includedText =
      service.included === 1
        ? `inclui 1 ${service.noun}`
        : `inclui ${service.included} ${service.plural}`;
    if (scopeHint) {
      scopeHint.textContent = `${includedText}. cada ${service.noun} extra entra no cálculo.`;
    }
  };

  const applyState = (state) => {
    if (!state || typeof state !== "object") return false;

    restoring = true;
    const serviceId = SERVICES[state.service] ? state.service : "site";
    const service = SERVICES[serviceId];

    clientInput.value = String(state.client || "").slice(0, 80);
    serviceSelect.value = serviceId;
    setServiceShape(service, false);
    scopeInput.value = String(parseScope(state.scope, service));
    finishSelect.value = FINISH[state.finish] ? state.finish : "profissional";

    const extras = Array.isArray(state.extras) ? state.extras : [];
    extrasBox.querySelectorAll('input[type="checkbox"]').forEach((box) => {
      box.checked = extras.includes(box.value);
    });

    stateUpdatedAt = Number(state.updatedAt) || 0;
    restoring = false;
    return true;
  };

  const queueCloud = () => {
    window.clearTimeout(cloudTimer);
    cloudTimer = window.setTimeout(() => {
      void pushCloud();
    }, 1200);
  };

  const saveState = () => {
    if (restoring) return;
    const state = buildState();
    stateUpdatedAt = state.updatedAt;
    writeState(state);
    queueCloud();
  };

  const queueSave = () => {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveState, 300);
  };

  const pushCloud = async () => {
    if (cloudBusy) {
      queueCloud();
      return;
    }
    if (!window.MetierCloud || typeof window.MetierCloud.push !== "function") return;
    if (typeof window.MetierCloud.enabled === "function" && !window.MetierCloud.enabled()) {
      setNote("salvo neste navegador. entre na sua conta para sincronizar.");
      return;
    }

    const key = cloudKey();
    if (!key) {
      setNote("salvo neste navegador.");
      return;
    }

    cloudBusy = true;
    try {
      const result = await window.MetierCloud.push(key, buildState());
      if (result.ok) {
        setNote("salvo na nuvem · sincronizado entre dispositivos.");
      } else if (result.reason === "missing") {
        setNote("salvo neste navegador. sincronização ainda não ativada.");
      } else if (result.reason === "network") {
        setNote("salvo neste navegador. sem conexão com a nuvem.");
      }
    } catch (error) {
      setNote("salvo neste navegador.");
    } finally {
      cloudBusy = false;
    }
  };

  const pullCloud = async () => {
    if (!window.MetierCloud || typeof window.MetierCloud.pull !== "function") return;
    if (typeof window.MetierCloud.enabled === "function" && !window.MetierCloud.enabled()) {
      setNote("salvo neste navegador. entre na sua conta para sincronizar.");
      return;
    }

    const key = cloudKey();
    if (!key) return;

    try {
      const response = await window.MetierCloud.pull(key);
      if (!response.ok) return;

      if (!response.row) {
        if (stateUpdatedAt) queueCloud();
        return;
      }

      const remote = response.row.payload;
      if (!remote || typeof remote !== "object") return;

      const remoteAt = Number(remote.updatedAt) || 0;
      if (remoteAt > stateUpdatedAt) {
        applyState(remote);
        writeState(remote);
        render();
        setNote("salvo na nuvem · sincronizado entre dispositivos.");
      } else if (stateUpdatedAt > remoteAt) {
        queueCloud();
      } else {
        setNote("salvo na nuvem · sincronizado entre dispositivos.");
      }
    } catch (error) {
      /* sem nuvem: o estado local permanece */
    }
  };

  const copyProposal = async () => {
    const { proposal } = render();
    if (!proposal) return;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(proposal);
      } else {
        const area = document.createElement("textarea");
        area.value = proposal;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      setStatus("proposta copiada. cole no whatsapp.");
    } catch (error) {
      setStatus("não foi possível copiar. selecione o texto e copie manualmente.", true);
    }
  };

  serviceSelect.addEventListener("change", () => {
    const service = SERVICES[currentServiceId()];
    setServiceShape(service, true);
    render();
    queueSave();
  });

  [clientInput, scopeInput].forEach((input) => {
    input.addEventListener("input", () => {
      if (input === scopeInput) {
        const service = SERVICES[currentServiceId()];
        const parsed = parseScope(scopeInput.value, service);
        if (scopeInput.value !== "" && parsed !== Number(scopeInput.value)) {
          scopeInput.value = String(parsed);
        }
      }
      render();
      queueSave();
    });
  });

  finishSelect.addEventListener("change", () => {
    render();
    queueSave();
  });

  extrasBox.addEventListener("change", () => {
    render();
    queueSave();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    render();
    saveState();
    setStatus("estimativa atualizada.");
    const summary = root.querySelector(".estimate__summary");
    if (summary && window.matchMedia("(max-width: 900px)").matches) {
      summary.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  if (copyButton) copyButton.addEventListener("click", copyProposal);

  if (resetButton) {
    resetButton.addEventListener("click", () => {
      restoring = true;
      form.reset();
      restoring = false;
      setServiceShape(SERVICES.site, true);
      finishSelect.value = "profissional";
      render();
      saveState();
      setStatus("padrão restaurado.");
    });
  }

  const isOpen = () => root.classList.contains("is-open");

  const open = () => {
    window.clearTimeout(closeTimer);
    closeToken += 1;

    const saved = readState();
    if (saved) {
      applyState(saved);
    } else {
      const service = SERVICES[currentServiceId()];
      setServiceShape(service, true);
      stateUpdatedAt = 0;
    }

    render();

    if (isOpen()) {
      if (clientInput) clientInput.focus({ preventScroll: true });
      return;
    }

    if (root.hidden) {
      root.hidden = false;
      void root.offsetWidth;
    }
    root.classList.add("is-open");
    setStatus("");
    setNote(cloudEnabled() ? "sincronizando..." : "salvo neste navegador.");
    void pullCloud();

    window.setTimeout(() => {
      if (isOpen() && closeButton) closeButton.focus({ preventScroll: true });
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
      if (window.MetierPanel && typeof window.MetierPanel.estimateClosed === "function") {
        window.MetierPanel.estimateClosed({ focus: false });
      }
      return;
    }

    root.classList.remove("is-open");
    const token = ++closeToken;
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      if (token !== closeToken) return;
      root.hidden = true;
      if (window.MetierPanel && typeof window.MetierPanel.estimateClosed === "function") {
        window.MetierPanel.estimateClosed({ focus: !settings.silent });
      }
    }, 360);
  };

  if (closeButton) closeButton.addEventListener("click", () => close());

  window.MetierEstimate = { open, close, isOpen };

  const saved = readState();
  if (saved) applyState(saved);

  if (!scopeInput.value) {
    setServiceShape(SERVICES[currentServiceId()], true);
  } else {
    setServiceShape(SERVICES[currentServiceId()], false);
  }

  render();
  setNote("salvo neste navegador.");
})();
