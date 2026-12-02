/* metier — instalação como aplicativo
   No Android/Chrome usa o convite nativo. No iPhone/iPad mostra o caminho
   do Safari: compartilhar → adicionar à tela de início. */

(function () {
  "use strict";

  const root = document.documentElement;
  const sheet = document.getElementById("installSheet");
  const copyNode = document.getElementById("installCopy");
  const stepsNode = document.getElementById("installSteps");
  const actionButton = document.getElementById("installAction");
  const dismissButton = document.getElementById("installDismiss");
  const scrim = document.getElementById("installScrim");
  const installButtons = Array.from(document.querySelectorAll("[data-install-app]"));

  const ua = navigator.userAgent || "";
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Chromium/i.test(ua);
  const standaloneQuery = window.matchMedia("(display-mode: standalone)");
  let deferredPrompt = null;
  let sheetOpen = false;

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

  const setSteps = (list) => {
    if (!stepsNode) return;
    stepsNode.replaceChildren();
    list.forEach((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      stepsNode.append(item);
    });
  };

  const openSheet = () => {
    if (!sheet || isStandalone()) return;

    if (isIOS) {
      if (copyNode) {
        copyNode.textContent = isSafari
          ? "O app fica na tela de início, abre em tela cheia e mantém sua sessão."
          : "No iPhone e no iPad, a instalação acontece pelo Safari.";
      }
      setSteps(
        isSafari
          ? [
              "Toque no botão Compartilhar, na barra do Safari.",
              "Escolha “Adicionar à Tela de Início”.",
              "Toque em “Adicionar”. O metier aparece como app."
            ]
          : [
              "Abra este endereço no Safari.",
              "Toque em Compartilhar e depois em “Adicionar à Tela de Início”.",
              "Confirme em “Adicionar”."
            ]
      );
    } else if (deferredPrompt) {
      if (copyNode) {
        copyNode.textContent = "O metier vira um app independente, com ícone próprio e tela cheia.";
      }
      setSteps([
        "Toque em “instalar agora”.",
        "Confirme a instalação na janela do navegador.",
        "Abra o metier pelo ícone, como qualquer outro app."
      ]);
    } else if (isAndroid) {
      if (copyNode) {
        copyNode.textContent = "O app abre em tela cheia, com ícone próprio na tela inicial.";
      }
      setSteps([
        "Abra o menu do navegador (⋮).",
        "Escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.",
        "Confirme a instalação."
      ]);
    } else {
      if (copyNode) {
        copyNode.textContent = "No computador, o metier abre como uma janela independente.";
      }
      setSteps([
        "Clique no ícone de instalação na barra de endereço do Chrome ou Edge.",
        "Ou abra o menu do navegador e escolha “Instalar metier”.",
        "Confirme a instalação."
      ]);
    }

    if (actionButton) actionButton.hidden = !deferredPrompt;
    if (dismissButton) dismissButton.textContent = isIOS ? "entendi" : "agora não";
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
      if (!sheetOpen) sheet.hidden = true;
    }, 280);
  };

  installButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      openSheet();
    });
  });

  if (dismissButton) dismissButton.addEventListener("click", closeSheet);
  if (scrim) scrim.addEventListener("click", closeSheet);
  if (actionButton) {
    actionButton.addEventListener("click", () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice
        .then((choice) => {
          if (choice && choice.outcome === "accepted") applyState();
          closeSheet();
        })
        .catch(() => {});
      deferredPrompt = null;
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sheetOpen) {
      event.preventDefault();
      closeSheet();
    }
  });

  if (dismissButton) dismissButton.textContent = "agora não";

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (actionButton && sheetOpen) actionButton.hidden = false;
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
    }, 18000);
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
    isStandalone,
    isIOS,
    isAndroid,
    update: checkForUpdate
  };
})();
