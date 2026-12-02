/* metier — orçamento
   Calculadora de preço baseada na tabela de referência da casa.
   O valor final é uma referência: sai daqui como proposta pronta para o
   WhatsApp. O rascunho fica no localStorage e, com sessão ativa, na nuvem. */

(function () {
  "use strict";

  const root = document.getElementById("estimate");
  if (!root) return;

  const closeButton = document.getElementById("estimateClose");
  const badgeNode = document.getElementById("estimateBadge");
  const form = document.getElementById("estimateForm");
  const clientInput = document.getElementById("estimateClient");
  const categorySelect = document.getElementById("estimateCategory");
  const itemSelect = document.getElementById("estimateItem");
  const quantityInput = document.getElementById("estimateQuantity");
  const rowNode = document.getElementById("estimateRow");
  const planField = document.getElementById("estimatePlanField");
  const planSelect = document.getElementById("estimatePlan");
  const hoursField = document.getElementById("estimateHoursField");
  const hoursInput = document.getElementById("estimateHours");
  const extrasBox = document.getElementById("estimateExtras");
  const itemHint = document.getElementById("estimateItemHint");
  const categoryNote = document.getElementById("estimateCategoryNote");
  const resetButton = document.getElementById("estimateReset");
  const generateButton = document.getElementById("estimateGenerate");
  const rangeNode = document.getElementById("estimateRange");
  const unitNode = document.getElementById("estimateUnit");
  const suggestedNode = document.getElementById("estimateSuggested");
  const breakdownNode = document.getElementById("estimateBreakdown");
  const includesNode = document.getElementById("estimateIncludes");
  const termsNode = document.getElementById("estimateTerms");
  const proposalNode = document.getElementById("estimateProposalText");
  const copyButton = document.getElementById("estimateCopy");
  const statusNode = document.getElementById("estimateStatus");
  const noteNode = document.getElementById("estimateNote");

  if (!form || !categorySelect || !itemSelect || !quantityInput) return;

  const STORAGE = "metier.estimate.v3";
  const CLOUD_PREFIX = "estimate";
  const EXTRA_HOUR_RATE = 100;

  const CATEGORIES = {
    sites: {
      label: "sites institucionais",
      note:
        "O prazo começa a contar depois do briefing e da entrega do conteúdo. " +
        "Projetos acima de 10 páginas ou com funcionalidades especiais ficam sob orçamento.",
      items: {
        premium360: {
          label: "premium 360º",
          price: 2997,
          summary: "até 10 páginas",
          revisions: "3 revisões",
          timeline: "20–30 dias",
          includes: [
            "design exclusivo",
            "revisão de textos",
            "blog",
            "painel de edição",
            "SEO on-page",
            "Analytics e Search Console",
            "WhatsApp, Maps, formulários e Instagram",
            "otimização de velocidade",
            "treinamento de 1h",
            "30 dias de suporte"
          ]
        },
        profissional: {
          label: "profissional",
          price: 2497,
          summary: "até 7 páginas",
          revisions: "2 revisões",
          timeline: "15–20 dias",
          includes: [
            "design semi-exclusivo",
            "blog",
            "painel de edição",
            "SEO on-page",
            "Analytics",
            "WhatsApp, Maps, formulários e galeria",
            "otimização mobile",
            "15 dias de suporte"
          ]
        },
        completo: {
          label: "completo",
          price: 1997,
          summary: "até 5 páginas",
          revisions: "2 revisões",
          timeline: "10–15 dias",
          includes: [
            "layout personalizado",
            "WhatsApp, Maps, formulário e galeria",
            "SEO básico",
            "Analytics",
            "botão flutuante",
            "7 dias de suporte"
          ]
        },
        essencial: {
          label: "essencial",
          price: 1497,
          summary: "até 3 páginas",
          revisions: "1 revisão",
          timeline: "7–10 dias",
          includes: [
            "layout adaptado",
            "WhatsApp, Maps e formulário",
            "SEO básico",
            "responsivo",
            "7 dias de suporte"
          ]
        },
        express: {
          label: "express",
          price: 997,
          summary: "1 página · até 5 seções",
          revisions: "1 revisão",
          timeline: "5 dias",
          includes: [
            "landing page simples",
            "WhatsApp, Maps e formulário",
            "SEO básico",
            "7 dias de suporte"
          ]
        },
        cartao: {
          label: "cartão digital",
          price: 497,
          summary: "1 página · 3 seções",
          revisions: "1 revisão",
          timeline: "3 dias",
          includes: [
            "apresentação da empresa",
            "WhatsApp e Maps",
            "responsivo",
            "3 dias de suporte"
          ]
        }
      }
    },

    landing: {
      label: "landing pages",
      note: "O prazo começa a contar depois do briefing e da entrega do conteúdo.",
      items: {
        premium: {
          label: "landing premium",
          price: 1997,
          summary: "até 8 seções",
          revisions: "2 revisões",
          timeline: "10–15 dias",
          includes: [
            "estrutura de copy",
            "design exclusivo",
            "formulário + WhatsApp",
            "pixel Meta/Google",
            "integração com e-mail ou CRM",
            "SEO e velocidade",
            "15 dias de suporte"
          ]
        },
        pro: {
          label: "landing pro",
          price: 1197,
          summary: "até 6 seções",
          revisions: "2 revisões",
          timeline: "7–10 dias",
          includes: [
            "copy assistida",
            "design personalizado",
            "formulário + WhatsApp",
            "pixel",
            "SEO básico",
            "7 dias de suporte"
          ]
        },
        express: {
          label: "landing express",
          price: 697,
          summary: "até 4 seções",
          revisions: "1 revisão",
          timeline: "5 dias",
          includes: [
            "template adaptado",
            "formulário + WhatsApp",
            "pixel",
            "5 dias de suporte"
          ]
        }
      }
    },

    lojas: {
      label: "lojas virtuais",
      note:
        "Mensalidade da plataforma (Shopify, WooCommerce etc.), gateway de " +
        "pagamento e domínio ficam à parte. Projetos acima de 100 produtos ou " +
        "com ERP ficam sob orçamento.",
      items: {
        premium: {
          label: "loja premium",
          price: 2997,
          summary: "até 100 produtos",
          revisions: "2 revisões",
          timeline: "20–30 dias",
          includes: [
            "tema personalizado",
            "Pix, cartão e boleto",
            "frete",
            "cupons",
            "recuperação de carrinho",
            "Analytics",
            "SEO básico",
            "30 dias de suporte"
          ]
        },
        profissional: {
          label: "loja profissional",
          price: 2497,
          summary: "até 50 produtos",
          revisions: "2 revisões",
          timeline: "15–20 dias",
          includes: [
            "tema adaptado",
            "pagamentos",
            "frete",
            "cupons",
            "WhatsApp",
            "Analytics",
            "15 dias de suporte"
          ]
        },
        express: {
          label: "loja express",
          price: 1497,
          summary: "até 20 produtos",
          revisions: "1 revisão",
          timeline: "7–10 dias",
          includes: [
            "tema pronto",
            "pagamentos",
            "frete",
            "WhatsApp",
            "10 dias de suporte"
          ]
        }
      }
    },

    identidade: {
      label: "identidade visual",
      note: "O prazo começa a contar depois do briefing e da aprovação dos conceitos.",
      items: {
        premium: {
          label: "identidade premium",
          price: 2997,
          summary: "4 conceitos",
          revisions: "4 revisões",
          timeline: "20–30 dias",
          includes: [
            "pesquisa e briefing",
            "4 conceitos",
            "logo + variações",
            "paleta",
            "tipografia",
            "elementos gráficos",
            "mockups",
            "cartão",
            "papelaria",
            "perfis sociais",
            "10 templates",
            "manual da marca com 20+ páginas",
            "30 dias de suporte"
          ]
        },
        profissional: {
          label: "identidade profissional",
          price: 1497,
          summary: "3 conceitos",
          revisions: "3 revisões",
          timeline: "10–15 dias",
          includes: [
            "3 conceitos",
            "logo + variações",
            "paleta",
            "tipografia",
            "cartão",
            "perfil social",
            "mini manual de 8 páginas",
            "15 dias de suporte"
          ]
        },
        essencial: {
          label: "logo essencial",
          price: 497,
          summary: "3 conceitos",
          revisions: "2 revisões",
          timeline: "5–7 dias",
          includes: [
            "3 conceitos",
            "arquivos PNG, SVG e PDF",
            "guia de uso de 1 página"
          ]
        }
      }
    },

    design: {
      label: "design gráfico",
      note:
        "Pacotes começam em R$ 497; itens avulsos ficam abaixo disso. " +
        "Ilustrações complexas sob orçamento.",
      items: {
        pacote30: {
          label: "pacote 30 artes",
          price: 1197,
          summary: "30 artes",
          revisions: "",
          timeline: "",
          includes: ["30 artes"]
        },
        pacote20: {
          label: "pacote 20 artes",
          price: 897,
          summary: "20 artes",
          revisions: "",
          timeline: "",
          includes: ["20 artes"]
        },
        apresentacao: {
          label: "apresentação até 10 slides",
          price: 597,
          summary: "até 10 slides",
          revisions: "",
          timeline: "",
          includes: ["apresentação até 10 slides"]
        },
        pacote10: {
          label: "pacote 10 artes",
          price: 497,
          summary: "10 artes",
          revisions: "",
          timeline: "",
          includes: ["10 artes"]
        },
        cardapio: {
          label: "cardápio digital",
          price: 397,
          summary: "cardápio digital",
          revisions: "",
          timeline: "",
          includes: ["cardápio digital"]
        },
        banner: {
          label: "banner ou capa",
          price: 197,
          summary: "banner ou capa",
          revisions: "",
          timeline: "",
          includes: ["banner ou capa"]
        },
        cartao: {
          label: "cartão de visita digital",
          price: 197,
          summary: "cartão de visita digital",
          revisions: "",
          timeline: "",
          includes: ["cartão de visita digital"]
        },
        arte: {
          label: "arte avulsa",
          price: 97,
          summary: "arte avulsa",
          revisions: "",
          timeline: "",
          includes: ["arte avulsa"]
        },
        mensal8: {
          label: "design mensal · 8 artes",
          price: 247,
          recurring: true,
          summary: "8 artes por mês",
          revisions: "",
          timeline: "contínuo",
          includes: ["8 artes por mês"]
        },
        mensal12: {
          label: "design mensal · 12 artes",
          price: 397,
          recurring: true,
          summary: "12 artes por mês",
          revisions: "",
          timeline: "contínuo",
          includes: ["12 artes por mês"]
        }
      }
    },

    video: {
      label: "edição de vídeo",
      note: "Valores de edição. Captação, gravação e locução ficam à parte.",
      items: {
        institucional2: {
          label: "vídeo institucional até 2 min",
          price: 2997,
          summary: "até 2 min",
          revisions: "",
          timeline: "",
          includes: ["vídeo institucional até 2 min"]
        },
        institucional1: {
          label: "vídeo institucional até 1 min",
          price: 1997,
          summary: "até 1 min",
          revisions: "",
          timeline: "",
          includes: ["vídeo institucional até 1 min"]
        },
        reels8: {
          label: "pacote 8 reels",
          price: 1297,
          summary: "8 reels",
          revisions: "",
          timeline: "",
          includes: ["pacote com 8 reels"]
        },
        youtube10: {
          label: "youtube até 10 min",
          price: 797,
          summary: "até 10 min",
          revisions: "",
          timeline: "",
          includes: ["edição para YouTube até 10 min"]
        },
        reels4: {
          label: "pacote 4 reels",
          price: 697,
          summary: "4 reels",
          revisions: "",
          timeline: "",
          includes: ["pacote com 4 reels"]
        },
        motion15: {
          label: "motion graphics 15s",
          price: 497,
          summary: "15 segundos",
          revisions: "",
          timeline: "",
          includes: ["motion graphics de 15s"]
        },
        reels1: {
          label: "reels / tiktok avulso",
          price: 197,
          summary: "1 vídeo",
          revisions: "",
          timeline: "",
          includes: ["reels/TikTok avulso"]
        },
        mensal4: {
          label: "edição mensal · 4 reels",
          price: 397,
          recurring: true,
          summary: "4 reels por mês",
          revisions: "",
          timeline: "contínuo",
          includes: ["4 reels por mês"]
        }
      }
    },

    mensal: {
      label: "manutenção mensal",
      note:
        "Todos incluem hospedagem compartilhada e SSL. Domínio à parte " +
        "(R$ 40–60/ano). Hora extra: R$ 100. Sem fidelidade, com aviso prévio de 30 dias.",
      items: {
        growth: {
          label: "plano growth",
          price: 399,
          recurring: true,
          summary: "4h de alterações + reunião mensal",
          revisions: "",
          timeline: "contínuo",
          includes: [
            "tudo do premium",
            "4h de alterações",
            "1 ajuste de SEO/conversão por mês",
            "reunião mensal de 30 min",
            "relatório de conversão",
            "SLA de 4h"
          ]
        },
        premium: {
          label: "plano premium",
          price: 299,
          recurring: true,
          summary: "2h de alterações + backups diários",
          revisions: "",
          timeline: "contínuo",
          includes: [
            "2h de alterações",
            "backups diários",
            "atualizações e segurança",
            "relatório mensal de Analytics",
            "monitoramento de SEO",
            "SLA de 8h"
          ]
        },
        profissional: {
          label: "plano profissional",
          price: 149,
          recurring: true,
          summary: "1h de alterações + backups semanais",
          revisions: "",
          timeline: "contínuo",
          includes: [
            "1h de alterações",
            "backups semanais",
            "atualizações e segurança",
            "relatório mensal simples",
            "SLA de 24h"
          ]
        },
        essencial: {
          label: "plano essencial",
          price: 59,
          recurring: true,
          summary: "hospedagem e SSL + 15 min de alterações",
          revisions: "",
          timeline: "contínuo",
          includes: [
            "hospedagem e SSL",
            "backups semanais",
            "atualizações",
            "monitoramento de uptime",
            "15 min de alterações",
            "suporte comercial"
          ]
        }
      }
    }
  };

  const PLANS = {
    essencial: {
      label: "manutenção essencial",
      price: 59,
      includes: [
        "hospedagem e SSL",
        "backups semanais",
        "atualizações",
        "monitoramento de uptime",
        "15 min de alterações",
        "suporte comercial"
      ]
    },
    profissional: {
      label: "manutenção profissional",
      price: 149,
      includes: [
        "1h de alterações",
        "backups semanais",
        "atualizações e segurança",
        "relatório mensal simples",
        "SLA de 24h"
      ]
    },
    premium: {
      label: "manutenção premium",
      price: 299,
      includes: [
        "2h de alterações",
        "backups diários",
        "atualizações e segurança",
        "relatório mensal de Analytics",
        "monitoramento de SEO",
        "SLA de 8h"
      ]
    },
    growth: {
      label: "manutenção growth",
      price: 399,
      includes: [
        "tudo do premium",
        "4h de alterações",
        "1 ajuste de SEO/conversão por mês",
        "reunião mensal de 30 min",
        "relatório de conversão",
        "SLA de 4h"
      ]
    }
  };

  const ADDONS = {
    arte: { label: "arte avulsa", price: 97, group: "design" },
    banner: { label: "banner ou capa", price: 197, group: "design" },
    cartao: { label: "cartão de visita digital", price: 197, group: "design" },
    cardapio: { label: "cardápio digital", price: 397, group: "design" },
    apresentacao: { label: "apresentação até 10 slides", price: 597, group: "design" },
    motion: { label: "motion graphics 15s", price: 497, group: "video" },
    reels: { label: "reels / tiktok avulso", price: 197, group: "video" },
    youtube: { label: "youtube até 10 min", price: 797, group: "video" }
  };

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

  const formatMoney = (value) =>
    money.format(Math.max(0, Math.round(value))).replace(/\u00a0/g, " ");

  const capitalize = (text) => {
    const value = String(text || "");
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const parseQuantity = (value) => {
    const number = Number.parseInt(String(value || ""), 10);
    return clamp(Number.isFinite(number) ? number : 1, 1, 20);
  };

  const parseHours = (value) => {
    const number = Number.parseInt(String(value || ""), 10);
    return clamp(Number.isFinite(number) ? number : 0, 0, 99);
  };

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
    Boolean(
      window.MetierCloud &&
        typeof window.MetierCloud.push === "function" &&
        window.MetierCloud.enabled()
    );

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

  const checkedAddons = () =>
    Array.from(extrasBox.querySelectorAll('input[type="checkbox"]:checked'))
      .map((box) => box.value)
      .filter((id) => ADDONS[id]);

  const currentCategoryId = () =>
    CATEGORIES[categorySelect.value] ? categorySelect.value : "sites";

  const currentItemId = (categoryId) => {
    const category = CATEGORIES[categoryId] || CATEGORIES.sites;
    return category.items[itemSelect.value]
      ? itemSelect.value
      : Object.keys(category.items)[0];
  };

  const planAllowed = (categoryId) =>
    categoryId === "sites" || categoryId === "landing" || categoryId === "lojas";

  const currentPlanId = (categoryId) =>
    planAllowed(categoryId) && planSelect && PLANS[planSelect.value]
      ? planSelect.value
      : "none";

  const populateCategories = () => {
    categorySelect.textContent = "";
    Object.entries(CATEGORIES).forEach(([id, category]) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = category.label;
      categorySelect.appendChild(option);
    });
  };

  const populateItems = (categoryId, selectedId) => {
    const category = CATEGORIES[categoryId] || CATEGORIES.sites;
    itemSelect.textContent = "";
    Object.entries(category.items).forEach(([id, item]) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = `${item.label} — ${formatMoney(item.price)}${
        item.recurring ? "/mês" : ""
      }`;
      itemSelect.appendChild(option);
    });
    itemSelect.value = category.items[selectedId]
      ? selectedId
      : Object.keys(category.items)[0];
  };

  const renderAddons = (categoryId, reset) => {
    const previous = reset ? new Set() : new Set(checkedAddons());
    const visible = Object.entries(ADDONS).filter(
      ([, addon]) => addon.group !== categoryId
    );

    extrasBox.textContent = "";
    visible.forEach(([id, addon]) => {
      const label = document.createElement("label");
      label.className = "estimate__check";

      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "estimateExtra";
      input.value = id;
      input.checked = previous.has(id);

      const text = document.createElement("span");
      text.textContent = addon.label;

      const price = document.createElement("small");
      price.textContent = formatMoney(addon.price);
      text.append(" ", price);

      label.append(input, text);
      extrasBox.appendChild(label);
    });

    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "estimate__hint";
      empty.textContent = "sem adicionais para esta categoria.";
      extrasBox.appendChild(empty);
    }
  };

  const buildState = () => {
    const categoryId = currentCategoryId();
    const plan = currentPlanId(categoryId);
    const monthlyContext = categoryId === "mensal" || plan !== "none";

    return {
      v: 3,
      updatedAt: Date.now(),
      client: String(clientInput.value || "").trim().slice(0, 80),
      category: categoryId,
      item: currentItemId(categoryId),
      quantity: parseQuantity(quantityInput.value),
      plan,
      hours: monthlyContext ? parseHours(hoursInput.value) : 0,
      extras: checkedAddons()
    };
  };

  const compute = (state) => {
    const category = CATEGORIES[state.category] || CATEGORIES.sites;
    const item = category.items[state.item] || Object.values(category.items)[0];
    const quantity = parseQuantity(state.quantity);
    const base = item.price * quantity;

    const addons = (state.extras || []).filter(
      (id) => ADDONS[id] && ADDONS[id].group !== state.category
    );
    const addonsTotal = addons.reduce((sum, id) => sum + ADDONS[id].price, 0);

    const plan =
      planAllowed(state.category) && PLANS[state.plan] ? PLANS[state.plan] : null;
    const hours = state.category === "mensal" || plan ? parseHours(state.hours) : 0;
    const monthlyBase = item.recurring ? base : 0;
    const monthlyPlan = plan ? plan.price : 0;
    const monthlyHours = hours * EXTRA_HOUR_RATE;
    const monthly = monthlyBase + monthlyPlan + monthlyHours;
    const oneTime = (item.recurring ? 0 : base) + addonsTotal;

    const lines = [
      {
        label: `${item.label}${quantity > 1 ? ` × ${quantity}` : ""}`,
        value: `${formatMoney(base)}${item.recurring ? " /mês" : ""}`
      }
    ];

    addons.forEach((id) => {
      lines.push({ label: ADDONS[id].label, value: formatMoney(ADDONS[id].price) });
    });

    if (plan) {
      lines.push({ label: plan.label, value: `${formatMoney(plan.price)} /mês` });
    }

    if (hours > 0) {
      lines.push({
        label: `${hours} h extras × ${formatMoney(EXTRA_HOUR_RATE)}`,
        value: `${formatMoney(monthlyHours)} /mês`
      });
    }

    return {
      category,
      item,
      quantity,
      plan,
      hours,
      addons,
      addonsTotal,
      lines,
      monthly,
      oneTime,
      recurring: monthly > 0
    };
  };

  const termsFor = (result) => {
    const parts = [];
    if (result.oneTime > 0) {
      parts.push("projeto: 50% na aprovação + 50% na entrega");
    }
    if (result.monthly > 0) {
      parts.push("mensal: sem fidelidade, aviso prévio de 30 dias");
    }
    parts.push("valores em reais");
    return parts.join(" · ");
  };

  const listJoin = (items) => {
    if (!items.length) return "";
    if (items.length === 1) return items[0];
    return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
  };

  const proposalFor = (state, result) => {
    const client = String(state.client || "").trim();
    const quantity = result.quantity > 1 ? ` × ${result.quantity}` : "";
    const head = client
      ? `Olá! Tudo bem? Separei uma proposta para ${client}:`
      : "Olá! Tudo bem? Separei uma proposta:";

    const lines = [head, ""];
    const itemPrice = formatMoney(result.item.price * result.quantity);
    lines.push(
      `${capitalize(result.item.label)}${quantity}: ${itemPrice}${
        result.item.recurring ? "/mês" : ""
      }.`
    );

    if (result.item.includes.length) {
      lines.push(`Inclui: ${listJoin(result.item.includes)}.`);
    }
    if (result.item.revisions) {
      lines.push(`Revisões: ${result.item.revisions}.`);
    }
    if (result.item.timeline) {
      lines.push(`Prazo: ${result.item.timeline}.`);
    }

    if (result.addons.length) {
      lines.push(
        `Adicionais: ${listJoin(
          result.addons.map((id) => ADDONS[id].label)
        )} — ${formatMoney(result.addonsTotal)}.`
      );
    }

    if (result.plan) {
      lines.push(
        `${capitalize(result.plan.label)}: ${formatMoney(result.plan.price)}/mês — inclui ${listJoin(
          result.plan.includes
        )}.`
      );
    }

    if (result.hours > 0) {
      lines.push(
        `Horas extras: ${result.hours} h × ${formatMoney(
          EXTRA_HOUR_RATE
        )} = ${formatMoney(result.hours * EXTRA_HOUR_RATE)}/mês.`
      );
    }

    if (result.oneTime > 0) {
      lines.push(`Total do projeto: ${formatMoney(result.oneTime)}.`);
    }
    if (result.monthly > 0) {
      lines.push(`Total mensal: ${formatMoney(result.monthly)}/mês.`);
    }

    lines.push(`Condições: ${termsFor(result)}.`);
    if (result.category.note) lines.push(result.category.note);
    lines.push(
      "",
      "Os valores são uma referência e ficam válidos por 7 dias. Se quiser, detalho o escopo e o próximo passo."
    );

    return lines.join("\n");
  };

  const syncFields = (state) => {
    const allowed = planAllowed(state.category);
    if (planField) planField.hidden = !allowed;
    if (planSelect && !allowed) planSelect.value = "none";

    const monthlyContext = state.category === "mensal" || state.plan !== "none";
    if (hoursField) hoursField.hidden = !monthlyContext;
    if (rowNode) rowNode.classList.toggle("is-hours", monthlyContext);
    if (!monthlyContext && hoursInput && hoursInput.value !== "0") {
      hoursInput.value = "0";
    }
  };

  const render = () => {
    const state = buildState();
    syncFields(state);
    const result = compute(state);

    if (rangeNode) {
      rangeNode.textContent =
        result.oneTime > 0 ? formatMoney(result.oneTime) : formatMoney(result.monthly);
    }

    if (unitNode) {
      if (result.oneTime > 0 && result.monthly > 0) {
        unitNode.textContent = `+ ${formatMoney(result.monthly)} /mês`;
      } else if (result.oneTime > 0) {
        unitNode.textContent =
          "projeto único · 50% na aprovação + 50% na entrega";
      } else {
        unitNode.textContent =
          "por mês · sem fidelidade · aviso prévio de 30 dias";
      }
    }

    if (suggestedNode) {
      if (result.oneTime > 0) {
        suggestedNode.textContent = `entrada de 50%: ${formatMoney(
          result.oneTime / 2
        )}`;
      } else if (state.category === "mensal") {
        suggestedNode.textContent = "inclui hospedagem compartilhada e SSL";
      } else {
        suggestedNode.textContent = "valor mensal";
      }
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

    if (includesNode) {
      includesNode.textContent = "";
      result.item.includes.forEach((text) => {
        const item = document.createElement("li");
        item.textContent = text;
        includesNode.appendChild(item);
      });
      includesNode.hidden = result.item.includes.length === 0;
    }

    if (itemHint) {
      itemHint.textContent = [
        result.item.summary,
        result.item.revisions,
        result.item.timeline
      ]
        .filter(Boolean)
        .join(" · ");
    }

    if (categoryNote) categoryNote.textContent = result.category.note || "";
    if (termsNode) termsNode.textContent = termsFor(result);

    const proposal = proposalFor(state, result);
    if (proposalNode) {
      proposalNode.textContent = proposal;
      proposalNode
        .closest(".estimate__proposal")
        .classList.toggle("has-result", Boolean(proposal));
    }

    if (badgeNode) {
      badgeNode.textContent =
        result.oneTime > 0 && result.monthly > 0
          ? "projeto + mensal"
          : result.monthly > 0
            ? "mensal"
            : "tabela";
    }

    return { state, result, proposal };
  };

  const setDefaults = () => {
    categorySelect.value = "sites";
    populateItems("sites", "");
    quantityInput.value = "1";
    if (planSelect) planSelect.value = "none";
    if (hoursInput) hoursInput.value = "0";
    renderAddons("sites");
  };

  const applyState = (state) => {
    if (!state || typeof state !== "object" || state.v !== 3) return false;

    const categoryId = CATEGORIES[state.category] ? state.category : "sites";
    const category = CATEGORIES[categoryId];

    restoring = true;
    clientInput.value = String(state.client || "").slice(0, 80);
    categorySelect.value = categoryId;
    populateItems(categoryId, state.item);
    quantityInput.value = String(parseQuantity(state.quantity));
    if (planSelect) {
      planSelect.value = PLANS[state.plan] ? state.plan : "none";
    }
    if (hoursInput) hoursInput.value = String(parseHours(state.hours));
    renderAddons(categoryId);

    const extras = Array.isArray(state.extras) ? state.extras : [];
    extrasBox.querySelectorAll('input[type="checkbox"]').forEach((box) => {
      box.checked = extras.includes(box.value);
    });

    if (!category.items[state.item]) {
      itemSelect.value = Object.keys(category.items)[0];
    }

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
      if (!remote || typeof remote !== "object" || remote.v !== 3) {
        if (stateUpdatedAt) queueCloud();
        return;
      }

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
      setStatus(
        "não foi possível copiar. selecione o texto e copie manualmente.",
        true
      );
    }
  };

  categorySelect.addEventListener("change", () => {
    const categoryId = currentCategoryId();
    populateItems(categoryId, "");
    quantityInput.value = "1";
    renderAddons(categoryId, true);
    render();
    queueSave();
  });

  itemSelect.addEventListener("change", () => {
    render();
    queueSave();
  });

  clientInput.addEventListener("input", () => {
    render();
    queueSave();
  });

  quantityInput.addEventListener("input", () => {
    const parsed = parseQuantity(quantityInput.value);
    if (quantityInput.value !== "" && parsed !== Number(quantityInput.value)) {
      quantityInput.value = String(parsed);
    }
    render();
    queueSave();
  });

  quantityInput.addEventListener("change", () => {
    quantityInput.value = String(parseQuantity(quantityInput.value));
    render();
    queueSave();
  });

  if (hoursInput) {
    hoursInput.addEventListener("input", () => {
      const parsed = parseHours(hoursInput.value);
      if (hoursInput.value !== "" && parsed !== Number(hoursInput.value)) {
        hoursInput.value = String(parsed);
      }
      render();
      queueSave();
    });

    hoursInput.addEventListener("change", () => {
      hoursInput.value = String(parseHours(hoursInput.value));
      render();
      queueSave();
    });
  }

  if (planSelect) {
    planSelect.addEventListener("change", () => {
      render();
      queueSave();
    });
  }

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
      setDefaults();
      render();
      saveState();
      setStatus("tabela restaurada.");
    });
  }

  const isOpen = () => root.classList.contains("is-open");

  const open = () => {
    window.clearTimeout(closeTimer);
    closeToken += 1;

    const saved = readState();
    if (!saved || !applyState(saved)) {
      setDefaults();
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

  populateCategories();
  const saved = readState();
  if (!saved || !applyState(saved)) {
    setDefaults();
  }

  render();
  setNote("salvo neste navegador.");
})();
