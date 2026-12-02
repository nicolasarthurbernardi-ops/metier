/* metier — estúdio social
   Gera imagens e vídeos de posts no próprio navegador, sem servidor.
   Tudo é desenhado em canvas e baixado localmente. */

(function () {
  "use strict";

  const studio = document.getElementById("studio");
  if (!studio) return;

  const canvas = document.getElementById("studioCanvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const closeButton = document.getElementById("studioClose");
  const controls = studio.querySelector(".studio__controls");
  const serviceSelect = document.getElementById("studioService");
  const titleInput = document.getElementById("studioTitleInput");
  const descInput = document.getElementById("studioDesc");
  const ctaInput = document.getElementById("studioCta");
  const handleInput = document.getElementById("studioHandle");
  const backgroundSelect = document.getElementById("studioBackground");
  const fontSelect = document.getElementById("studioFont");
  const impactSelect = document.getElementById("studioImpact");
  const accentInput = document.getElementById("studioAccent");
  const accentAuto = document.getElementById("studioAccentAuto");
  const aiButton = document.getElementById("studioAi");
  const aiStatus = document.getElementById("studioAiStatus");
  const suggestionsBox = document.getElementById("studioSuggestions");
  const surpriseButton = document.getElementById("studioSurprise");
  const logoInput = document.getElementById("studioLogoInput");
  const logoName = document.getElementById("studioLogoName");
  const logoClear = document.getElementById("studioLogoClear");
  const bgInput = document.getElementById("studioBgInput");
  const bgName = document.getElementById("studioBgName");
  const bgClear = document.getElementById("studioBgClear");
  const resetButton = document.getElementById("studioReset");
  const imageButton = document.getElementById("studioImage");
  const videoButton = document.getElementById("studioVideo");
  const statusNode = document.getElementById("studioStatus");
  const progress = document.getElementById("studioProgress");
  const progressBar = document.getElementById("studioProgressBar");
  const sizeNode = document.getElementById("studioSize");
  const formatButtons = Array.from(studio.querySelectorAll("[data-studio-format]"));
  const modelButtons = Array.from(studio.querySelectorAll("[data-studio-model]"));
  const themeButtons = Array.from(studio.querySelectorAll("[data-studio-theme]"));

  const STORAGE = "metier.studio.v1";
  const IMAGE_STORAGE = "metier.studio.images.v1";
  const IMAGE_LIMIT = 2600000;
  const DEFAULT_STATUS = "imagem png · vídeo mp4 6s · sem áudio";
  const VIDEO_MS = 6000;
  const VIDEO_BITRATE = 9000000;
  const MIMES = [
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4;codecs=avc1.4D401F",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm"
  ];

  const AI_ENDPOINT = "https://text.pollinations.ai/openai";
  const AI_MODEL = "openai-fast";
  const AI_SYSTEM = [
    "Você é diretor de criação e copywriter da metier, um estúdio de presença digital.",
    "Escreva manchetes curtas em português do Brasil para posts de Instagram.",
    "Cada manchete deve ter no máximo 7 palavras, tom confiante, elegante e direto.",
    "Use tensão, contraste, pergunta ou promessa concreta para prender a atenção.",
    "Não use emojis, hashtags, numeração, aspas, asteriscos, markdown ou ponto final.",
    "Não invente preços, prazos, resultados, clientes ou promessas absolutas.",
    "Entregue exatamente 5 manchetes, uma por linha, sem repetir ideia."
  ].join(" ");

  const FONTS = {
    archivo: {
      label: "archivo",
      display: '"Archivo", "Helvetica Neue", Arial, sans-serif',
      body: '"Archivo", "Helvetica Neue", Arial, sans-serif'
    },
    editorial: {
      label: "editorial",
      display: '"Playfair Display", Georgia, "Times New Roman", serif',
      body: '"Archivo", "Helvetica Neue", Arial, sans-serif'
    },
    impacto: {
      label: "impacto",
      display: '"Bebas Neue", Impact, "Arial Narrow", sans-serif',
      body: '"Archivo", "Helvetica Neue", Arial, sans-serif'
    },
    mono: {
      label: "mono",
      display: '"Space Mono", "Courier New", monospace',
      body: '"Space Mono", "Courier New", monospace'
    }
  };

  const BACKGROUNDS = {
    auto: "automático",
    grid: "grade",
    aurora: "aurora",
    halo: "halo",
    waves: "ondas",
    blocks: "blocos",
    paper: "papel",
    clean: "limpo"
  };

  const IMPACTS = {
    sutil: { label: "sutil", titleScale: 0.86, weight: 700, bar: 0, glow: 0.55 },
    equilibrado: { label: "equilibrado", titleScale: 1, weight: 700, bar: 3, glow: 1 },
    forte: { label: "forte", titleScale: 1.16, weight: 800, bar: 7, glow: 1.5 }
  };

  const LOCAL_HEADLINES = {
    sites: [
      "Seu site precisa vender.",
      "Presença que fecha negócio.",
      "A primeira impressão agora é digital.",
      "Um site à altura da sua marca.",
      "Menos vitrine. Mais resultado.",
      "O cliente procura. Seu site responde.",
      "Sua marca merece mais que um template.",
      "Clareza para vender melhor."
    ],
    landing: [
      "Uma página. Um objetivo.",
      "Tráfego sem conversão é custo.",
      "Transforme visita em conversa.",
      "Cada seção com uma missão.",
      "Menos distração. Mais decisão.",
      "A página que conduz o próximo passo.",
      "Seu anúncio merece uma boa chegada.",
      "Clique, leia, chame."
    ],
    video: [
      "Seu primeiro segundo decide.",
      "Vídeo que segura o dedo.",
      "Corta o excesso. Mantém a atenção.",
      "A marca aparece. A história fica.",
      "Som, ritmo e intenção.",
      "Um vídeo não precisa ser longo.",
      "O feed passa. O vídeo prende.",
      "Movimento com propósito."
    ],
    design: [
      "Design que para o scroll.",
      "Antes de ler, o olho sente.",
      "Uma arte não pode ser invisível.",
      "Hierarquia para chamar atenção.",
      "Cor, forma e intenção.",
      "O detalhe que muda a leitura.",
      "Sua marca vista de outro jeito.",
      "Estética que trabalha por você."
    ],
    identidade: [
      "Sua marca lembrada.",
      "Uma marca não se improvisa.",
      "Antes do logo, a ideia.",
      "Reconhecimento em cada detalhe.",
      "A identidade que sustenta o negócio.",
      "Sua marca tem uma assinatura?",
      "Consistência também é estratégia.",
      "Do símbolo ao sistema."
    ],
    lojas: [
      "Sua loja aberta 24h.",
      "Vender online sem complicação.",
      "O produto certo no lugar certo.",
      "Uma vitrine que não fecha.",
      "Do carrinho ao reencontro.",
      "Sua loja precisa parecer confiável.",
      "Compra simples. Marca forte.",
      "Mais pedidos. Menos atrito."
    ],
    precos: [
      "Orçamento claro. Sem surpresa.",
      "O preço certo para o projeto certo.",
      "Escopo definido. Conversa limpa.",
      "Quanto custa sair do improviso?",
      "Investimento sob medida.",
      "Sem pacote genérico.",
      "Primeiro o objetivo. Depois o valor.",
      "Transparência também é design."
    ],
    custom: [
      "Sua ideia merece forma.",
      "O que sua marca ainda não disse?",
      "Criatividade com direção.",
      "Do briefing ao inesperado.",
      "Um projeto com a sua assinatura.",
      "O próximo passo pode ser outro.",
      "Menos óbvio. Mais seu.",
      "Tudo começa com uma pergunta."
    ]
  };

  const FORMATS = {
    feed: {
      w: 1080,
      h: 1350,
      label: "feed",
      ratio: "4:5",
      meta: "feed · 4:5",
      safeTop: 84,
      safeBottom: 84
    },
    story: {
      w: 1080,
      h: 1920,
      label: "story",
      ratio: "9:16",
      meta: "story / reels · 9:16",
      safeTop: 210,
      safeBottom: 250
    },
    square: {
      w: 1080,
      h: 1080,
      label: "post",
      ratio: "1:1",
      meta: "post · 1:1",
      safeTop: 76,
      safeBottom: 76
    }
  };

  const SERVICES = [
    {
      id: "sites",
      index: "01",
      label: "desenvolvimento de sites",
      kicker: "desenvolvimento de sites",
      title: "Sites que vendem.",
      desc: "Criação de sites modernos, profissionais e personalizados para empresas, marcas e projetos.",
      short: "sites"
    },
    {
      id: "landing",
      index: "02",
      label: "landing pages",
      kicker: "landing pages",
      title: "Páginas que convertem.",
      desc: "Páginas estratégicas focadas em apresentar produtos, divulgar serviços e conquistar clientes.",
      short: "landing pages"
    },
    {
      id: "video",
      index: "03",
      label: "edição de vídeos",
      kicker: "edição de vídeos",
      title: "Vídeos que prendem.",
      desc: "Edição profissional de vídeos para redes sociais, anúncios, apresentações e conteúdo digital.",
      short: "vídeos"
    },
    {
      id: "design",
      index: "04",
      label: "design gráfico",
      kicker: "design gráfico",
      title: "Design que posiciona.",
      desc: "Criação de artes, banners, logotipos e materiais visuais para a sua marca.",
      short: "design"
    },
    {
      id: "identidade",
      index: "05",
      label: "identidade visual",
      kicker: "identidade visual",
      title: "Marcas que ficam.",
      desc: "Desenvolvimento de uma identidade visual única, com cores, tipografia e elementos que representam a sua marca.",
      short: "identidade"
    },
    {
      id: "lojas",
      index: "06",
      label: "lojas virtuais",
      kicker: "lojas virtuais",
      title: "Lojas que vendem online.",
      desc: "Criação de lojas online para apresentar produtos e facilitar vendas pela internet.",
      short: "lojas virtuais"
    },
    {
      id: "precos",
      index: "07",
      label: "preços negociáveis",
      kicker: "preços negociáveis",
      title: "Orçamento sob medida.",
      desc: "Valores negociáveis, definidos conforme a complexidade, as funcionalidades e as necessidades de cada projeto.",
      short: "orçamento"
    },
    {
      id: "custom",
      index: "—",
      label: "personalizado",
      kicker: "projeto personalizado",
      title: "Sua ideia, nossa criação.",
      desc: "Conte o que a sua marca precisa e a metier transforma a ideia em presença digital.",
      short: "projeto"
    }
  ];

  const CARD_SERVICES = SERVICES.filter((item) =>
    ["sites", "landing", "video", "design", "identidade", "lojas"].includes(item.id)
  );

  const THEMES = {
    noir: {
      bg: "#050506",
      ink: "#f4f5f6",
      soft: "rgba(244, 245, 246, 0.66)",
      faint: "rgba(244, 245, 246, 0.34)",
      line: "rgba(197, 214, 228, 0.18)",
      lineSoft: "rgba(197, 214, 228, 0.08)",
      accent: "#cfdae5",
      glow: "rgba(186, 206, 224, 0.2)",
      card: "rgba(255, 255, 255, 0.04)",
      pillFill: "#f1f4f6",
      pillText: "#07090b",
      grid: "rgba(255, 255, 255, 0.032)",
      shadow: "rgba(0, 0, 0, 0.55)",
      stops: ["#050506", "#080b0e", "#040506"],
      light: false
    },
    prata: {
      bg: "#e7e8ea",
      ink: "#08090b",
      soft: "rgba(8, 9, 11, 0.66)",
      faint: "rgba(8, 9, 11, 0.34)",
      line: "rgba(8, 9, 11, 0.18)",
      lineSoft: "rgba(8, 9, 11, 0.08)",
      accent: "#38434b",
      glow: "rgba(255, 255, 255, 0.7)",
      card: "rgba(255, 255, 255, 0.44)",
      pillFill: "#0a0b0c",
      pillText: "#f6f7f8",
      grid: "rgba(8, 9, 11, 0.05)",
      shadow: "rgba(20, 24, 28, 0.16)",
      stops: ["#f4f4f5", "#e1e3e6", "#f0f0f1"],
      light: true
    },
    gelo: {
      bg: "#04070a",
      ink: "#f1f6fa",
      soft: "rgba(224, 237, 247, 0.64)",
      faint: "rgba(224, 237, 247, 0.32)",
      line: "rgba(166, 190, 212, 0.26)",
      lineSoft: "rgba(166, 190, 212, 0.1)",
      accent: "#a6bed4",
      glow: "rgba(112, 166, 206, 0.24)",
      card: "rgba(166, 190, 212, 0.055)",
      pillFill: "#dfeaf3",
      pillText: "#060a0e",
      grid: "rgba(166, 190, 212, 0.045)",
      shadow: "rgba(0, 0, 0, 0.55)",
      stops: ["#03060a", "#07111a", "#04070a"],
      light: false
    },
    areia: {
      bg: "#efe7da",
      ink: "#17120d",
      soft: "rgba(23, 18, 13, 0.7)",
      faint: "rgba(23, 18, 13, 0.38)",
      line: "rgba(23, 18, 13, 0.2)",
      lineSoft: "rgba(23, 18, 13, 0.08)",
      accent: "#8c5a2b",
      glow: "rgba(255, 244, 218, 0.8)",
      card: "rgba(255, 255, 255, 0.42)",
      pillFill: "#17120d",
      pillText: "#f8f1e6",
      grid: "rgba(23, 18, 13, 0.05)",
      shadow: "rgba(60, 40, 20, 0.18)",
      stops: ["#f5efe4", "#e7dccb", "#f1e9dc"],
      light: true
    },
    vinho: {
      bg: "#1a0709",
      ink: "#f6eeea",
      soft: "rgba(246, 238, 234, 0.68)",
      faint: "rgba(246, 238, 234, 0.34)",
      line: "rgba(230, 190, 180, 0.2)",
      lineSoft: "rgba(230, 190, 180, 0.08)",
      accent: "#d9a06f",
      glow: "rgba(170, 60, 65, 0.28)",
      card: "rgba(255, 255, 255, 0.045)",
      pillFill: "#f3e6d6",
      pillText: "#1a0709",
      grid: "rgba(255, 200, 190, 0.035)",
      shadow: "rgba(0, 0, 0, 0.55)",
      stops: ["#23090c", "#120406", "#1d0709"],
      light: false
    },
    floresta: {
      bg: "#04100c",
      ink: "#eef6f0",
      soft: "rgba(238, 246, 240, 0.66)",
      faint: "rgba(238, 246, 240, 0.32)",
      line: "rgba(170, 210, 180, 0.2)",
      lineSoft: "rgba(170, 210, 180, 0.08)",
      accent: "#a9d0b1",
      glow: "rgba(70, 160, 110, 0.24)",
      card: "rgba(255, 255, 255, 0.04)",
      pillFill: "#e7f3e9",
      pillText: "#04100c",
      grid: "rgba(170, 210, 180, 0.04)",
      shadow: "rgba(0, 0, 0, 0.55)",
      stops: ["#061710", "#030d09", "#05130e"],
      light: false
    },
    cobalto: {
      bg: "#040a18",
      ink: "#eef4ff",
      soft: "rgba(238, 244, 255, 0.66)",
      faint: "rgba(238, 244, 255, 0.32)",
      line: "rgba(150, 190, 255, 0.2)",
      lineSoft: "rgba(150, 190, 255, 0.08)",
      accent: "#8bb7ff",
      glow: "rgba(70, 130, 255, 0.28)",
      card: "rgba(255, 255, 255, 0.045)",
      pillFill: "#eaf1ff",
      pillText: "#040a18",
      grid: "rgba(150, 190, 255, 0.04)",
      shadow: "rgba(0, 0, 0, 0.55)",
      stops: ["#071329", "#030815", "#050b1b"],
      light: false
    },
    solar: {
      bg: "#f2c445",
      ink: "#171005",
      soft: "rgba(23, 16, 5, 0.72)",
      faint: "rgba(23, 16, 5, 0.38)",
      line: "rgba(23, 16, 5, 0.2)",
      lineSoft: "rgba(23, 16, 5, 0.08)",
      accent: "#7a2d00",
      glow: "rgba(255, 245, 190, 0.74)",
      card: "rgba(255, 255, 255, 0.34)",
      pillFill: "#171005",
      pillText: "#ffdf77",
      grid: "rgba(23, 16, 5, 0.06)",
      shadow: "rgba(90, 60, 10, 0.2)",
      stops: ["#f7d765", "#efbf37", "#f5cd50"],
      light: true
    },
    grafite: {
      bg: "#2a2c2e",
      ink: "#f3f4f5",
      soft: "rgba(243, 244, 245, 0.68)",
      faint: "rgba(243, 244, 245, 0.34)",
      line: "rgba(255, 255, 255, 0.18)",
      lineSoft: "rgba(255, 255, 255, 0.08)",
      accent: "#d6d9dc",
      glow: "rgba(255, 255, 255, 0.14)",
      card: "rgba(255, 255, 255, 0.05)",
      pillFill: "#f2f3f4",
      pillText: "#202224",
      grid: "rgba(255, 255, 255, 0.04)",
      shadow: "rgba(0, 0, 0, 0.3)",
      stops: ["#34373a", "#232527", "#2d3032"],
      light: false
    }
  };

  const DEFAULTS = {
    format: "feed",
    model: "servico",
    theme: "noir",
    font: "archivo",
    background: "auto",
    impact: "equilibrado",
    accent: "",
    service: "sites",
    title: "Sites que vendem.",
    desc: "Criação de sites modernos, profissionais e personalizados para empresas, marcas e projetos.",
    cta: "chame no direct",
    handle: "@metier"
  };

  let state = Object.assign({}, DEFAULTS, { logoImage: null, bgImage: null });
  let recording = false;
  let recorder = null;
  let recChunks = [];
  let recMime = "";
  let closeTimer = 0;
  let closeToken = 0;
  let saveTimer = 0;
  let cloudTimer = 0;
  let cloudBusy = false;
  let stateUpdatedAt = 0;
  let renderQueued = false;
  let aiBusy = false;
  let aiCooldownUntil = 0;
  let aiToken = 0;
  let noisePattern = null;
  let particles = makeParticles();
  let W = 1080;
  let H = 1350;
  let format = FORMATS.feed;
  let theme = THEMES.noir;
  let margin = 81;
  let topSafe = 84;
  let bottomSafe = 84;

  const currentService = () =>
    SERVICES.find((item) => item.id === state.service) || SERVICES[0];

  const setStatus = (message, isError) => {
    if (!statusNode) return;
    statusNode.textContent = message || "";
    statusNode.classList.toggle("is-error", Boolean(isError));
  };

  const setAiStatus = (message, isError) => {
    if (!aiStatus) return;
    aiStatus.textContent = message || "";
    aiStatus.classList.toggle("is-error", Boolean(isError));
  };

  const setProgress = (value) => {
    if (!progressBar) return;
    progressBar.style.width = `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
  };

  const readStoredImages = () => {
    try {
      const raw = JSON.parse(window.localStorage.getItem(IMAGE_STORAGE) || "null");
      return raw && typeof raw === "object" ? raw : {};
    } catch (error) {
      return {};
    }
  };

  const writeStoredImages = (images) => {
    try {
      const raw = JSON.stringify(images);
      if (raw.length > IMAGE_LIMIT) return false;
      window.localStorage.setItem(IMAGE_STORAGE, raw);
      return true;
    } catch (error) {
      return false;
    }
  };

  const storeImage = (slot, data, name) => {
    const images = readStoredImages();
    if (!data) delete images[slot];
    else images[slot] = { data, name: String(name || "").slice(0, 80) };

    const saved = writeStoredImages(images);
    if (!saved) {
      delete images[slot];
      writeStoredImages(images);
    }
    return saved;
  };

  const clearStoredImages = () => {
    try {
      window.localStorage.removeItem(IMAGE_STORAGE);
    } catch (error) {}
  };

  const compressImage = (image, slot) => {
    const sourceW = image.naturalWidth || image.width;
    const sourceH = image.naturalHeight || image.height;
    if (!sourceW || !sourceH) return "";

    const max = slot === "logo" ? 900 : 1400;
    const scale = Math.min(1, max / Math.max(sourceW, sourceH));
    const surface = document.createElement("canvas");
    surface.width = Math.max(1, Math.round(sourceW * scale));
    surface.height = Math.max(1, Math.round(sourceH * scale));

    const paint = surface.getContext("2d");
    if (!paint) return "";
    paint.drawImage(image, 0, 0, surface.width, surface.height);

    try {
      return surface.toDataURL("image/webp", 0.84);
    } catch (error) {
      return "";
    }
  };

  const restoreStoredImages = () => {
    const images = readStoredImages();
    [
      ["logo", "logoImage", logoName, logoClear],
      ["bg", "bgImage", bgName, bgClear]
    ].forEach(([slot, key, nameNode, clearNode]) => {
      const item = images[slot];
      if (!item || typeof item.data !== "string") return;
      if (item.data.indexOf("data:image/") !== 0) return;

      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        state[key] = image;
        if (nameNode) {
          const label = item.name || "imagem salva";
          nameNode.textContent = label;
          nameNode.title = label;
        }
        if (clearNode) clearNode.hidden = false;
        requestRender();
      };
      image.src = item.data;
    });
  };

  const setRecording = (active) => {
    recording = active;
    studio.classList.toggle("is-recording", active);
    document.documentElement.classList.toggle("studio-recording", active);
    if (imageButton) imageButton.disabled = active;
    if (videoButton) {
      videoButton.disabled = active;
      videoButton.textContent = active ? "gravando…" : "criar vídeo 6s";
    }
    if (closeButton) closeButton.disabled = active;
    if (resetButton) resetButton.disabled = active;
    if (controls) controls.inert = active;
    if (progress) progress.hidden = !active;
    if (!active) setProgress(0);
  };

  const pickMime = () => {
    if (typeof MediaRecorder === "undefined") return "";
    return MIMES.find((type) => MediaRecorder.isTypeSupported(type)) || "";
  };

  const slug = (value) => {
    const clean = String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 42);
    return clean || "metier";
  };

  const download = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const filename = (extension) =>
    `metier-${slug(state.title)}-${state.format}.${extension}`;

  const requestRender = () => {
    if (recording || renderQueued) return;
    setStatus(DEFAULT_STATUS);
    renderQueued = true;
    window.requestAnimationFrame(() => {
      renderQueued = false;
      render(0, false);
    });
  };

  const studioPayload = () => ({
    format: state.format,
    model: state.model,
    theme: state.theme,
    font: state.font,
    background: state.background,
    impact: state.impact,
    accent: state.accent,
    service: state.service,
    title: state.title,
    desc: state.desc,
    cta: state.cta,
    handle: state.handle,
    updatedAt: Date.now()
  });

  const writeLocalState = (payload) => {
    try {
      window.localStorage.setItem(STORAGE, JSON.stringify(payload));
      return true;
    } catch (error) {
      return false;
    }
  };

  const applySavedState = (saved) => {
    if (!saved || typeof saved !== "object") return;

    if (FORMATS[saved.format]) state.format = saved.format;
    if (["servico", "capa", "cartaz", "frase"].includes(saved.model)) state.model = saved.model;
    if (THEMES[saved.theme]) state.theme = saved.theme;
    if (FONTS[saved.font]) state.font = saved.font;
    if (BACKGROUNDS[saved.background]) state.background = saved.background;
    if (IMPACTS[saved.impact]) state.impact = saved.impact;
    if (typeof saved.accent === "string" && /^#[0-9a-f]{6}$/i.test(saved.accent)) {
      state.accent = saved.accent;
    }
    if (SERVICES.some((item) => item.id === saved.service)) state.service = saved.service;
    ["title", "desc", "cta", "handle"].forEach((key) => {
      if (typeof saved[key] === "string") {
        state[key] = saved[key].slice(0, key === "desc" ? 240 : 80);
      }
    });

    stateUpdatedAt = Number(saved.updatedAt) || 0;
  };

  const studioCloudKey = () => {
    const email =
      (window.MetierCloud && window.MetierCloud.email && window.MetierCloud.email()) ||
      (window.MetierAuth &&
        window.MetierAuth.session &&
        window.MetierAuth.session() &&
        window.MetierAuth.session().user &&
        window.MetierAuth.session().user.email) ||
      "";
    return email ? `studio:${String(email).toLowerCase()}` : "";
  };

  const pushCloud = async (payload) => {
    if (cloudBusy) return;
    if (!window.MetierCloud || typeof window.MetierCloud.push !== "function") return;
    if (typeof window.MetierCloud.enabled === "function" && !window.MetierCloud.enabled()) {
      return;
    }

    const key = studioCloudKey();
    if (!key) return;

    cloudBusy = true;
    try {
      const result = await window.MetierCloud.push(key, payload);
      if (result.ok) stateUpdatedAt = Number(payload.updatedAt) || stateUpdatedAt;
    } catch (error) {
      /* a cópia local continua válida */
    } finally {
      cloudBusy = false;
    }
  };

  const queueCloud = (payload) => {
    window.clearTimeout(cloudTimer);
    cloudTimer = window.setTimeout(() => {
      void pushCloud(payload);
    }, 1200);
  };

  const saveState = () => {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const payload = studioPayload();
      stateUpdatedAt = payload.updatedAt;
      writeLocalState(payload);
      queueCloud(payload);
    }, 260);
  };

  const queueSave = () => {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveState, 320);
  };

  const pullCloud = async () => {
    if (!window.MetierCloud || typeof window.MetierCloud.pull !== "function") return;
    if (typeof window.MetierCloud.enabled === "function" && !window.MetierCloud.enabled()) {
      return;
    }

    const key = studioCloudKey();
    if (!key) return;

    try {
      const result = await window.MetierCloud.pull(key);
      if (!result.ok) return;

      if (!result.row) {
        if (stateUpdatedAt) queueCloud(studioPayload());
        return;
      }

      const remote = result.row.payload;
      if (!remote || typeof remote !== "object") return;

      const remoteAt = Number(remote.updatedAt) || 0;

      if (remoteAt > stateUpdatedAt) {
        applySavedState(remote);
        writeLocalState(remote);
        syncControls();
        requestRender();
      } else if (stateUpdatedAt > remoteAt) {
        queueCloud(studioPayload());
      }
    } catch (error) {
      /* sem nuvem: o estado local permanece */
    }
  };

  const loadState = () => {
    let saved = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(STORAGE) || "null");
    } catch (error) {
      saved = null;
    }
    applySavedState(saved);
  };

  const syncControls = () => {
    if (serviceSelect) serviceSelect.value = state.service;
    if (titleInput) titleInput.value = state.title;
    if (descInput) descInput.value = state.desc;
    if (ctaInput) ctaInput.value = state.cta;
    if (handleInput) handleInput.value = state.handle;
    if (backgroundSelect) backgroundSelect.value = state.background;
    if (fontSelect) fontSelect.value = state.font;
    if (impactSelect) impactSelect.value = state.impact;
    if (accentInput) {
      accentInput.value = state.accent || (THEMES[state.theme] || THEMES.noir).accent;
    }

    formatButtons.forEach((button) => {
      const active = button.dataset.studioFormat === state.format;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    modelButtons.forEach((button) => {
      const active = button.dataset.studioModel === state.model;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    themeButtons.forEach((button) => {
      const active = button.dataset.studioTheme === state.theme;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    const nextFormat = FORMATS[state.format];
    if (sizeNode) sizeNode.textContent = `${nextFormat.w} × ${nextFormat.h}`;
    canvas.setAttribute(
      "aria-label",
      `prévia do post ${nextFormat.label} ${nextFormat.ratio}`
    );
  };

  const applyService = (id, updateFields) => {
    const preset = SERVICES.find((item) => item.id === id) || SERVICES[0];
    state.service = preset.id;
    if (updateFields) {
      state.title = preset.title;
      state.desc = preset.desc;
      if (titleInput) titleInput.value = preset.title;
      if (descInput) descInput.value = preset.desc;
    }
  };

  const setFormat = (value) => {
    if (!FORMATS[value] || state.format === value) return;
    state.format = value;
    syncControls();
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const setModel = (value) => {
    if (!["servico", "capa", "cartaz", "frase"].includes(value) || state.model === value) return;
    state.model = value;
    syncControls();
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const setTheme = (value) => {
    if (!THEMES[value] || state.theme === value) return;
    state.theme = value;
    syncControls();
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const setBackground = (value) => {
    if (!BACKGROUNDS[value] || state.background === value) return;
    state.background = value;
    syncControls();
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const setFontStyle = (value) => {
    if (!FONTS[value] || state.font === value) return;
    state.font = value;
    syncControls();
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const setImpact = (value) => {
    if (!IMPACTS[value] || state.impact === value) return;
    state.impact = value;
    syncControls();
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const setAccent = (value) => {
    const next = /^#[0-9a-f]{6}$/i.test(String(value || "")) ? String(value) : "";
    if (state.accent === next) return;
    state.accent = next;
    syncControls();
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const shuffle = (list) => {
    const copy = list.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
  };

  const localHeadlines = () => {
    const pool = LOCAL_HEADLINES[state.service] || LOCAL_HEADLINES.custom;
    const current = String(state.title || "").trim().toLowerCase();
    const fresh = pool.filter((line) => line.trim().toLowerCase() !== current);
    return shuffle(fresh.length >= 5 ? fresh : pool).slice(0, 5);
  };

  const cleanHeadline = (value) =>
    String(value || "")
      .replace(/^\s*(?:[-*•–—]|\d+[.)])\s*/, "")
      .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const parseHeadlines = (text) => {
    const seen = new Set();
    const items = [];
    String(text || "")
      .split(/\r?\n/)
      .forEach((raw) => {
        const line = cleanHeadline(raw);
        if (line.length < 8 || line.length > 80) return;
        if (/^(manchete|t[íi]tulo|op[çc][ãa]o)\s*[:\-]/i.test(line)) return;
        if (/[#*_`]/.test(line)) return;
        const key = line.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        items.push(line);
      });
    return items.slice(0, 5);
  };

  const applyHeadline = (line, button) => {
    state.title = line;
    if (titleInput) titleInput.value = line;
    if (suggestionsBox) {
      Array.from(suggestionsBox.children).forEach((node) => {
        node.classList.toggle("is-active", node === button);
      });
    }
    setStatus(DEFAULT_STATUS);
    render(0, false);
    saveState();
  };

  const showSuggestions = (lines) => {
    if (!suggestionsBox) return;
    suggestionsBox.textContent = "";
    lines.forEach((line) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "studio__suggestion";
      button.textContent = line;
      button.addEventListener("click", () => applyHeadline(line, button));
      suggestionsBox.appendChild(button);
    });
    suggestionsBox.hidden = lines.length === 0;
  };

  const generateHeadlines = async () => {
    if (aiBusy) return;
    const now = Date.now();
    const token = ++aiToken;
    const fallback = localHeadlines();

    if (aiCooldownUntil > now) {
      const seconds = Math.ceil((aiCooldownUntil - now) / 1000);
      showSuggestions(fallback);
      setAiStatus(`modo local · ia em ${seconds}s`);
      return;
    }

    aiBusy = true;
    if (aiButton) {
      aiButton.disabled = true;
      aiButton.textContent = "pensando...";
      aiButton.setAttribute("aria-busy", "true");
    }
    setAiStatus("lendo o briefing...");
    setStatus("gerando manchetes com ia...");

    try {
      if (navigator.onLine === false) throw new Error("offline");

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 35000);
      let response;

      try {
        response = await fetch(AI_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: AI_MODEL,
            messages: [
              { role: "system", content: AI_SYSTEM },
              {
                role: "user",
                content: [
                  `Serviço: ${currentService().label}`,
                  `Formato: ${(FORMATS[state.format] || FORMATS.feed).label} ${(FORMATS[state.format] || FORMATS.feed).ratio}`,
                  `Título atual: ${String(state.title || "").trim() || "sem título"}`,
                  `Texto atual: ${String(state.desc || "").trim() || "sem texto"}`,
                  `CTA atual: ${String(state.cta || "").trim() || "sem cta"}`,
                  "Gere 5 manchetes novas para este post, sem repetir o título atual."
                ].join("\n")
              }
            ],
            temperature: 0.92,
            max_tokens: 320
          }),
          signal: controller.signal
        });
      } finally {
        window.clearTimeout(timer);
      }

      if (!response.ok) {
        const problem = new Error(`ia ${response.status}`);
        problem.status = response.status;
        throw problem;
      }

      const data = await response.json();
      let content =
        data && data.choices && data.choices[0] && data.choices[0].message
          ? data.choices[0].message.content
          : "";
      if (Array.isArray(content)) {
        content = content.map((part) => (part && part.text) || "").join(" ");
      }

      const items = parseHeadlines(content);
      if (items.length < 3) throw new Error("resposta curta");
      if (token !== aiToken) return;

      showSuggestions(items);
      setAiStatus("escolha uma manchete");
      setStatus("manchetes geradas · escolha uma");
    } catch (error) {
      if (token !== aiToken) return;
      if (error && error.status === 429) aiCooldownUntil = Date.now() + 25000;
      showSuggestions(fallback);
      setAiStatus(
        navigator.onLine === false ? "offline · ideias locais" : "ia ocupada · ideias locais"
      );
      setStatus("5 ideias locais prontas");
    } finally {
      if (token === aiToken) {
        aiBusy = false;
        if (aiButton) {
          aiButton.disabled = false;
          aiButton.textContent = "frases com ia";
          aiButton.removeAttribute("aria-busy");
        }
      }
    }
  };

  const surprise = () => {
    const themes = Object.keys(THEMES).filter((key) => key !== state.theme);
    const backgrounds = Object.keys(BACKGROUNDS);
    const fonts = Object.keys(FONTS).filter((key) => key !== state.font);
    const impacts = Object.keys(IMPACTS).filter((key) => key !== state.impact);

    state.theme = shuffle(themes)[0] || state.theme;
    state.background = shuffle(backgrounds)[0] || "auto";
    state.font = shuffle(fonts)[0] || state.font;
    state.impact = shuffle(impacts)[0] || state.impact;
    state.accent = "";

    syncControls();
    setStatus("nova direção pronta · ajuste o que quiser");
    render(0, false);
    saveState();
  };

  const reset = () => {
    aiToken += 1;
    aiBusy = false;
    state = Object.assign({}, DEFAULTS, { logoImage: null, bgImage: null });
    clearStoredImages();
    if (logoInput) logoInput.value = "";
    if (bgInput) bgInput.value = "";
    if (logoName) logoName.textContent = "nenhum";
    if (bgName) bgName.textContent = "nenhum";
    if (logoClear) logoClear.hidden = true;
    if (bgClear) bgClear.hidden = true;
    if (suggestionsBox) {
      suggestionsBox.textContent = "";
      suggestionsBox.hidden = true;
    }
    if (aiButton) {
      aiButton.disabled = false;
      aiButton.textContent = "frases com ia";
    }
    setAiStatus("5 manchetes de atenção");
    syncControls();
    render(0, false);
    saveState();
    setStatus("padrão restaurado · png ou mp4");
  };

  const exportImage = () => {
    if (recording) return;
    setStatus("gerando png…");
    render(0, false);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setStatus("não foi possível gerar o png.", true);
          return;
        }
        download(blob, filename("png"));
        setStatus(`imagem pronta · ${(blob.size / 1024).toFixed(0)} kb`);
      },
      "image/png",
      0.96
    );
  };

  const finishVideo = (blob) => {
    if (!blob || !blob.size) {
      setStatus("a gravação saiu vazia · tente de novo.", true);
      return;
    }
    const extension = recMime.startsWith("video/mp4") ? "mp4" : "webm";
    download(blob, filename(extension));
    const note =
      extension === "mp4"
        ? "vídeo mp4 pronto · adicione música no instagram"
        : "vídeo webm pronto · se o instagram recusar, use chrome/edge atualizado";
    setStatus(`${note} · ${(blob.size / 1048576).toFixed(1)} mb`);
  };

  const exportVideo = () => {
    if (recording) return;
    if (!canvas.captureStream || typeof MediaRecorder === "undefined") {
      setStatus("este navegador não grava vídeo de canvas.", true);
      return;
    }

    const mime = pickMime();
    if (!mime) {
      setStatus("este navegador não suporta gravação de vídeo.", true);
      return;
    }

    let stream;
    try {
      stream = canvas.captureStream(30);
      recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: VIDEO_BITRATE
      });
    } catch (error) {
      try {
        stream = stream || canvas.captureStream(30);
        recorder = new MediaRecorder(stream);
      } catch (fallbackError) {
        setStatus("não foi possível iniciar a gravação.", true);
        return;
      }
    }

    recMime = recorder.mimeType || mime;
    recChunks = [];
    setRecording(true);
    setStatus("gravando · mantenha esta aba aberta");
    if (progress) progress.hidden = false;
    setProgress(0);

    recorder.addEventListener("dataavailable", (event) => {
      if (event.data && event.data.size) recChunks.push(event.data);
    });

    recorder.addEventListener("error", () => {
      setRecording(false);
      setStatus("a gravação falhou · tente novamente.", true);
    });

    recorder.addEventListener("stop", () => {
      setRecording(false);
      const blob = new Blob(recChunks, { type: recMime.split(";")[0] });
      if (stream) stream.getTracks().forEach((track) => track.stop());
      render(0, false);
      finishVideo(blob);
    });

    recorder.start(240);

    const started = performance.now();
    const tick = () => {
      const elapsed = performance.now() - started;
      const ratio = Math.min(1, elapsed / VIDEO_MS);
      render(elapsed, true);
      setProgress(ratio);
      if (ratio < 1) {
        window.requestAnimationFrame(tick);
      } else if (recorder.state !== "inactive") {
        recorder.stop();
      }
    };
    window.requestAnimationFrame(tick);
  };

  const isOpen = () => studio.classList.contains("is-open");

  const open = () => {
    window.clearTimeout(closeTimer);
    closeToken += 1;
    if (isOpen()) {
      if (closeButton) closeButton.focus({ preventScroll: true });
      return;
    }
    if (studio.hidden) {
      studio.hidden = false;
      void studio.offsetWidth;
    }
    studio.classList.add("is-open");
    requestRender();
    void pullCloud();
    window.setTimeout(() => {
      if (isOpen() && closeButton) closeButton.focus({ preventScroll: true });
    }, 100);
  };

  const close = (options) => {
    const settings = options || {};
    if (recording) {
      setStatus("aguarde a gravação terminar para fechar.", true);
      return;
    }
    if (studio.hidden) return;
    if (settings.immediate) {
      window.clearTimeout(closeTimer);
      closeToken += 1;
      studio.classList.remove("is-open");
      studio.hidden = true;
      if (window.MetierPanel && typeof window.MetierPanel.studioClosed === "function") {
        window.MetierPanel.studioClosed({ focus: false });
      }
      return;
    }
    studio.classList.remove("is-open");
    const token = ++closeToken;
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      if (token !== closeToken) return;
      studio.hidden = true;
      if (window.MetierPanel && typeof window.MetierPanel.studioClosed === "function") {
        window.MetierPanel.studioClosed({ focus: !settings.silent });
      }
    }, 360);
  };

  const loadImage = (file, key, nameNode, clearNode) => {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      setStatus("escolha um arquivo de imagem.", true);
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setStatus("imagem muito grande · máximo 12 mb.", true);
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      state[key] = image;
      if (nameNode) {
        nameNode.textContent = file.name;
        nameNode.title = file.name;
      }
      if (clearNode) clearNode.hidden = false;

      const slot = key === "logoImage" ? "logo" : "bg";
      const data = compressImage(image, slot);
      URL.revokeObjectURL(url);
      const saved = Boolean(data) && storeImage(slot, data, file.name);
      requestRender();
      setStatus(
        saved
          ? "imagem carregada · salva neste navegador."
          : "imagem carregada · não foi possível salvar.",
        !saved
      );
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("não foi possível ler essa imagem.", true);
    };
    image.src = url;
  };

  if (serviceSelect) {
    SERVICES.forEach((service) => {
      const option = document.createElement("option");
      option.value = service.id;
      option.textContent = service.label;
      serviceSelect.appendChild(option);
    });
    serviceSelect.addEventListener("change", () => {
      applyService(serviceSelect.value, true);
      setStatus(DEFAULT_STATUS);
      render(0, false);
      saveState();
    });
  }

  formatButtons.forEach((button) => {
    button.addEventListener("click", () => setFormat(button.dataset.studioFormat));
  });

  modelButtons.forEach((button) => {
    button.addEventListener("click", () => setModel(button.dataset.studioModel));
  });

  themeButtons.forEach((button) => {
    button.addEventListener("click", () => setTheme(button.dataset.studioTheme));
  });

  if (backgroundSelect) {
    backgroundSelect.addEventListener("change", () => setBackground(backgroundSelect.value));
  }

  if (fontSelect) {
    fontSelect.addEventListener("change", () => setFontStyle(fontSelect.value));
  }

  if (impactSelect) {
    impactSelect.addEventListener("change", () => setImpact(impactSelect.value));
  }

  if (accentInput) {
    accentInput.addEventListener("input", () => {
      state.accent = /^#[0-9a-f]{6}$/i.test(accentInput.value) ? accentInput.value : "";
      requestRender();
      queueSave();
    });
  }

  if (accentAuto) {
    accentAuto.addEventListener("click", () => setAccent(""));
  }

  if (surpriseButton) {
    surpriseButton.addEventListener("click", surprise);
  }

  if (aiButton) {
    aiButton.addEventListener("click", () => {
      void generateHeadlines();
    });
  }

  [
    [titleInput, "title"],
    [descInput, "desc"],
    [ctaInput, "cta"],
    [handleInput, "handle"]
  ].forEach(([node, key]) => {
    if (!node) return;
    node.addEventListener("input", () => {
      state[key] = node.value;
      requestRender();
      queueSave();
    });
  });

  if (closeButton) closeButton.addEventListener("click", () => close());
  if (resetButton) resetButton.addEventListener("click", reset);
  if (imageButton) imageButton.addEventListener("click", exportImage);
  if (videoButton) videoButton.addEventListener("click", exportVideo);

  if (logoInput) {
    logoInput.addEventListener("change", () => {
      loadImage(logoInput.files && logoInput.files[0], "logoImage", logoName, logoClear);
      logoInput.value = "";
    });
  }

  if (bgInput) {
    bgInput.addEventListener("change", () => {
      loadImage(bgInput.files && bgInput.files[0], "bgImage", bgName, bgClear);
      bgInput.value = "";
    });
  }

  if (logoClear) {
    logoClear.addEventListener("click", () => {
      state.logoImage = null;
      storeImage("logo", "", "");
      if (logoName) logoName.textContent = "nenhum";
      logoClear.hidden = true;
      requestRender();
    });
  }

  if (bgClear) {
    bgClear.addEventListener("click", () => {
      state.bgImage = null;
      storeImage("bg", "", "");
      if (bgName) bgName.textContent = "nenhum";
      bgClear.hidden = true;
      requestRender();
    });
  }

  window.MetierStudio = { open, close, isOpen };

  const fontFamily = (display) => {
    const preset = FONTS[state.font] || FONTS.archivo;
    return display ? preset.display : preset.body;
  };

  const setFont = (size, weight, display) => {
    const family = fontFamily(display);
    const safeWeight = family.indexOf("Bebas Neue") >= 0 ? 400 : weight || 600;
    ctx.font = `${safeWeight} ${size}px ${family}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
  };

  const wrapText = (text, maxWidth) => {
    const lines = [];
    String(text || "")
      .split(/\n+/)
      .forEach((paragraph) => {
        const words = paragraph.trim().split(/\s+/).filter(Boolean);
        if (!words.length) return;
        let line = words[0];
        for (let index = 1; index < words.length; index += 1) {
          const candidate = `${line} ${words[index]}`;
          if (ctx.measureText(candidate).width <= maxWidth) {
            line = candidate;
          } else {
            lines.push(line);
            line = words[index];
          }
        }
        lines.push(line);
      });
    return lines;
  };

  const trackedWidth = (text, size, weight, spacing, display) => {
    setFont(size, weight, display);
    let width = 0;
    for (const character of String(text)) {
      width += ctx.measureText(character).width + spacing;
    }
    return Math.max(0, width - spacing);
  };

  const drawTracked = (text, x, y, size, weight, spacing, align, color, display) => {
    setFont(size, weight, display);
    const value = String(text);
    let width = 0;
    for (const character of value) {
      width += ctx.measureText(character).width + spacing;
    }
    width = Math.max(0, width - spacing);
    let cursor = x;
    if (align === "right") cursor = x - width;
    else if (align === "center") cursor = x - width / 2;
    if (color) ctx.fillStyle = color;
    for (const character of value) {
      ctx.fillText(character, cursor, y);
      cursor += ctx.measureText(character).width + spacing;
    }
    return width;
  };

  const titleLineHeight = (size) => {
    if (state.font === "editorial") return size * 1.04;
    if (state.font === "impacto") return size * 0.92;
    if (state.font === "mono") return size * 1;
    return size * 0.97;
  };

  const drawTitleBar = (x, y, height) => {
    const impact = IMPACTS[state.impact] || IMPACTS.equilibrado;
    if (!impact.bar) return;
    ctx.save();
    ctx.fillStyle = theme.accent;
    roundedRect(x - Math.max(12, impact.bar * 2.4), y + 4, impact.bar, Math.max(24, height - 10), 999);
    ctx.fill();
    ctx.restore();
  };

  const fitTitle = (text, maxWidth, start, min, maxLines) => {
    const value = String(text || "").trim() || "metier";
    const impact = IMPACTS[state.impact] || IMPACTS.equilibrado;
    const top = Math.max(min, Math.round(start * impact.titleScale));
    const bottom = Math.max(30, Math.round(min * impact.titleScale));

    for (let size = top; size >= bottom; size -= 3) {
      setFont(size, impact.weight, true);
      const lines = wrapText(value, maxWidth);
      if (lines.length <= maxLines) {
        return { size, lines, lineHeight: titleLineHeight(size) };
      }
    }
    setFont(bottom, impact.weight, true);
    const lines = wrapText(value, maxWidth).slice(0, maxLines);
    return { size: bottom, lines, lineHeight: titleLineHeight(bottom) };
  };

  const fitText = (text, maxWidth, start, min, maxLines, weight) => {
    const value = String(text || "").trim();
    for (let size = start; size >= min; size -= 2) {
      setFont(size, weight || 400);
      const lines = wrapText(value, maxWidth);
      if (lines.length <= maxLines) {
        return { size, lines, lineHeight: size * 1.4 };
      }
    }
    setFont(min, weight || 400);
    const lines = wrapText(value, maxWidth).slice(0, maxLines);
    return { size: min, lines, lineHeight: min * 1.4 };
  };

  const roundedRect = (x, y, width, height, radius) => {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  };

  const hexToRgba = (hex, alpha) => {
    const value = String(hex || "").replace("#", "");
    if (value.length !== 6) return `rgba(0, 0, 0, ${alpha})`;
    const number = parseInt(value, 16);
    return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`;
  };

  function makeParticles() {
    const list = [];
    for (let index = 0; index < 34; index += 1) {
      list.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.7,
        a: 0.1 + Math.random() * 0.34,
        v: 0.1 + Math.random() * 0.35,
        p: Math.random() * Math.PI * 2
      });
    }
    return list;
  }

  const drawCover = (image) => {
    const scale = Math.max(W / image.width, H / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, (W - width) / 2, (H - height) / 2, width, height);
  };

  const drawImageFit = (image, x, y, maxWidth, maxHeight) => {
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, x, y + (maxHeight - height) / 2, width, height);
    return height;
  };

  const getNoise = () => {
    if (noisePattern) return noisePattern;
    const tile = document.createElement("canvas");
    tile.width = 180;
    tile.height = 180;
    const tileCtx = tile.getContext("2d");
    if (!tileCtx) return null;
    const data = tileCtx.createImageData(180, 180);
    for (let index = 0; index < data.data.length; index += 4) {
      const value = Math.round(Math.random() * 255);
      data.data[index] = value;
      data.data[index + 1] = value;
      data.data[index + 2] = value;
      data.data[index + 3] = 20;
    }
    tileCtx.putImageData(data, 0, 0);
    noisePattern = ctx.createPattern(tile, "repeat");
    return noisePattern;
  };

  const drawGlow = () => {
    const glow = ctx.createRadialGradient(
      W * 0.78,
      H * 0.16,
      0,
      W * 0.78,
      H * 0.16,
      W * 0.9
    );
    glow.addColorStop(0, theme.glow);
    glow.addColorStop(0.4, hexToRgba(theme.bg, 0.16));
    glow.addColorStop(1, hexToRgba(theme.bg, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  };

  const drawGrid = (alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha || 1;
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    const step = Math.round(W / 9);
    ctx.beginPath();
    for (let x = step; x < W; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = step; y < H; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  const drawVignette = (strength) => {
    ctx.save();
    const vignette = ctx.createRadialGradient(
      W / 2,
      H / 2,
      Math.min(W, H) * 0.22,
      W / 2,
      H / 2,
      Math.max(W, H) * 0.78
    );
    vignette.addColorStop(0, hexToRgba(theme.bg, 0));
    vignette.addColorStop(
      1,
      theme.light
        ? `rgba(20, 24, 28, ${0.16 * (strength || 1)})`
        : `rgba(0, 0, 0, ${0.46 * (strength || 1)})`
    );
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  const drawAurora = (time, animate) => {
    const seconds = animate ? time / 1000 : 0;
    const blobs = [
      {
        x: 0.2 + Math.sin(seconds * 0.12) * 0.06,
        y: 0.18 + Math.cos(seconds * 0.1) * 0.04,
        r: 0.72,
        color: theme.accent,
        alpha: theme.light ? 0.16 : 0.2
      },
      {
        x: 0.88,
        y: 0.16 + Math.sin(seconds * 0.09) * 0.05,
        r: 0.56,
        color: theme.ink,
        alpha: theme.light ? 0.1 : 0.08
      },
      {
        x: 0.72 + Math.cos(seconds * 0.14) * 0.05,
        y: 0.92,
        r: 0.78,
        color: theme.accent,
        alpha: theme.light ? 0.12 : 0.14
      }
    ];

    blobs.forEach((blob) => {
      const cx = W * blob.x;
      const cy = H * blob.y;
      const radius = Math.max(W, H) * blob.r;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, hexToRgba(blob.color, blob.alpha));
      gradient.addColorStop(0.45, hexToRgba(blob.color, blob.alpha * 0.42));
      gradient.addColorStop(1, hexToRgba(blob.color, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H);
    });
  };

  const drawHalo = (time, animate) => {
    const seconds = animate ? time / 1000 : 0;
    const cx = W * 0.72;
    const cy = H * 0.28;
    const radius = Math.max(W, H) * 0.88;

    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    halo.addColorStop(0, hexToRgba(theme.accent, theme.light ? 0.2 : 0.26));
    halo.addColorStop(0.32, hexToRgba(theme.accent, 0.06));
    halo.addColorStop(1, hexToRgba(theme.accent, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.4 + seconds * 0.03);
    ctx.strokeStyle = theme.lineSoft;
    ctx.lineWidth = 1;
    for (let index = 0; index < 7; index += 1) {
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * (0.2 + index * 0.1), radius * (0.07 + index * 0.035), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = hexToRgba(theme.accent, 0.36);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.66, radius * 0.23, 0.2, -0.4, 1.2);
    ctx.stroke();
    ctx.restore();
  };

  const drawWaves = (time, animate) => {
    const seconds = animate ? time / 1000 : 0;
    ctx.save();
    ctx.lineWidth = 1.1;
    for (let index = 0; index < 26; index += 1) {
      const baseY = H * 0.08 + index * (H * 0.036);
      const amplitude = H * (0.012 + (index % 5) * 0.006);
      const phase = index * 0.45 + seconds * 0.28;
      ctx.strokeStyle =
        index % 6 === 0
          ? hexToRgba(theme.accent, theme.light ? 0.24 : 0.3)
          : theme.lineSoft;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 24) {
        const y = baseY + Math.sin((x / W) * Math.PI * 2.4 + phase) * amplitude;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawBlocks = (time, animate) => {
    const seconds = animate ? time / 1000 : 0;
    ctx.save();
    ctx.translate(W * 0.78, H * 0.22);
    ctx.rotate(-0.22 + Math.sin(seconds * 0.08) * 0.03);
    ctx.fillStyle = hexToRgba(theme.accent, theme.light ? 0.12 : 0.16);
    roundedRect(-W * 0.24, -W * 0.24, W * 0.48, W * 0.48, W * 0.06);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(W * 0.14, H * 0.86);
    ctx.rotate(0.18);
    ctx.fillStyle = hexToRgba(theme.accent, theme.light ? 0.1 : 0.12);
    roundedRect(-W * 0.2, -W * 0.14, W * 0.4, W * 0.28, W * 0.04);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = hexToRgba(theme.ink, theme.light ? 0.06 : 0.05);
    ctx.beginPath();
    ctx.arc(W * 0.9, H * 0.78, W * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.32);
    ctx.lineTo(W, H * 0.18);
    ctx.stroke();
    ctx.restore();
  };

  const drawPaper = () => {
    ctx.save();
    const wash = ctx.createRadialGradient(
      W * 0.24,
      H * 0.2,
      0,
      W * 0.24,
      H * 0.2,
      W * 0.9
    );
    wash.addColorStop(0, hexToRgba(theme.accent, theme.light ? 0.16 : 0.12));
    wash.addColorStop(1, hexToRgba(theme.accent, 0));
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = theme.lineSoft;
    ctx.lineWidth = 1;
    for (let index = 0; index < 54; index += 1) {
      const y = ((index * 97) % 101) / 101 * H;
      const offset = Math.sin(index * 1.7) * W * 0.08;
      ctx.beginPath();
      ctx.moveTo(-W * 0.1, y);
      ctx.lineTo(W * 1.1, y + offset);
      ctx.stroke();
    }

    const pattern = getNoise();
    if (pattern) {
      ctx.globalAlpha = theme.light ? 0.16 : 0.1;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  };

  const drawBackground = (time, animate) => {
    const stops = theme.stops || THEMES.noir.stops;
    const base = ctx.createLinearGradient(0, 0, W, H);
    base.addColorStop(0, stops[0]);
    base.addColorStop(0.55, stops[1]);
    base.addColorStop(1, stops[2]);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    if (state.bgImage) {
      ctx.save();
      ctx.globalAlpha = theme.light ? 0.28 : 0.34;
      ctx.filter = "grayscale(1) contrast(1.05)";
      drawCover(state.bgImage);
      ctx.restore();
      const scrim = ctx.createLinearGradient(0, 0, 0, H);
      scrim.addColorStop(0, hexToRgba(theme.bg, 0.42));
      scrim.addColorStop(0.55, hexToRgba(theme.bg, 0.72));
      scrim.addColorStop(1, hexToRgba(theme.bg, 0.92));
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);
    }

    const style = BACKGROUNDS[state.background] ? state.background : "auto";
    if (style === "auto") {
      drawGlow();
      drawGrid(1);
    } else if (style === "grid") {
      drawGlow();
      drawGrid(1.7);
      ctx.save();
      ctx.strokeStyle = hexToRgba(theme.accent, theme.light ? 0.24 : 0.3);
      ctx.lineWidth = 1.2;
      const step = Math.round(W / 9);
      ctx.beginPath();
      ctx.moveTo(step * 2, 0);
      ctx.lineTo(step * 2, H);
      ctx.moveTo(0, step * 3);
      ctx.lineTo(W, step * 3);
      ctx.stroke();
      ctx.restore();
    } else if (style === "aurora") {
      drawAurora(time, animate);
    } else if (style === "halo") {
      drawHalo(time, animate);
    } else if (style === "waves") {
      drawWaves(time, animate);
    } else if (style === "blocks") {
      drawBlocks(time, animate);
    } else if (style === "paper") {
      drawPaper();
    }

    if (style !== "clean") {
      drawVignette(style === "paper" ? 0.55 : 1);
    }
  };

  const drawOrbit = (time) => {
    const seconds = time / 1000;
    const cx = W * 0.84;
    const cy = H * (state.model === "cartaz" ? 0.22 : 0.35);
    const radius = W * 0.58;
    ctx.save();
    ctx.translate(cx, cy);

    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.05);
    halo.addColorStop(0, hexToRgba(theme.accent, theme.light ? 0.06 : 0.1));
    halo.addColorStop(0.55, hexToRgba(theme.accent, 0.03));
    halo.addColorStop(1, hexToRgba(theme.accent, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = state.model === "cartaz" ? 0.45 : 0.92;
    ctx.rotate(-0.5 + seconds * 0.06);

    ctx.strokeStyle = theme.lineSoft;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(0.92);
    ctx.strokeStyle = theme.line;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.9, radius * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-0.98);
    ctx.setLineDash([2, 9]);
    ctx.strokeStyle = theme.lineSoft;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.08, radius * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const arc = ctx.createLinearGradient(-radius, 0, radius, 0);
    arc.addColorStop(0, hexToRgba(theme.accent, 0));
    arc.addColorStop(0.35, hexToRgba(theme.accent, 0.55));
    arc.addColorStop(0.62, hexToRgba(theme.accent, 0.95));
    arc.addColorStop(1, hexToRgba(theme.accent, 0));
    ctx.save();
    ctx.strokeStyle = arc;
    ctx.lineWidth = 2.2;
    if (!theme.light) {
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 20;
    }
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      radius,
      radius * 0.34,
      0,
      -0.55 + seconds * 0.1,
      0.75 + seconds * 0.1
    );
    ctx.stroke();
    ctx.restore();

    const dots = [
      { angle: 0.14, size: 4.2 },
      { angle: 0.72, size: 2.6 },
      { angle: 1.08, size: 3.2 }
    ];
    dots.forEach((dot) => {
      const x = Math.cos(dot.angle) * radius;
      const y = Math.sin(dot.angle) * radius * 0.34;
      ctx.save();
      ctx.fillStyle = theme.accent;
      if (!theme.light) {
        ctx.shadowColor = theme.accent;
        ctx.shadowBlur = 16;
      }
      ctx.beginPath();
      ctx.arc(x, y, dot.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.restore();
  };

  const drawParticles = (time, animate) => {
    const seconds = time / 1000;
    ctx.save();
    particles.forEach((particle) => {
      const drift = animate ? seconds * particle.v * 0.004 : 0;
      const x = (((particle.x + Math.sin(seconds * 0.2 + particle.p) * 0.004) % 1) + 1) % 1;
      const y = (((particle.y - drift) % 1) + 1) % 1;
      const twinkle = animate ? 0.62 + 0.38 * Math.sin(seconds * 1.6 + particle.p) : 1;
      ctx.fillStyle =
        theme.light
          ? `rgba(8, 9, 11, ${particle.a * twinkle * 0.8})`
          : `rgba(230, 240, 248, ${particle.a * twinkle})`;
      ctx.beginPath();
      ctx.arc(x * W, y * H, particle.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };

  const drawBrand = () => {
    const y = topSafe;
    if (state.logoImage) {
      drawImageFit(state.logoImage, margin, y, Math.min(430, W * 0.44), 92);
      return;
    }
    ctx.save();
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(margin + 28, y + 30, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = theme.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 36px "Archivo", sans-serif';
    ctx.fillText("m", margin + 28, y + 32);
    ctx.restore();

    drawTracked("METIER", margin + 76, y + 2, 38, 700, 7.4, "left", theme.ink);
    drawTracked(
      "SERVIÇOS DIGITAIS",
      margin + 79,
      y + 52,
      11.5,
      500,
      4.3,
      "left",
      theme.faint
    );
  };

  const drawMeta = () => {
    drawTracked(
      format.meta.toUpperCase(),
      W - margin,
      topSafe + 12,
      12,
      600,
      2.8,
      "right",
      theme.soft
    );
    ctx.save();
    ctx.strokeStyle = theme.lineSoft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W - margin - 96, topSafe + 36);
    ctx.lineTo(W - margin, topSafe + 36);
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(W - margin, topSafe + 36, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const drawChip = (top, label) => {
    const text = String(label || "").toUpperCase();
    const size = 13;
    const spacing = 2.5;
    const width = trackedWidth(text, size, 600, spacing) + 54;
    const height = 36;
    roundedRect(margin, top, width, height, 999);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(margin + 18, top + height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawTracked(text, margin + 30, top + 11, size, 600, spacing, "left", theme.soft);
    return top + height;
  };

  const drawCta = () => {
    const footerY = H - bottomSafe - 18;
    const height = format.h > 1500 ? 68 : 60;
    const top = footerY - 30 - 18 - height;
    const label = String(state.cta || "chame no direct").toUpperCase();
    const size = format.h > 1500 ? 18 : 17;
    const spacing = 2.6;
    const width = Math.min(
      W - margin * 2,
      trackedWidth(label, size, 600, spacing) + 84
    );

    ctx.save();
    if (!theme.light) {
      ctx.shadowColor = "rgba(200, 216, 230, 0.22)";
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;
    }
    roundedRect(margin, top, width, height, 999);
    ctx.fillStyle = theme.pillFill;
    ctx.fill();
    ctx.restore();

    drawTracked(
      label,
      margin + 28,
      top + height / 2 - size * 0.47,
      size,
      600,
      spacing,
      "left",
      theme.pillText
    );

    const ax = margin + width - 34;
    const ay = top + height / 2;
    ctx.save();
    ctx.strokeStyle = theme.pillText;
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ax - 7, ay + 6);
    ctx.lineTo(ax + 5, ay - 6);
    ctx.lineTo(ax - 2, ay - 6);
    ctx.moveTo(ax + 5, ay - 6);
    ctx.lineTo(ax + 5, ay + 1);
    ctx.stroke();
    ctx.restore();
  };

  const drawFooter = () => {
    const footerY = H - bottomSafe - 18;
    ctx.save();
    ctx.strokeStyle = theme.lineSoft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, footerY - 28);
    ctx.lineTo(W - margin, footerY - 28);
    ctx.stroke();
    ctx.restore();

    drawTracked(
      "METIER — SUA IDEIA, NOSSA CRIAÇÃO.",
      margin,
      footerY,
      11,
      500,
      2.4,
      "left",
      theme.faint
    );
    drawTracked(
      String(state.handle || "@metier").toUpperCase(),
      W - margin,
      footerY,
      11,
      500,
      2.4,
      "right",
      theme.soft
    );
  };

  const drawCartaz = () => {
    const story = format.h > 1500;
    const chipTop = topSafe + (story ? 118 : 92);
    drawChip(chipTop, "o que a metier faz");

    const titleTop = chipTop + 60;
    const impact = IMPACTS[state.impact] || IMPACTS.equilibrado;
    const fit = fitTitle(
      state.title || "Tudo para a sua marca.",
      W - margin * 2,
      story ? 88 : 72,
      50,
      2
    );
    drawTitleBar(margin, titleTop, fit.lines.length * fit.lineHeight);
    ctx.fillStyle = theme.ink;
    fit.lines.forEach((line, index) => {
      setFont(fit.size, impact.weight, true);
      ctx.fillText(line, margin, titleTop + index * fit.lineHeight);
    });
    let cursor = titleTop + fit.lines.length * fit.lineHeight;

    const description = String(state.desc || "").trim();
    if (description) {
      const desc = fitText(
        description,
        W - margin * 2,
        story ? 25 : 22,
        18,
        2,
        400
      );
      cursor += 22;
      setFont(desc.size, 400);
      ctx.fillStyle = theme.soft;
      desc.lines.forEach((line, index) => {
        ctx.fillText(line, margin, cursor + index * desc.lineHeight);
      });
      cursor += desc.lines.length * desc.lineHeight;
    }

    const footerY = H - bottomSafe - 18;
    const gridTop = cursor + (story ? 54 : 34);
    const gridBottom = footerY - 58;
    const gap = story ? 12 : 14;
    const columns = story ? 1 : 2;
    const rows = Math.ceil(CARD_SERVICES.length / columns);
    const cardWidth = (W - margin * 2 - gap * (columns - 1)) / columns;
    const cardHeight = (gridBottom - gridTop - gap * (rows - 1)) / rows;

    CARD_SERVICES.forEach((item, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = margin + column * (cardWidth + gap);
      const y = gridTop + row * (cardHeight + gap);

      roundedRect(x, y, cardWidth, cardHeight, 18);
      ctx.fillStyle = theme.card;
      ctx.fill();
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (columns === 1) {
        drawTracked(
          item.index,
          x + 24,
          y + cardHeight / 2 - 9,
          11,
          600,
          2.4,
          "left",
          theme.faint
        );
        let titleSize = 30;
        while (
          titleSize > 18 &&
          trackedWidth(item.short.toUpperCase(), titleSize, 600, 1.4, true) >
            cardWidth - 140
        ) {
          titleSize -= 1;
        }
        drawTracked(
          item.short.toUpperCase(),
          x + 72,
          y + cardHeight / 2 - titleSize * 0.55,
          titleSize,
          600,
          1.4,
          "left",
          theme.ink,
          true
        );
      } else {
        drawTracked(
          item.index,
          x + 20,
          y + 18,
          11,
          600,
          2.4,
          "left",
          theme.faint
        );
        let titleSize = Math.min(32, cardWidth * 0.068);
        while (
          titleSize > 16 &&
          trackedWidth(item.short.toUpperCase(), titleSize, 600, 1.2, true) >
            cardWidth - 44
        ) {
          titleSize -= 1;
        }
        drawTracked(
          item.short.toUpperCase(),
          x + 20,
          y + cardHeight * 0.47,
          titleSize,
          600,
          1.2,
          "left",
          theme.ink,
          true
        );
      }

      const ax = x + cardWidth - 30;
      const ay = y + cardHeight - 28;
      ctx.save();
      ctx.strokeStyle = theme.faint;
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ax - 6, ay + 5);
      ctx.lineTo(ax + 5, ay - 6);
      ctx.lineTo(ax - 1, ay - 6);
      ctx.moveTo(ax + 5, ay - 6);
      ctx.lineTo(ax + 5, ay);
      ctx.stroke();
      ctx.restore();
    });
  };

  const drawQuote = () => {
    const story = format.h > 1500;
    const impact = IMPACTS[state.impact] || IMPACTS.equilibrado;
    const fit = fitTitle(
      state.title || "Sua ideia, nossa criação.",
      W - margin * 2 - (story ? 0 : 24),
      story ? 96 : 84,
      42,
      5
    );

    ctx.save();
    ctx.globalAlpha = theme.light ? 0.16 : 0.22;
    setFont(story ? 150 : 132, 700, true);
    ctx.fillStyle = theme.accent;
    ctx.fillText("“", margin - 8, topSafe + (story ? 92 : 68));
    ctx.restore();

    const titleTop = topSafe + (story ? 226 : 176);
    drawTitleBar(margin, titleTop, fit.lines.length * fit.lineHeight);
    ctx.fillStyle = theme.ink;
    fit.lines.forEach((line, index) => {
      setFont(fit.size, impact.weight, true);
      ctx.fillText(line, margin, titleTop + index * fit.lineHeight);
    });
    let cursor = titleTop + fit.lines.length * fit.lineHeight;

    const description = String(state.desc || "").trim();
    if (description) {
      const desc = fitText(
        description,
        Math.min(W - margin * 2, W * 0.74),
        story ? 28 : 24,
        18,
        3,
        400
      );
      cursor += story ? 34 : 26;
      setFont(desc.size, 400);
      ctx.fillStyle = theme.soft;
      desc.lines.forEach((line, index) => {
        ctx.fillText(line, margin, cursor + index * desc.lineHeight);
      });
    }

    drawCta();
  };

  const drawContent = () => {
    if (state.model === "cartaz") {
      drawCartaz();
      return;
    }
    if (state.model === "frase") {
      drawQuote();
      return;
    }

    const service = currentService();
    const story = format.h > 1500;
    const capa = state.model === "capa";
    const chipBase = topSafe + (story ? 128 : 112);
    const chipHeight = 36;
    const titleStart = capa ? (story ? 148 : 132) : story ? 122 : 110;
    const fit = fitTitle(state.title || "metier", W - margin * 2, titleStart, 72, 3);

    const description = String(state.desc || "").trim();
    const descWidth = Math.min(W - margin * 2, W * (story ? 0.82 : 0.72));
    const desc = description
      ? fitText(description, descWidth, capa ? 28 : story ? 28 : 26, 20, capa ? 3 : 4, 400)
      : null;

    const gapAfterChip = capa ? 72 : 60;
    const gapBeforeDesc = capa ? 28 : 30;
    const blockHeight =
      chipHeight +
      gapAfterChip +
      fit.lines.length * fit.lineHeight +
      (desc ? gapBeforeDesc + desc.lines.length * desc.lineHeight : 0);
    const zoneTop = chipBase;
    const zoneBottom = H - bottomSafe - 170;
    const room = Math.max(0, zoneBottom - zoneTop - blockHeight);
    const offset = room * (story ? 0.58 : 0.42);
    const chipTop = chipBase + offset;

    drawChip(chipTop, `${service.index} · ${service.kicker}`);

    const titleTop = chipTop + gapAfterChip;
    const impact = IMPACTS[state.impact] || IMPACTS.equilibrado;
    drawTitleBar(margin, titleTop, fit.lines.length * fit.lineHeight);
    ctx.fillStyle = theme.ink;
    fit.lines.forEach((line, index) => {
      setFont(fit.size, impact.weight, true);
      ctx.fillText(line, margin, titleTop + index * fit.lineHeight);
    });
    let cursor = titleTop + fit.lines.length * fit.lineHeight;

    if (desc) {
      cursor += gapBeforeDesc;
      setFont(desc.size, 400);
      ctx.fillStyle = theme.soft;
      desc.lines.forEach((line, index) => {
        ctx.fillText(line, margin, cursor + index * desc.lineHeight);
      });
    }

    drawCta();
  };

  const drawShine = (time) => {
    const seconds = time / 1000;
    const cycle = (seconds % 3.6) / 3.6;
    const band = W * 0.26;
    const x = -band * 2 + cycle * (W + band * 2);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.38);
    ctx.translate(-W / 2, -H / 2);
    const gradient = ctx.createLinearGradient(x, 0, x + band, 0);
    gradient.addColorStop(0, "rgba(255, 255, 255, 0)");
    gradient.addColorStop(0.5, "rgba(255, 255, 255, 0.1)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(x, -H, band, H * 3);
    ctx.restore();
  };

  const drawGrain = (time, animate) => {
    const pattern = getNoise();
    if (!pattern) return;
    const offset = animate ? (time * 0.04) % 180 : 12;
    ctx.save();
    ctx.globalAlpha = theme.light ? 0.3 : 0.52;
    ctx.translate(offset, 0);
    ctx.fillStyle = pattern;
    ctx.fillRect(-offset, -offset, W + 180, H + 180);
    ctx.restore();
  };

  function render(time, animate) {
    format = FORMATS[state.format] || FORMATS.feed;
    const baseTheme = THEMES[state.theme] || THEMES.noir;
    theme = state.accent
      ? Object.assign({}, baseTheme, {
          accent: state.accent,
          glow: hexToRgba(state.accent, baseTheme.light ? 0.18 : 0.24)
        })
      : baseTheme;
    W = format.w;
    H = format.h;
    margin = Math.round(W * 0.075);
    topSafe = format.safeTop;
    bottomSafe = format.safeBottom;

    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = "top";
    ctx.textAlign = "left";

    ctx.save();
    if (animate) {
      const progress = Math.min(1, time / VIDEO_MS);
      const zoom = 1 + progress * 0.045;
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H / 2 - H * progress * 0.006);
    }

    drawBackground(time, animate);
    drawOrbit(time, animate);
    drawParticles(time, animate);
    drawBrand();
    drawMeta();
    drawContent(time, animate);
    drawFooter();
    ctx.restore();

    if (animate) drawShine(time);
    drawGrain(time, animate);
  }

  loadState();
  restoreStoredImages();
  syncControls();
  render(0, false);
  setStatus(DEFAULT_STATUS);

  if (document.fonts && document.fonts.load) {
    Promise.all([
      document.fonts.load('700 96px "Archivo"'),
      document.fonts.load('500 20px "Archivo"'),
      document.fonts.load('700 96px "Playfair Display"'),
      document.fonts.load('400 96px "Bebas Neue"'),
      document.fonts.load('400 20px "Space Mono"'),
      document.fonts.load('700 96px "Space Mono"')
    ])
      .then(() => requestRender())
      .catch(() => {});
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => requestRender()).catch(() => {});
  }
})();
