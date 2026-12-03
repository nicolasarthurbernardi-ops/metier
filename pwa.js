/* metier — instalação como aplicativo
   No Android/Chrome usa o convite nativo. No iPhone/iPad mostra o caminho
   do Safari: compartilhar → adicionar à tela de início. Em navegador
   interno (Instagram, WhatsApp etc.) oferece copiar o endereço. */

(function () {
  "use strict";

  const root = document.documentElement;
  const sheet = document.getElementById("installSheet");
  const copyNode = document.getElementById("installCopy");
  const stepsNode = document.getElementById("installSteps");
  const actionButton = document.getElementById("installAction");
  const copyButton = document.getElementById("installCopyLink");
  const dismissButton = document.getElementById("installDismiss");
  const statusNode = document.getElementById("installStatus");
  const platformNode = document.getElementById("installPlatform");
  const scrim = document.getElementById("installScrim");
  const installButtons = Array.from(document.querySelectorAll("[data-install-app]"));

  const ua = navigator.userAgent || "";
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium/i.test(ua);
  const isInApp = /Instagram|FBAN|FBAV|FB_IAB|TikTok|Bytedance|LinkedIn|Twitter|WhatsApp|Line|Snapchat|Pinterest/i.test(ua);
  const standaloneQuery = window.matchMedia("(display-mode: standalone)");
  let deferredPrompt = null;
  let sheetOpen = false;
  let lastTrigger = null;
  let statusTimer = 0;
  let installing = false;

  const isStandalone = () =>
    standaloneQuery.matches || window.navigator.standalone === true;

  const applyState = () => {
    const installed = isStandalone();
    document.body.classList.toggle("is-standalone", installed);
    installButtons.forEach((button) => {
      button.hidden = installed;
      button.setAttribute("aria-hidden", installed ? "true" : "false");
    });
    if (installed && sheetOpen) closeSheet();
  };

  const ICONS = {
    share:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0 4 4m-4-4L8 7"/><path d="M7 10H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg>',
    plus:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/></svg>',
    menu:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.3" fill="currentColor" stroke="none"/></svg>',
    install:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v10m0 0 4-4m-4 4-4-4"/><path d="M5 17v2h14v-2"/></svg>'
  };

  const setSteps = (list) => {
    if (!stepsNode) return;
    stepsNode.replaceChildren();
    list.forEach((step) => {
      const item = document.createElement("li");
      const text = typeof step === "string" ? step : step.text;
      const icon = typeof step === "string" ? null : step.icon;
      if (icon && ICONS[icon]) {
        const iconNode = document.createElement("span");
        iconNode.className = "install__step-icon";
        iconNode.innerHTML = ICONS[icon];
        item.append(iconNode);
      }
      item.append(document.createTextNode(text));
      stepsNode.append(item);
    });
  };

  const showStatus = (text) => {
    if (!statusNode) return;
    window.clearTimeout(statusTimer);
    statusNode.textContent = text;
    statusTimer = window.setTimeout(() => {
      statusNode.textContent = "";
    }, 2800);
  };

  const setPlatform = () => {
    if (!platformNode) return;
    platformNode.textContent = isInApp
      ? "navegador de app · copie o endereço"
      : isIOS
        ? isSafari
          ? "iphone · ipad · safari"
          : "iphone · ipad · abra no safari"
        : isAndroid
          ? "android · chrome"
          : "computador · chrome ou edge";
  };

  const copyAddress = () => {
    const url = window.location.href.split("#")[0];
    const fallback = () => {
      const input = document.createElement("textarea");
      input.value = url;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.top = "-1000px";
      input.style.opacity = "0";
      document.body.append(input);
      input.select();
      let copied = false;
      try {
        copied = document.execCommand("copy");
      } catch (error) {}
      input.remove();
      showStatus(copied ? "link copiado" : "copie o endereço da barra");
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(() => showStatus("link copiado")).catch(fallback);
    } else {
      fallback();
    }
  };

  const openSheet = (trigger) => {
    if (!sheet || isStandalone()) return;
    lastTrigger = trigger || document.activeElement;
    if (statusNode) statusNode.textContent = "";

    if (isInApp) {
      if (copyNode) {
        copyNode.textContent =
          "Este navegador não instala apps. Copie o endereço e abra no Safari ou no Chrome.";
      }
      setSteps([
        "Toque em “copiar endereço” abaixo.",
        "Abra o link no Safari (iPhone) ou no Chrome (Android).",
        "No navegador, use Compartilhar → Adicionar à Tela de Início ou o menu → Instalar aplicativo."
      ]);
    } else if (isIOS) {
      if (copyNode) {
        copyNode.textContent = isSafari
          ? "O app abre em tela cheia e guarda a sua sessão. Se ainda não entrou, faça o login antes de adicionar."
          : "No iPhone e no iPad, a instalação acontece pelo Safari. Entre com o Google por lá antes de adicionar.";
      }
      setSteps(
        isSafari
          ? [
              { icon: "share", text: "Toque em Compartilhar, na barra do Safari." },
              { icon: "plus", text: "Escolha “Adicionar à Tela de Início”." },
              "Toque em “Adicionar”. O metier aparece como app."
            ]
          : [
              "Copie o endereço e abra no Safari.",
              { icon: "share", text: "Toque em Compartilhar." },
              { icon: "plus", text: "Escolha “Adicionar à Tela de Início” e confirme." }
            ]
      );
    } else if (deferredPrompt || typeof navigator.install === "function") {
      if (copyNode) {
        copyNode.textContent = "O metier vira um app independente, com ícone próprio e tela cheia.";
      }
      setSteps([
        "Escolha “instalar agora”.",
        "Confirme a instalação na janela do navegador.",
        "Abra o metier pelo ícone, como qualquer outro app."
      ]);
    } else if (isAndroid) {
      if (copyNode) {
        copyNode.textContent = "O app abre em tela cheia, com ícone próprio na tela inicial.";
      }
      setSteps([
        { icon: "menu", text: "Abra o menu do navegador (⋮)." },
        { icon: "install", text: "Escolha “Instalar aplicativo” ou “Adicionar à tela inicial”." },
        "Confirme a instalação."
      ]);
    } else {
      if (copyNode) {
        copyNode.textContent = "No computador, o metier abre como uma janela independente.";
      }
      setSteps([
        { icon: "install", text: "Clique no ícone de instalação na barra de endereço do Chrome ou Edge." },
        "Ou abra o menu do navegador e escolha “Instalar metier”.",
        "Confirme a instalação."
      ]);
    }

    setPlatform();
    if (copyButton) {
      const needsCopy = isInApp || (isIOS && !isSafari);
      copyButton.hidden = isIOS && isSafari && !isInApp;
      copyButton.textContent = needsCopy ? "copiar endereço" : "copiar link";
    }
    if (actionButton) {
      actionButton.hidden =
        isIOS || isInApp || (typeof navigator.install !== "function" && !deferredPrompt);
      actionButton.disabled = false;
      actionButton.textContent = "instalar agora";
    }
    if (dismissButton) dismissButton.textContent = isIOS || isInApp ? "entendi" : "agora não";
    sheet.hidden = false;
    void sheet.offsetWidth;
    sheet.classList.add("is-open");
    root.classList.add("is-install-open");
    sheetOpen = true;
    window.setTimeout(() => {
      if (dismissButton) dismissButton.focus({ preventScroll: true });
    }, 80);
  };

  const closeSheet = () => {
    if (!sheet || sheet.hidden) return;
    sheetOpen = false;
    sheet.classList.remove("is-open");
    root.classList.remove("is-install-open");
    window.setTimeout(() => {
      if (!sheetOpen) {
        sheet.hidden = true;
        if (lastTrigger && typeof lastTrigger.focus === "function") {
          lastTrigger.focus({ preventScroll: true });
        }
      }
    }, 280);
  };

  const runInstallApi = () => {
    if (installing || typeof navigator.install !== "function") {
      return Promise.resolve("unavailable");
    }
    installing = true;
    return navigator
      .install()
      .then(() => {
        applyState();
        if (sheetOpen) closeSheet();
        return "ok";
      })
      .catch((error) => (error && error.name === "AbortError" ? "aborted" : "error"))
      .then((result) => {
        installing = false;
        return result;
      });
  };

  const requestInstall = (trigger) => {
    if (isStandalone() || isIOS || isInApp) {
      if (!isStandalone()) openSheet(trigger);
      return;
    }
    if (typeof navigator.install === "function") {
      runInstallApi().then((result) => {
        if (result === "error") openSheet(trigger);
      });
      return;
    }
    if (!deferredPrompt) {
      openSheet(trigger);
      return;
    }
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    try {
      promptEvent.prompt();
      promptEvent.userChoice
        .then((choice) => {
          if (choice && choice.outcome === "accepted") applyState();
        })
        .catch(() => {});
    } catch (error) {
      openSheet(trigger);
    }
  };

  installButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      requestInstall(button);
    });
  });

  if (dismissButton) dismissButton.addEventListener("click", closeSheet);
  if (copyButton) copyButton.addEventListener("click", copyAddress);
  if (scrim) scrim.addEventListener("click", closeSheet);
  if (actionButton) {
    actionButton.addEventListener("click", () => {
      if (isIOS || isInApp) return;
      if (statusNode) statusNode.textContent = "";
      if (typeof navigator.install === "function") {
        const label = actionButton.textContent;
        actionButton.disabled = true;
        actionButton.textContent = "abrindo...";
        runInstallApi().then((result) => {
          actionButton.disabled = false;
          actionButton.textContent = label;
          if (result === "error") {
            showStatus("não foi possível instalar por aqui");
          }
        });
        return;
      }
      if (!deferredPrompt) {
        showStatus("use o ícone de instalação na barra de endereço");
        return;
      }
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        promptEvent.prompt();
        promptEvent.userChoice
          .then((choice) => {
            if (choice && choice.outcome === "accepted") {
              applyState();
              closeSheet();
            }
          })
          .catch(() => {});
      } catch (error) {
        showStatus("não foi possível abrir o instalador");
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (!sheetOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeSheet();
      return;
    }
    if (event.key !== "Tab" || !sheet) return;
    const focusable = Array.from(
      sheet.querySelectorAll("button:not([hidden]):not([disabled]), [href]")
    ).filter((node) => node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  if (dismissButton) dismissButton.textContent = "agora não";

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (actionButton && sheetOpen && !isIOS && !isInApp) actionButton.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    document.body.classList.add("is-standalone");
    if (sheetOpen) closeSheet();
  });

  const onDisplayChange = () => applyState();
  if (standaloneQuery.addEventListener) {
    standaloneQuery.addEventListener("change", onDisplayChange);
  } else if (standaloneQuery.addListener) {
    standaloneQuery.addListener(onDisplayChange);
  }

  applyState();

  let updateRegistration = null;
  let updateNotice = null;
  let refreshing = false;
  let hadController = false;

  const removeUpdateNotice = () => {
    if (!updateNotice) return;
    const node = updateNotice;
    updateNotice = null;
    node.classList.remove("is-open");
    window.setTimeout(() => node.remove(), 260);
  };

  const showUpdateNotice = () => {
    if (updateNotice || !document.body) return;
    const node = document.createElement("div");
    node.className = "app-update";
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");

    const text = document.createElement("span");
    text.className = "app-update__text";
    text.textContent = "nova versão pronta";

    const action = document.createElement("button");
    action.className = "app-update__action";
    action.type = "button";
    action.textContent = "atualizar";
    action.addEventListener("click", () => {
      refreshing = true;
      if (updateRegistration && updateRegistration.waiting) {
        updateRegistration.waiting.postMessage("metier:skip-waiting");
      }
      window.setTimeout(() => window.location.reload(), 160);
    });

    const close = document.createElement("button");
    close.className = "app-update__close";
    close.type = "button";
    close.setAttribute("aria-label", "lembrar depois");
    close.textContent = "×";
    close.addEventListener("click", removeUpdateNotice);

    node.append(text, action, close);
    document.body.append(node);
    void node.offsetWidth;
    node.classList.add("is-open");
    updateNotice = node;
    window.setTimeout(() => {
      if (updateNotice === node) removeUpdateNotice();
    }, 30000);
  };

  const checkForUpdate = () => {
    if (!updateRegistration) return Promise.resolve(false);
    return updateRegistration
      .update()
      .then(() => true)
      .catch(() => false);
  };

  if ("serviceWorker" in navigator && (window.isSecureContext || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker
        .register("sw.js", { scope: "./", updateViaCache: "none" })
        .then((registration) => {
          updateRegistration = registration;

          if (registration.waiting && navigator.serviceWorker.controller) {
            showUpdateNotice();
          }

          registration.addEventListener("updatefound", () => {
            const worker = registration.installing;
            if (!worker) return;
            worker.addEventListener("statechange", () => {
              if (
                worker.state === "installed" &&
                (registration.active || navigator.serviceWorker.controller)
              ) {
                showUpdateNotice();
              }
            });
          });

          window.setTimeout(() => registration.update().catch(() => {}), 1500);
        })
        .catch(() => {});

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController) {
          hadController = true;
          return;
        }
        if (!refreshing) showUpdateNotice();
      });

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          if (updateRegistration) updateRegistration.update().catch(() => {});
        }
      });

      window.setInterval(() => {
        if (document.visibilityState === "visible" && updateRegistration) {
          updateRegistration.update().catch(() => {});
        }
      }, 30 * 60 * 1000);
    });
  }

  window.MetierInstall = {
    open: openSheet,
    close: closeSheet,
    install: requestInstall,
    hasPrompt: () => !!deferredPrompt,
    hasInstallApi: () => typeof navigator.install === "function",
    isStandalone,
    isIOS,
    isAndroid,
    update: checkForUpdate
  };
})();
