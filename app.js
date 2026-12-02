/* metier — private house */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  document.documentElement.classList.remove("no-js");

  /* ——— helpers —————————————————————————————————— */

  function fallbackCopy(value, done) {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
      done();
    } catch (error) {
      /* no-op */
    }
    area.remove();
  }

  /* ——— custom cursor ————————————————————————————— */

  function initCursor() {
    const cursor = $("#cursor");
    if (!cursor || !finePointer) return;

    document.body.classList.add("has-custom-cursor");
    let hidden = true;

    const move = (event) => {
      if (hidden) {
        hidden = false;
        cursor.classList.remove("is-hidden");
      }
      document.documentElement.style.setProperty("--mx", event.clientX + "px");
      document.documentElement.style.setProperty("--my", event.clientY + "px");
    };

    document.addEventListener("pointermove", move, { passive: true });

    document.addEventListener("pointerover", (event) => {
      const interactive = event.target.closest("a, button, input, [role='button']");
      cursor.classList.toggle("is-hover", Boolean(interactive));
    });

    document.addEventListener("mouseleave", () => {
      hidden = true;
      cursor.classList.add("is-hidden");
    });
  }

  /* ——— hero wordmark video ————————————————————————— */

  function initHeroVideo() {
    const fill = $(".hero__fill");
    const video = $("#heroVideo");
    if (!fill || !video || reducedMotion) return;

    const masksSupported = window.CSS && CSS.supports && (
      CSS.supports("mask-image", 'url("assets/hero-word-mask-wide.png")') ||
      CSS.supports("-webkit-mask-image", 'url("assets/hero-word-mask-wide.png")')
    );
    if (!masksSupported) return;

    let entered = false;
    let visible = true;
    let videoReady = false;
    let masksReady = false;
    let fontsReady = false;

    const show = () => {
      if (!entered || !videoReady || !masksReady || !fontsReady) return;
      fill.classList.add("is-video-ready");
    };

    const play = () => {
      if (!entered || !visible || document.hidden) return;
      const attempt = video.play();
      if (attempt && typeof attempt.catch === "function") attempt.catch(() => {});
    };

    const sync = () => {
      if (!entered || !visible || document.hidden) {
        video.pause();
        return;
      }
      play();
    };

    // No iPhone em modo de baixo consumo o autoplay pode ser bloqueado.
    // O primeiro toque na tela libera o filme, mesmo sem sair do hero.
    ["pointerdown", "touchstart"].forEach((type) => {
      window.addEventListener(type, play, { passive: true });
    });

    const maskImage = new Image();
    maskImage.onload = () => {
      masksReady = true;
      show();
    };
    maskImage.onerror = () => {
      masksReady = false;
    };
    maskImage.src = "assets/hero-word-mask-wide.png";

    // A fonte é só uma espera curta: se o carregamento falhar ou demorar,
    // o vídeo aparece mesmo assim, em vez de deixar o wordmark vazio.
    const fontFallback = window.setTimeout(() => {
      fontsReady = true;
      show();
    }, 1500);

    if (document.fonts && document.fonts.load) {
      document.fonts.load("900 1em Archivo")
        .then(() => {
          window.clearTimeout(fontFallback);
          fontsReady = true;
          show();
        })
        .catch(() => {
          window.clearTimeout(fontFallback);
          fontsReady = true;
          show();
        });
    } else {
      window.clearTimeout(fontFallback);
      fontsReady = true;
    }

    const markVideoReady = () => {
      if (video.readyState < 2) return;
      videoReady = true;
      show();
      sync();
    };

    if (video.readyState >= 2) {
      markVideoReady();
    } else {
      video.addEventListener("loadeddata", markVideoReady, { once: true });
      video.addEventListener("canplay", markVideoReady, { once: true });
    }

    video.addEventListener("error", () => {
      fill.classList.remove("is-video-ready");
    });

    document.addEventListener("metier:entered", () => {
      entered = true;
      show();
      sync();
    });

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        sync();
      }, { rootMargin: "180px 0px" });
      observer.observe(fill);
    }

    document.addEventListener("visibilitychange", sync);
  }

  /* ——— intro ————————————————————————————————————— */

  const intro = $("#intro");
  const site = $("#site");
  const enterButton = $("#enterSite");
  const skipButton = $("#skipIntro");
  const statusText = $("#introStatusText");
  const progressBar = $("#introProgress");
  let introTimers = [];
  let introEntered = false;
  let entryPending = false;
  let introVisualDone = false;

  function clearIntroTimers() {
    introTimers.forEach((timer) => window.clearTimeout(timer));
    introTimers = [];
  }

  function setIntroClass(name, active) {
    if (!intro) return;
    intro.classList.toggle(name, active);
  }

  function soundCanEnter() {
    const sound = window.MetierSound;
    if (!sound) return true;
    if (typeof sound.isMuted === "function" && sound.isMuted()) return true;
    if (typeof sound.isPrimed === "function") return sound.isPrimed();
    if (typeof sound.isReady !== "function") return true;
    return sound.isReady();
  }

  function startIntro() {
    if (!intro) return;
    clearIntroTimers();
    introEntered = false;
    entryPending = false;
    introVisualDone = false;
    intro.hidden = false;
    intro.removeAttribute("aria-hidden");
    intro.removeAttribute("aria-busy");
    intro.classList.remove("is-gone", "is-entering", "is-waiting", "is-retry", "is-ready", "is-secure", "is-connecting");
    if (statusText) statusText.textContent = "Unmarked";
    if (progressBar) progressBar.style.width = "0%";
    if (site) {
      site.classList.remove("is-visible");
      site.setAttribute("aria-hidden", "true");
    }
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    document.body.classList.add("is-locked");
    document.body.classList.remove("is-past-hero");
    const header = $("#siteHeader");
    if (header) header.classList.remove("is-scrolled");
    const resetScroll = () => {
      const root = document.documentElement;
      const scrollBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      root.scrollTop = 0;
      document.body.scrollTop = 0;
      root.style.scrollBehavior = scrollBehavior;
    };
    resetScroll();
    window.requestAnimationFrame(resetScroll);

    if (window.MetierGlobe) window.MetierGlobe.start();

    let forced = false;
    let done = false;

    const finishReady = () => {
      if (done || introEntered || !intro || !introVisualDone) return;
      done = true;
      const settle = 600;
      introTimers.push(window.setTimeout(() => {
        if (!intro || introEntered) return;
        setIntroClass("is-connecting", false);
        setIntroClass("is-secure", true);
        setIntroClass("is-ready", true);
        if (statusText) statusText.textContent = "Seal accepted";
        if (progressBar) progressBar.style.width = "100%";
      }, settle));
    };

    const maybeReady = () => {
      if (done || introEntered || !intro || !introVisualDone) return;
      if (!forced && !soundCanEnter()) return;
      finishReady();
    };

    const pollReady = () => {
      if (done || introEntered || !intro) return;
      maybeReady();
      if (done) return;
      introTimers.push(window.setTimeout(pollReady, 150));
    };

    if (reducedMotion) {
      introVisualDone = true;
      setIntroClass("is-connecting", true);
      if (statusText) statusText.textContent = "Reading the seal";
      if (progressBar) progressBar.style.width = "66%";
      maybeReady();
      if (!done) pollReady();
    } else {
      introTimers.push(window.setTimeout(() => {
        setIntroClass("is-connecting", true);
        if (statusText) statusText.textContent = "Reading the seal";
        if (progressBar) progressBar.style.width = "32%";
      }, 520));

      introTimers.push(window.setTimeout(() => {
        if (statusText && !intro.classList.contains("is-ready")) {
          statusText.textContent = "Catching the signal";
        }
        if (progressBar) progressBar.style.width = "66%";
      }, 1700));

      introTimers.push(window.setTimeout(() => {
        introVisualDone = true;
        maybeReady();
        if (!done) pollReady();
      }, 2200));
    }

    introTimers.push(window.setTimeout(() => {
      forced = true;
      maybeReady();
    }, 5500));
  }

  function enterSite(options) {
    const bypassSound = Boolean(options && options.bypassSound);
    if (!intro || introEntered || intro.hidden) return;
    if (entryPending && !bypassSound) return;
    if (!bypassSound && !intro.classList.contains("is-ready")) return;

    entryPending = true;
    clearIntroTimers();
    setIntroClass("is-retry", false);
    setIntroClass("is-ready", true);
    setIntroClass("is-secure", true);
    if (progressBar) progressBar.style.width = "100%";

    const revealSite = () => {
      if (!intro || intro.hidden || introEntered) return;
      entryPending = false;
      introEntered = true;
      setIntroClass("is-waiting", false);
      setIntroClass("is-retry", false);
      intro.removeAttribute("aria-busy");
      setIntroClass("is-entering", true);
      if (statusText) statusText.textContent = "Seal accepted";

      if (site) {
        site.classList.add("is-visible");
        site.setAttribute("aria-hidden", "false");
      }
      document.body.classList.remove("is-locked");
      document.dispatchEvent(new Event("metier:entered"));

      introTimers.push(window.setTimeout(() => {
        setIntroClass("is-gone", true);
      }, reducedMotion ? 0 : 420));

      introTimers.push(window.setTimeout(() => {
        if (intro) {
          intro.hidden = true;
          intro.setAttribute("aria-hidden", "true");
        }
        if (window.MetierGlobe) window.MetierGlobe.stop();
        introTimers = [];
      }, reducedMotion ? 60 : 1500));
    };

    const sound = window.MetierSound;
    if (sound) {
      if (typeof sound.startFromTop === "function") {
        sound.startFromTop();
      } else if (typeof sound.play === "function") {
        sound.play();
      }
    }

    if (bypassSound) {
      if (statusText) statusText.textContent = "Seal accepted";
      revealSite();
      return;
    }

    const waiting =
      sound && typeof sound.willStart === "function" && sound.willStart();

    if (!waiting) {
      if (statusText) statusText.textContent = "Seal accepted";
      revealSite();
      return;
    }

    setIntroClass("is-waiting", true);
    intro.setAttribute("aria-busy", "true");
    if (statusText) statusText.textContent = "Opening the room";
    const wait =
      typeof sound.whenAudible === "function"
        ? sound.whenAudible(5000)
        : Promise.resolve();
    wait.then(() => {
      if (!intro || intro.hidden || introEntered) return;
      const stillWaiting =
        typeof sound.willStart === "function" && sound.willStart();
      const audibleNow =
        typeof sound.isAudible === "function" && sound.isAudible();
      if (audibleNow || !stillWaiting) {
        revealSite();
        return;
      }

      entryPending = false;
      setIntroClass("is-waiting", false);
      setIntroClass("is-retry", true);
      intro.removeAttribute("aria-busy");
      if (statusText) statusText.textContent = "Waiting for sound";

      const watchSound = () => {
        if (!intro || intro.hidden || introEntered || !intro.classList.contains("is-retry")) {
          return;
        }
        if (typeof sound.isAudible === "function" && sound.isAudible()) {
          revealSite();
          return;
        }
        introTimers.push(window.setTimeout(watchSound, 200));
      };
      introTimers.push(window.setTimeout(watchSound, 200));
    });
  }

  function bindIntro() {
    if (!intro) return;

    if (enterButton) {
      enterButton.addEventListener("click", (event) => {
        event.stopPropagation();
        enterSite();
      });
    }

    if (skipButton) {
      skipButton.addEventListener("click", (event) => {
        event.stopPropagation();
        enterSite({ bypassSound: true });
      });
    }

    intro.addEventListener("click", () => enterSite());

    const replay = $("#replayIntro");
    if (replay) {
      replay.addEventListener("click", () => {
        if (!intro.hidden) return;
        startIntro();
      });
    }
  }

  /* ——— soundtrack ———————————————————————————————— */

  function initSound() {
    const START_AT_MS = 6000;
    const dock = $("#soundtrack");
    const toggle = $("#soundToggle");
    const panel = $("#soundtrackPanel");
    const close = $("#soundtrackClose");
    const frame = $("#soundcloudPlayer");
    const playButton = $("#soundPlay");
    const playLabel = $("#soundPlayLabel");
    const volume = $("#soundVolume");
    const volumeValue = $("#soundVolumeValue");
    const introSound = $("#introSound");
    if (!dock || !toggle || !panel) return;

    const clampVolume = (value) => {
      const number = Number(value);
      if (!Number.isFinite(number)) return 8;
      return Math.min(100, Math.max(0, Math.round(number)));
    };

    let volumeLevel = 8;
    try {
      const stored = window.localStorage.getItem("metier:sound-volume");
      if (stored !== null) volumeLevel = clampVolume(stored);
    } catch (error) {
      /* storage unavailable */
    }

    let widget = null;
    let widgetReady = false;
    let playing = false;
    let wanted = false;
    let retryTimer = 0;
    let apiTimer = 0;
    let apiAttempts = 0;
    let audible = false;
    let audibleWaiters = [];
    let lastPlayAt = 0;
    let audioRetryTimer = 0;
    let kickTimer = 0;
    let audioRetries = 0;
    let priming = false;
    let primed = false;
    let primeTimer = 0;
    let lastProgressAt = 0;
    let audibleAfter = 0;
    let awaitingTop = false;
    let startSeeked = false;

    const seekToStart = () => {
      if (startSeeked || !widget || !widgetReady) return;
      startSeeked = true;
      try {
        widget.seekTo(START_AT_MS);
      } catch (error) {
        /* widget ainda não aceita seek */
      }
    };

    const clearAudioRetry = () => {
      window.clearTimeout(audioRetryTimer);
      audioRetryTimer = 0;
      window.clearTimeout(kickTimer);
      kickTimer = 0;
    };

    const stopPrime = () => {
      window.clearTimeout(primeTimer);
      primeTimer = 0;
      priming = false;
      primed = false;
      awaitingTop = false;
    };

    const primeWidget = () => {
      if (priming || primed || wanted || !widget || !widgetReady) return;
      if (!document.body.classList.contains("is-locked")) return;
      priming = true;
      widget.setVolume(0);
      widget.play();
      primeTimer = window.setTimeout(() => {
        primeTimer = 0;
        if (priming) primed = true;
      }, 2600);
    };

    const syncVolume = () => {
      if (volume) {
        volume.value = String(volumeLevel);
        volume.style.setProperty("--vol", volumeLevel + "%");
      }
      if (volumeValue) volumeValue.textContent = String(volumeLevel);
    };

    const setVolume = (value, persist) => {
      volumeLevel = clampVolume(value);
      syncVolume();
      if (widget) widget.setVolume(volumeLevel);
      if (!persist) return;
      try {
        window.localStorage.setItem("metier:sound-volume", String(volumeLevel));
      } catch (error) {
        /* storage unavailable */
      }
    };

    const syncIntroSound = () => {
      if (!introSound) return;
      introSound.classList.toggle("is-playing", playing);
      introSound.setAttribute("aria-pressed", String(playing));
      introSound.setAttribute("aria-label", playing ? "Pause soundtrack" : "Play soundtrack");
    };

    const setPlaying = (value) => {
      playing = value;
      dock.classList.toggle("is-playing", value);
      if (playButton) {
        playButton.classList.toggle("is-playing", value);
        playButton.setAttribute("aria-label", value ? "Pause soundtrack" : "Play soundtrack");
      }
      if (playLabel) playLabel.textContent = value ? "pause" : "play";
      syncIntroSound();
      if (value && retryTimer) {
        window.clearTimeout(retryTimer);
        retryTimer = 0;
      }
    };

    const releaseAudibleWaiters = () => {
      const waiters = audibleWaiters;
      audibleWaiters = [];
      waiters.forEach((waiter) => waiter());
    };

    const markAudible = () => {
      if (!wanted || priming || audible || awaitingTop) return;
      if (Date.now() < audibleAfter) return;
      audible = true;
      clearAudioRetry();
      releaseAudibleWaiters();
    };

    const scheduleAudioRetry = (delay) => {
      if (audioRetryTimer || kickTimer || audioRetries >= 2) return;
      if (!wanted || audible || volumeLevel === 0) return;
      audioRetryTimer = window.setTimeout(() => {
        audioRetryTimer = 0;
        if (!wanted || audible || !widget || !widgetReady) return;
        audioRetries += 1;
        widget.pause();
        kickTimer = window.setTimeout(() => {
          kickTimer = 0;
          if (!wanted || audible || !widget || !widgetReady) return;
          widget.setVolume(volumeLevel);
          widget.play();
          scheduleAudioRetry(1600);
        }, 100);
      }, delay || 500);
    };

    const willStart = () => wanted && !audible && volumeLevel > 0;

    const whenAudible = (timeout) =>
      new Promise((resolve) => {
        if (!willStart()) {
          resolve();
          return;
        }
        let settled = false;
        let timer = 0;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          const index = audibleWaiters.indexOf(finish);
          if (index !== -1) audibleWaiters.splice(index, 1);
          resolve();
        };
        audibleWaiters.push(finish);
        timer = window.setTimeout(finish, Math.max(0, Number(timeout) || 3000));
      });

    const bindWidget = () => {
      if (widget || !frame) return;
      if (!(window.SC && window.SC.Widget)) {
        if (!apiTimer && apiAttempts < 40) {
          apiTimer = window.setInterval(() => {
            apiAttempts += 1;
            if (window.SC && window.SC.Widget) {
              window.clearInterval(apiTimer);
              apiTimer = 0;
              bindWidget();
            } else if (apiAttempts >= 40) {
              window.clearInterval(apiTimer);
              apiTimer = 0;
            }
          }, 250);
        }
        return;
      }

      try {
        widget = window.SC.Widget(frame);
      } catch (error) {
        widget = null;
        return;
      }
      widget.bind(window.SC.Widget.Events.READY, () => {
        widgetReady = true;
        widget.setVolume(volumeLevel);
        seekToStart();
        if (wanted) {
          widget.play();
          scheduleAudioRetry(1600);
        } else {
          primeWidget();
        }
      });
      widget.bind(window.SC.Widget.Events.PLAY, (data) => {
        if (priming) return;
        seekToStart();
        setPlaying(true);
        if (data && Number(data.currentPosition) > 40) {
          markAudible();
        } else if (wanted && !audible) {
          clearAudioRetry();
          scheduleAudioRetry(500);
        }
      });
      widget.bind(window.SC.Widget.Events.PLAY_PROGRESS, (data) => {
        const position = Number(data && data.currentPosition) || 0;
        lastProgressAt = Date.now();
        if (priming) {
          if (position > 50) primed = true;
          return;
        }
        seekToStart();
        if (wanted) setPlaying(true);
        if (awaitingTop) {
          if (Date.now() < audibleAfter) return;
          if (position > 1200) return;
          awaitingTop = false;
        }
        if (position > 40) markAudible();
      });
      widget.bind(window.SC.Widget.Events.PAUSE, () => {
        if (!priming) setPlaying(false);
      });
      widget.bind(window.SC.Widget.Events.FINISH, () => {
        wanted = false;
        startSeeked = false;
        stopPrime();
        clearAudioRetry();
        setPlaying(false);
      });
      widget.bind(window.SC.Widget.Events.ERROR, () => {
        wanted = false;
        startSeeked = false;
        stopPrime();
        clearAudioRetry();
        setPlaying(false);
        releaseAudibleWaiters();
      });
    };

    const startPlayback = () => {
      wanted = true;
      awaitingTop = false;
      lastPlayAt = Date.now();
      audioRetries = 0;
      bindWidget();
      if (!widget) return;
      seekToStart();
      if (priming) {
        stopPrime();
        widget.setVolume(volumeLevel);
        audibleAfter = Date.now() + 120;
        setPlaying(true);
        scheduleAudioRetry(1600);
        return;
      }
      if (primed) {
        const live = Date.now() - lastProgressAt < 700;
        stopPrime();
        widget.setVolume(volumeLevel);
        if (live) {
          audibleAfter = Date.now() + 120;
          setPlaying(true);
          scheduleAudioRetry(1600);
          return;
        }
        audibleAfter = 0;
        widget.play();
        scheduleAudioRetry(1600);
        return;
      }
      audibleAfter = 0;
      widget.setVolume(volumeLevel);
      if (widgetReady) {
        widget.play();
        scheduleAudioRetry(1600);
        return;
      }
      if (retryTimer) return;
      retryTimer = window.setTimeout(() => {
        retryTimer = 0;
        if (!wanted || playing || !widget || !widgetReady) return;
        widget.setVolume(volumeLevel);
        widget.play();
        scheduleAudioRetry(1600);
      }, 1800);
    };

    const startFromTop = () => {
      wanted = true;
      audible = false;
      lastPlayAt = Date.now();
      audioRetries = 0;
      clearAudioRetry();
      bindWidget();
      if (!widget) return;
      stopPrime();
      awaitingTop = true;
      audibleAfter = Date.now() + 250;
      widget.pause();
      startSeeked = true;
      widget.seekTo(START_AT_MS);
      widget.setVolume(volumeLevel);
      widget.play();
      scheduleAudioRetry(1600);
    };

    const pausePlayback = () => {
      wanted = false;
      stopPrime();
      clearAudioRetry();
      audioRetries = 0;
      if (widget) {
        widget.pause();
        widget.setVolume(volumeLevel);
      }
      if (retryTimer) {
        window.clearTimeout(retryTimer);
        retryTimer = 0;
      }
      setPlaying(false);
      releaseAudibleWaiters();
    };

    const togglePlayback = () => {
      if (playing) {
        pausePlayback();
      } else {
        startPlayback();
      }
    };

    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close soundtrack player" : "Open soundtrack player");
      panel.classList.toggle("is-open", open);
      panel.setAttribute("aria-hidden", String(!open));
      dock.classList.toggle("is-open", open);

      if (open) {
        dock.classList.remove("is-quiet");
      } else {
        const footer = $("#end");
        if (footer) {
          const span = Math.max(1, footer.offsetHeight - window.innerHeight);
          const progress = -footer.getBoundingClientRect().top / span;
          dock.classList.toggle("is-quiet", progress > 0.36);
        }
      }
    };

    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      setOpen(open);
      if (open && window.MetierSound && !window.MetierSound.isPlaying() && !window.MetierSound.isAudible()) {
        window.MetierSound.play();
      }
    });

    if (close) {
      close.addEventListener("click", () => {
        setOpen(false);
        toggle.focus();
      });
    }

    if (playButton) {
      playButton.addEventListener("click", togglePlayback);
    }

    if (introSound) {
      introSound.addEventListener("click", (event) => {
        event.stopPropagation();
        togglePlayback();
      });
    }

    if (volume) {
      volume.addEventListener("input", () => {
        setVolume(volume.value, false);
      });
      volume.addEventListener("change", () => setVolume(volume.value, true));
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });

    document.addEventListener("pointerdown", (event) => {
      if (toggle.getAttribute("aria-expanded") === "true" && !dock.contains(event.target)) {
        setOpen(false);
      }
    });

    window.MetierSound = {
      isAudible: () => audible,
      isReady: () => widgetReady,
      isPrimed: () => primed || widgetReady || volumeLevel === 0,
      isMuted: () => volumeLevel === 0,
      isWanted: () => wanted,
      isPlaying: () => playing,
      isRequestedRecently: () => Date.now() - lastPlayAt < 800,
      play: startPlayback,
      pause: () => {
        if (widget && widgetReady) widget.pause();
      },
      startFromTop,
      willStart,
      whenAudible
    };

    syncVolume();
    syncIntroSound();
    bindWidget();
  }

  function initFooterActions() {
    const copy = $("#copyLink");
    if (!copy) return;
    const label = $("span", copy);
    const pageUrl = `${location.origin}${location.pathname}`;
    let resetTimer = 0;

    copy.addEventListener("click", () => {
      const done = () => {
        if (label) label.textContent = "link copied";
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          if (label) label.textContent = "copy link";
        }, 1800);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(pageUrl).then(done).catch(() => fallbackCopy(pageUrl, done));
      } else {
        fallbackCopy(pageUrl, done);
      }
    });
  }

  /* ——— scroll stages ————————————————————————————— */

  function initScrollStage() {
    const hero = $("#top");
    const footer = $("#end");
    const header = $("#siteHeader");
    if (!hero) return;

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const smoothstep = (start, end, value) => {
      const x = clamp((value - start) / (end - start), 0, 1);
      return x * x * (3 - 2 * x);
    };
    let ticking = false;

    const update = () => {
      ticking = false;
      const height = window.innerHeight;
      const rect = hero.getBoundingClientRect();
      const span = Math.max(1, hero.offsetHeight - height);
      const progress = clamp(-rect.top / span, 0, 1);
      const ui = 1 - smoothstep(0.08, 0.3, progress);

      hero.style.setProperty("--hero-p", progress.toFixed(4));
      hero.style.setProperty("--hero-ui", ui.toFixed(4));

      if (footer) {
        const footerSpan = Math.max(1, footer.offsetHeight - height);
        const footerProgress = clamp(-footer.getBoundingClientRect().top / footerSpan, 0, 1);
        const meta = smoothstep(0.52, 0.84, footerProgress);
        footer.style.setProperty("--end-p", footerProgress.toFixed(4));
        footer.style.setProperty("--end-meta", meta.toFixed(4));

        const dock = $("#soundtrack");
        if (dock) {
          dock.classList.toggle("is-quiet", !dock.classList.contains("is-open") && footerProgress > 0.36);
        }
      }

      if (header) header.classList.toggle("is-scrolled", window.scrollY > 28);
    };

    const schedule = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
  }

  /* ——— clean hash links ————————————————————————— */

  function initCleanHashLinks() {
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        const hash = link.getAttribute("href");
        if (!hash || hash === "#") return;
        let target = null;
        try {
          target = document.querySelector(hash);
        } catch (error) {
          return;
        }
        if (!target) return;
        event.preventDefault();
        if (window.history && typeof window.history.replaceState === "function") {
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
        if (hash === "#top") {
          window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
        } else {
          target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
        }
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      });
    });
  }

  /* ——— ambient autoplay ——————————————————————— */

  function initAmbientAutoplay() {
    const sound = window.MetierSound;
    if (!sound) return;

    let retries = 0;
    let retryTimer = 0;
    let pollTimer = 0;

    const started = () => {
      const player = window.MetierSound;
      return Boolean(player && (player.isPlaying() || player.isAudible()));
    };

    const cleanup = () => {
      window.clearTimeout(retryTimer);
      window.clearInterval(pollTimer);
      retryTimer = 0;
      pollTimer = 0;
      ["pointerdown", "keydown", "touchstart"].forEach((type) => {
        window.removeEventListener(type, onGesture, true);
      });
    };

    const begin = () => {
      const player = window.MetierSound;
      if (!player || started()) {
        cleanup();
        return;
      }
      player.play();
      retries += 1;
      if (retries < 4) {
        retryTimer = window.setTimeout(begin, 700);
      }
    };

    const onGesture = () => {
      const player = window.MetierSound;
      if (!player) return;
      if (started()) {
        cleanup();
        return;
      }
      player.play();
    };

    // The SoundCloud iframe is loaded with auto_play=true. These calls cover
    // browsers that only honour the flag once the widget API reports ready.
    begin();
    pollTimer = window.setInterval(() => {
      if (started()) cleanup();
    }, 400);

    ["pointerdown", "keydown", "touchstart"].forEach((type) => {
      window.addEventListener(type, onGesture, { capture: true, passive: true });
    });
  }

  /* ——— init ————————————————————————————————————— */

  function init() {
    initCursor();
    initHeroVideo();
    initScrollStage();
    initSound();
    initAmbientAutoplay();
    initFooterActions();
    initCleanHashLinks();

    const year = $("#year");
    if (year) year.textContent = String(new Date().getFullYear());

    if (site) {
      site.classList.add("is-visible");
      site.setAttribute("aria-hidden", "false");
    }
    document.body.classList.remove("is-locked");
    document.dispatchEvent(new Event("metier:entered"));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
