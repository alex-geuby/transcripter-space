(() => {
  document.documentElement.classList.add("js-ready");
  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  /* 1. Liquid Glass Interactive Specular Refraction (tracks cursor smoothly via rAF) */
  if (!prefersReducedMotion) {
    let pointerRaf = false;
    let lastX = 0;
    let lastY = 0;
    const glassCards = Array.from(document.querySelectorAll(".liquid-glass"));

    window.addEventListener(
      "pointermove",
      (e) => {
        lastX = e.clientX;
        lastY = e.clientY;
        if (!pointerRaf) {
          pointerRaf = true;
          window.requestAnimationFrame(() => {
            pointerRaf = false;
            const px = ((lastX / Math.max(1, window.innerWidth)) * 100).toFixed(1) + "%";
            const py = ((lastY / Math.max(1, window.innerHeight)) * 100).toFixed(1) + "%";
            document.documentElement.style.setProperty("--pointer-x", px);
            document.documentElement.style.setProperty("--pointer-y", py);

            for (const card of glassCards) {
              const r = card.getBoundingClientRect();
              if (lastY >= r.top - 160 && lastY <= r.bottom + 160) {
                card.style.setProperty("--mx", `${Math.round(lastX - r.left)}px`);
                card.style.setProperty("--my", `${Math.round(lastY - r.top)}px`);
              }
            }
          });
        }
      },
      { passive: true }
    );
  }

  /* 2. Hero Headline Typewriter Engine (cycles real use cases with variable keystroke rhythm) */
  const heroTwTarget = document.getElementById("hero-typewriter-text");
  if (heroTwTarget) {
    const phrases = [
      "двухчасового созвона за три минуты в Telegram",
      "голосового сообщения в чистый список решений",
      "видеозаписи до 1 ГиБ с полной стенограммой",
      "интервью и лекции на русском и английском",
    ];

    if (prefersReducedMotion) {
      heroTwTarget.textContent = phrases[0];
    } else {
      let phraseIdx = 0;
      let charIdx = 0;
      let deleting = false;

      const stepHeroTypewriter = () => {
        const current = phrases[phraseIdx];
        if (!deleting) {
          charIdx += 1;
          heroTwTarget.textContent = current.slice(0, charIdx);
          if (charIdx >= current.length) {
            deleting = true;
            setTimeout(stepHeroTypewriter, 2600);
            return;
          }
          const ch = current[charIdx - 1];
          const delay = ch === " " ? 55 : 34 + ((charIdx * 13) % 24);
          setTimeout(stepHeroTypewriter, delay);
        } else {
          charIdx -= 1;
          heroTwTarget.textContent = current.slice(0, charIdx);
          if (charIdx <= 0) {
            deleting = false;
            phraseIdx = (phraseIdx + 1) % phrases.length;
            setTimeout(stepHeroTypewriter, 260);
            return;
          }
          setTimeout(stepHeroTypewriter, 18);
        }
      };

      heroTwTarget.textContent = "";
      setTimeout(stepHeroTypewriter, 220);
    }
  }

  /* 3. Interactive Live Console Typewriter (streams Summary & Timecoded Transcript like a typewriter) */
  const summaryLiveEl = document.getElementById("console-summary-live");
  const transcriptLiveEl = document.getElementById("console-transcript-live");
  const eqBarsWrap = document.getElementById("console-eq-bars");
  const replayBtn = document.getElementById("replay-console-tw");
  const liveWordCounter = document.getElementById("console-live-status");

  const CONSOLE_TEXTS = {
    summary:
      "ИТОГИ И ДОГОВОРЕННОСТИ ВСТРЕЧИ\n\n" +
      "1. Прием тяжелых записей: загрузка файлов Zoom и OBS до 1 ГиБ вынесена в окно Telegram MiniApp без лимита в 20 МБ.\n" +
      "2. Биллинг пакетов минут: оплата через Т Банк с выдачей чека и автоначислением минут по Telegram ID клиента.\n" +
      "3. Контрольная точка релиза: четверг, 18:30 по Москве. Ответственные закреплены по блокам бэкенда и витрины.",
    transcript:
      "[00:00:00] Открываем планерку четвертого квартала. Первая задача недели: дать клиентам загрузку гигабайтных видео прямо внутри окна Telegram.\n\n" +
      "[00:05:00] По тарифам утверждаем несгораемые пакеты минут: остаток проверяется локально до обращения к платному API распознавания.\n\n" +
      "[00:10:00] После обработки последнего фрагмента бот присылает единый документ .txt со сводкой и полной стенограммой.",
  };

  let consoleTimer = null;
  let activeConsoleKey = "summary";

  const runConsoleTypewriter = (modeKey, instant = false) => {
    activeConsoleKey = modeKey;
    if (consoleTimer) {
      clearTimeout(consoleTimer);
      consoleTimer = null;
    }
    const targetEl = modeKey === "summary" ? summaryLiveEl : transcriptLiveEl;
    const fullText = CONSOLE_TEXTS[modeKey];
    if (!targetEl || !fullText) return;

    if (instant || prefersReducedMotion) {
      targetEl.textContent = fullText;
      eqBarsWrap?.classList.remove("is-typing");
      if (liveWordCounter) liveWordCounter.textContent = "Печать протокола завершена | 9 фрагментов | Язык: ru, en";
      return;
    }

    targetEl.textContent = "";
    eqBarsWrap?.classList.add("is-typing");
    let pos = 0;

    const tick = () => {
      const step = fullText[pos] === "\n" ? 1 : 2;
      pos = Math.min(fullText.length, pos + step);
      targetEl.textContent = fullText.slice(0, pos);
      if (liveWordCounter) {
        const pct = Math.round((pos / fullText.length) * 100);
        liveWordCounter.textContent = `Печатается протокол: ${pct}% | Поток OpenAI gpt transcribe`;
      }
      if (pos < fullText.length) {
        const lastCh = fullText[pos - 1];
        const pause = lastCh === "." || lastCh === "\n" ? 70 : 18;
        consoleTimer = setTimeout(tick, pause);
      } else {
        eqBarsWrap?.classList.remove("is-typing");
        if (liveWordCounter) liveWordCounter.textContent = "Печать протокола завершена | 9 фрагментов | Язык: ru, en";
      }
    };

    tick();
  };

  if (summaryLiveEl) {
    runConsoleTypewriter("summary", false);
    summaryLiveEl.closest(".specimen-panel-body")?.addEventListener("click", () => {
      runConsoleTypewriter("summary", true);
    });
  }
  if (transcriptLiveEl) {
    transcriptLiveEl.textContent = CONSOLE_TEXTS.transcript;
    transcriptLiveEl.closest(".specimen-panel-body")?.addEventListener("click", () => {
      runConsoleTypewriter("transcript", true);
    });
  }
  if (replayBtn) {
    replayBtn.addEventListener("click", () => runConsoleTypewriter(activeConsoleKey, false));
  }

  /* 4. Mid-Page Scroll-Triggered Typewriter Tagline */
  const taglineLiveEl = document.getElementById("tagline-tw-live");
  const taglineSection = document.getElementById("tagline-section");
  const TAGLINE_TEXT =
    "Вы обсуждаете решения на встрече, а Transcripter печатает чистый протокол и дословную стенограмму прямо в ваш личный чат за считанные минуты.";

  if (taglineLiveEl && taglineSection) {
    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      taglineLiveEl.textContent = TAGLINE_TEXT;
    } else {
      taglineLiveEl.textContent = "";
      let startedTagline = false;
      const tagObs = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && !startedTagline) {
              startedTagline = true;
              obs.unobserve(entry.target);
              let idx = 0;
              const typeNext = () => {
                idx += 1;
                taglineLiveEl.textContent = TAGLINE_TEXT.slice(0, idx);
                if (idx < TAGLINE_TEXT.length) {
                  const ch = TAGLINE_TEXT[idx - 1];
                  setTimeout(typeNext, ch === "," ? 95 : 24);
                }
              };
              typeNext();
            }
          });
        },
        { threshold: 0.35 }
      );
      tagObs.observe(taglineSection);
    }
  }

  /* 5. Floating Navigation & Full-Height Mobile Menu */
  const menuToggle = document.getElementById("mobile-menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu-panel");
  if (menuToggle && mobileMenu) {
    const setMenuOpen = (open) => {
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Закрыть меню разделов" : "Открыть меню разделов");
      mobileMenu.classList.toggle("is-open", open);
      mobileMenu.setAttribute("aria-hidden", String(!open));
    };

    menuToggle.addEventListener("click", () => {
      const next = menuToggle.getAttribute("aria-expanded") !== "true";
      setMenuOpen(next);
    });

    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  /* 6. Active Section Highlighting in Navigation */
  const navAnchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  if (navAnchors.length && "IntersectionObserver" in window) {
    const sectionMap = new Map();
    navAnchors.forEach((a) => {
      const sec = document.querySelector(a.getAttribute("href"));
      if (sec) sectionMap.set(sec, a);
    });
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            navAnchors.forEach((a) => a.removeAttribute("aria-current"));
            const activeLink = sectionMap.get(entry.target);
            if (activeLink) activeLink.setAttribute("aria-current", "true");
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
    );
    sectionMap.forEach((_a, sec) => navObserver.observe(sec));
  }

  /* 7. Section Scroll Reveals */
  const revealSections = document.querySelectorAll(".reveal-section");
  if (revealSections.length && "IntersectionObserver" in window) {
    const revealObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    );
    revealSections.forEach((sec) => revealObs.observe(sec));
  } else {
    revealSections.forEach((sec) => sec.classList.add("is-visible"));
  }

  /* 8. Workspace Specimen Tabs (`tabs` guide + triggers fresh typewriter printout on tab switch) */
  const tablist = document.querySelector(".specimen-tablist");
  if (tablist) {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = Array.from(document.querySelectorAll('.specimen-panels > [role="tabpanel"]'));

    const activateTab = (nextTab, moveFocus = false) => {
      let chosenIdx = 0;
      tabs.forEach((tab, idx) => {
        const isSelected = tab === nextTab;
        if (isSelected) chosenIdx = idx;
        tab.setAttribute("aria-selected", String(isSelected));
        tab.toggleAttribute("focusgroupstart", isSelected);
        tab.tabIndex = isSelected ? 0 : -1;
        const panel = panels[idx];
        if (panel) {
          if (isSelected) {
            panel.removeAttribute("hidden");
            panel.tabIndex = 0;
          } else {
            panel.setAttribute("hidden", "until-found");
            panel.removeAttribute("tabindex");
          }
        }
      });
      if (moveFocus) nextTab.focus();
      if (typeof nextTab.scrollIntoView === "function") {
        nextTab.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
      runConsoleTypewriter(chosenIdx === 0 ? "summary" : "transcript", false);
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activateTab(tab, false));
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
        e.preventDefault();
        const i = tabs.indexOf(tab);
        let nextIdx = i;
        if (e.key === "ArrowRight") nextIdx = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft") nextIdx = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") nextIdx = 0;
        if (e.key === "End") nextIdx = tabs.length - 1;
        activateTab(tabs[nextIdx], true);
      });
    });

    panels.forEach((panel, idx) => {
      panel.addEventListener("beforematch", () => {
        if (tabs[idx]) activateTab(tabs[idx], false);
      });
    });
  }

  /* 9. Searchable FAQ Filter */
  const faqInput = document.getElementById("faq-search-input");
  const faqResetBtn = document.getElementById("faq-reset-btn");
  const faqEmpty = document.getElementById("faq-empty-state");
  const faqItems = Array.from(document.querySelectorAll(".faq-entry"));
  if (faqInput && faqItems.length) {
    const filterFaq = () => {
      const q = faqInput.value.trim().toLowerCase();
      let shown = 0;
      faqItems.forEach((item) => {
        const match = !q || item.textContent.toLowerCase().includes(q);
        item.hidden = !match;
        if (match) shown += 1;
      });
      if (faqEmpty) faqEmpty.hidden = shown > 0;
    };
    faqInput.addEventListener("input", filterFaq);
    if (faqResetBtn) {
      faqResetBtn.addEventListener("click", () => {
        faqInput.value = "";
        filterFaq();
        faqInput.focus();
      });
    }
  }

  /* 10. Modal Dialog Light-Dismiss Fallback (`dialog` guide) */
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dlg.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutside(e, dlg);
      });
      dlg.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutside(e, dlg)) dlg.close();
      });
    }
  }

  /* 11. Form Validation After Interaction + ARIA Sync */
  const linkError = (el, shown) => {
    const errorId = el.dataset?.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const supportsUserInvalid = typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const syncAria = (el, shouldAnnounce = false) => {
    if (!el.matches?.("input, textarea")) return;
    let invalid = false;
    if (supportsUserInvalid) {
      invalid = el.matches(":user-invalid");
    } else {
      const st = dirtyState.get(el);
      if (st?.hasBlurred && st?.hasInteracted) {
        invalid = !el.validity.valid;
        el.classList.toggle("user-invalid-fallback", invalid);
        el.classList.toggle("user-valid-fallback", !invalid);
      }
    }

    if (invalid) {
      if (shouldAnnounce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  document.querySelectorAll("input, textarea").forEach((el) => syncAria(el));
  document.addEventListener(
    "blur",
    (e) => {
      if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
        const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
        st.hasBlurred = true;
        dirtyState.set(e.target, st);
      }
      syncAria(e.target, true);
    },
    true
  );
  document.addEventListener("input", (e) => {
    if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
      const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
      st.hasInteracted = true;
      dirtyState.set(e.target, st);
    }
    if (e.target.hasAttribute?.("aria-invalid")) syncAria(e.target);
  });
  document.addEventListener(
    "change",
    (e) => {
      if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
      }
      syncAria(e.target, true);
    },
    true
  );
  document.addEventListener(
    "invalid",
    (e) => {
      if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
      }
      announced.add(e.target);
      syncAria(e.target);
    },
    true
  );

  /* 12. T-Bank Checkout Modal */
  const dialog = document.getElementById("checkout-dialog");
  const planNameEl = document.getElementById("dialog-plan-name");
  const planPriceEl = document.getElementById("dialog-plan-price");
  const planInput = document.getElementById("checkout-plan-id");
  const miniappPayLink = document.getElementById("miniapp-direct-pay-link");
  const submitBtn = document.getElementById("checkout-submit-btn");
  const submitLabel = document.getElementById("checkout-submit-label");
  const skeletonBox = document.getElementById("checkout-skeleton");
  const feedbackBox = document.getElementById("checkout-feedback");
  const checkoutForm = document.getElementById("checkout-form");
  const closeBtn = document.getElementById("checkout-close-btn");

  const PLANS = {
    start_120: { name: "Пакет Старт (120 минут)", price: "390 ₽", priceRub: 390 },
    pro_600: { name: "Пакет Профи (600 минут)", price: "1 490 ₽", priceRub: 1490 },
    biz_2000: { name: "Пакет Бизнес (2 000 минут)", price: "3 990 ₽", priceRub: 3990 },
  };

  const promoField = document.getElementById("checkout-promo");
  const promoBtn = document.getElementById("checkout-promo-btn");
  const promoClearBtn = document.getElementById("checkout-promo-clear");
  const promoMsgBox = document.getElementById("checkout-promo-msg");
  let activeWebPromo = null;

  const fmtRub = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";

  const syncDialogPriceUI = () => {
    const planId = planInput ? planInput.value : "pro_600";
    const meta = PLANS[planId] || PLANS.pro_600;
    const matched = activeWebPromo && activeWebPromo.applied && activeWebPromo.plan_id === planId;
    if (planNameEl) planNameEl.textContent = meta.name;
    if (matched && activeWebPromo.discount_rub > 0) {
      if (planPriceEl) {
        planPriceEl.innerHTML = `<span class="price-strike">${meta.price}</span><span>${fmtRub(activeWebPromo.final_rub)}</span>`;
      }
      if (submitLabel) {
        submitLabel.textContent = `Оплатить ${fmtRub(activeWebPromo.final_rub)} через Т Банк (${activeWebPromo.discount_label})`;
      }
      if (miniappPayLink) {
        miniappPayLink.href = `https://t.me/Transcription_Sammari_bot?start=${encodeURIComponent(`pay_${planId}__${activeWebPromo.code}`)}`;
      }
    } else {
      if (planPriceEl) planPriceEl.textContent = meta.price;
      if (submitLabel) submitLabel.textContent = `Оплатить ${meta.price} через Т Банк`;
      if (miniappPayLink) {
        miniappPayLink.href = `https://t.me/Transcription_Sammari_bot?start=pay_${encodeURIComponent(planId)}`;
      }
    }
  };

  const applyWebPromo = async (silentIfEmpty = false) => {
    const raw = (promoField?.value || "").trim();
    const planId = planInput ? planInput.value : "pro_600";
    if (!raw) {
      activeWebPromo = null;
      if (promoClearBtn) promoClearBtn.hidden = true;
      if (promoMsgBox && silentIfEmpty) promoMsgBox.hidden = true;
      syncDialogPriceUI();
      return;
    }
    if (promoBtn) promoBtn.disabled = true;
    try {
      const r = await fetch("/api/payments/promo/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: raw, plan_id: planId }),
      });
      const d = await r.json();
      if (r.ok && d.ok && d.promo?.applied) {
        activeWebPromo = d.promo;
        promoField.value = d.promo.code;
        if (promoClearBtn) promoClearBtn.hidden = false;
        if (promoMsgBox) {
          promoMsgBox.hidden = false;
          delete promoMsgBox.dataset.tone;
          promoMsgBox.textContent =
            `Промокод ${d.promo.code} (${d.promo.discount_label}) применен: к оплате ${fmtRub(d.promo.final_rub)} (скидка ${fmtRub(d.promo.discount_rub)}).`;
        }
      } else {
        activeWebPromo = null;
        if (promoClearBtn) promoClearBtn.hidden = false;
        if (promoMsgBox) {
          promoMsgBox.hidden = false;
          promoMsgBox.dataset.tone = "error";
          promoMsgBox.textContent = d.detail || d.error || "Промокод не найден или не подходит к выбранному пакету.";
        }
      }
    } catch {
      activeWebPromo = null;
      if (promoMsgBox) {
        promoMsgBox.hidden = false;
        promoMsgBox.dataset.tone = "error";
        promoMsgBox.textContent = "Ошибка проверки промокода. Попробуйте еще раз.";
      }
    } finally {
      if (promoBtn) promoBtn.disabled = false;
      syncDialogPriceUI();
    }
  };

  promoBtn?.addEventListener("click", () => applyWebPromo(false));
  promoField?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyWebPromo(false);
    }
  });
  promoClearBtn?.addEventListener("click", () => {
    if (promoField) promoField.value = "";
    activeWebPromo = null;
    promoClearBtn.hidden = true;
    if (promoMsgBox) promoMsgBox.hidden = true;
    syncDialogPriceUI();
  });

  if (dialog) {
    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
      if (feedbackBox) {
        feedbackBox.hidden = true;
        feedbackBox.textContent = "";
      }
      if (skeletonBox) skeletonBox.hidden = true;
    });

    if (closeBtn) closeBtn.addEventListener("click", () => dialog.close("cancel"));

    document.querySelectorAll("[data-select-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const planId = btn.getAttribute("data-select-plan");
        if (planInput) planInput.value = planId;
        if (feedbackBox) {
          feedbackBox.hidden = true;
          feedbackBox.textContent = "";
        }
        if (skeletonBox) skeletonBox.hidden = true;
        if ((promoField?.value || "").trim()) {
          applyWebPromo(true);
        } else {
          syncDialogPriceUI();
        }
        dialog.showModal();
      });
    });
  }

  if (checkoutForm) {
    checkoutForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!checkoutForm.checkValidity()) {
        checkoutForm.reportValidity();
        return;
      }

      const planId = planInput.value;
      const tgTarget = document.getElementById("checkout-tg").value.trim();
      const email = document.getElementById("checkout-email").value.trim();
      const consent = document.getElementById("checkout-consent").checked;

      submitBtn.disabled = true;
      if (skeletonBox) skeletonBox.hidden = false;
      if (feedbackBox) {
        feedbackBox.hidden = true;
        feedbackBox.textContent = "";
      }

      try {
        const resp = await fetch("/api/payments/tinkoff/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan_id: planId,
            telegram_account: tgTarget,
            email: email,
            accepted_legal: consent,
            promo_code: activeWebPromo?.applied ? activeWebPromo.code : (promoField?.value || "").trim(),
          }),
        });
        const data = await resp.json();
        if (resp.ok && data.payment_url) {
          window.location.href = data.payment_url;
          return;
        }
        if (feedbackBox) {
          feedbackBox.hidden = false;
          feedbackBox.innerHTML = "";
          const msgSpan = document.createElement("span");
          msgSpan.textContent =
            data.detail ||
            "Платежный шлюз сайта ожидает активации ключей терминала. Откройте бота в Telegram для пополнения баланса в MiniApp: ";
          const botA = document.createElement("a");
          botA.href =
            data.miniapp_deeplink ||
            `https://t.me/Transcription_Sammari_bot?start=pay_${encodeURIComponent(planId)}`;
          botA.textContent = "открыть @Transcription_Sammari_bot";
          botA.rel = "noopener";
          feedbackBox.append(msgSpan, botA);
        }
      } catch (_err) {
        if (feedbackBox) {
          feedbackBox.hidden = false;
          feedbackBox.textContent =
            "Не удалось подключиться к платежному шлюзу. Проверьте сеть или откройте оплату в Telegram MiniApp.";
        }
      } finally {
        if (skeletonBox) skeletonBox.hidden = true;
        submitBtn.disabled = false;
      }
    });
  }
})();
