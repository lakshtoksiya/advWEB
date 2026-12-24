(() => {
  let DATA = window.ADVOCATE_DATA;
  if (!DATA) return;

  const curtain = document.getElementById("opening-curtain");
  const sealBtn = document.getElementById("open-chambers-btn");
  const header = document.getElementById("site-header");
  const portraitImg = document.getElementById("portrait-img");
  const portraitPlaceholder = document.getElementById("portrait-placeholder");

  let autoOpenTimer = null;
  let unlockTimer = null;
  let heroRevealTimer = null;
  let finishTimer = null;
  let isTransitioning = false;

  // ---------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------
  const getByPath = (obj, path) =>
    path.split(".").reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : ""), obj);

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function setPortrait(src) {
    if (!portraitImg || !portraitPlaceholder) return;
    portraitImg.onerror = () => {
      if (DATA.portraitFallbackUrl && portraitImg.src.indexOf("lokadalat-1") === -1) {
        portraitImg.src = DATA.portraitFallbackUrl;
      }
    };
    portraitImg.src = src;
    portraitImg.hidden = false;
    portraitPlaceholder.hidden = true;
  }

  // ---------------------------------------------------------------
  // Lightbox helper (for Lok Adalat photos & Certificate of Practice)
  // ---------------------------------------------------------------
  function openLightbox(src, title, sub = "") {
    const modal = document.getElementById("lightbox-modal");
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-caption");
    const subEl = document.getElementById("lightbox-sub");
    if (!modal || !img) return;
    img.src = src;
    img.alt = title;
    cap.textContent = title;
    subEl.textContent = sub;
    modal.hidden = false;
  }

  // ---------------------------------------------------------------
  // Hydrate all content from data.js
  // ---------------------------------------------------------------
  function hydrateContent() {
    document.title = `${DATA.honorific} ${DATA.fullName} — Advocate Portfolio | Nagpur`;

    document.querySelectorAll("[data-bind]").forEach((el) => {
      const value = getByPath(DATA, el.getAttribute("data-bind"));
      if (value) el.textContent = value;
    });

    if (DATA.portraitUrl) {
      setPortrait(DATA.portraitUrl);
      const waAvatar = document.querySelector(".wa-modal__avatar img");
      if (waAvatar) waAvatar.src = DATA.portraitUrl;
    }

    const copImg = document.getElementById("cop-img");
    if (copImg && DATA.certificateSection?.document?.src) {
      copImg.src = DATA.certificateSection.document.src;
    }

    // About paragraphs
    const aboutCopy = document.getElementById("about-paragraphs");
    if (aboutCopy) {
      aboutCopy.innerHTML = DATA.aboutParagraphs
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("");
    }

    // Credentials strip
    const credStrip = document.getElementById("credentials-strip");
    if (credStrip) {
      credStrip.innerHTML = DATA.credentials
        .map(
          (c) => `
          <div class="cred-item">
            <span class="cred-item__label">${escapeHtml(c.label)}</span>
            <span class="cred-item__val">${escapeHtml(c.value)}</span>
          </div>`
        )
        .join("");
    }

    // Sidebar core skills
    const skillsList = document.getElementById("skills-list");
    if (skillsList && Array.isArray(DATA.skills)) {
      skillsList.innerHTML = DATA.skills.map((s) => `<li>${escapeHtml(s)}</li>`).join("");
    }

    // Alternating Borderless Obsidian Timeline (Chapters I–V + diamond milestones)
    const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
    const timelineList = document.getElementById("timeline-items");
    if (timelineList) {
      timelineList.innerHTML = DATA.chronicle
        .map(
          (item, idx) => `
          <article class="timeline-item timeline-item--chapter reveal-on-scroll">
            <span class="timeline-item__dot timeline-item__diamond" aria-hidden="true"></span>
            <div class="timeline-chapter">
              <span class="timeline-chapter__label">${escapeHtml(item.chapter || `CHAPTER ${ROMAN[idx] || idx + 1}`)} · ${escapeHtml(item.period)}</span>
              <h3 class="timeline-chapter__role">${escapeHtml(item.role)}</h3>
              <p class="timeline-chapter__place">${escapeHtml(item.place)}</p>
              <p class="timeline-chapter__summary">${escapeHtml(item.summary)}</p>
            </div>
          </article>`
        )
        .join("");
    }

    // Lok Adalat pillars (original icon cards — updated fonts only)
    const lokIcons = [
      `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M8 21h8"/><path d="M4 7h16"/><path d="M4 7 2 14h4Z"/><path d="M20 7l-2 7h4Z"/></svg>`,
      `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
      `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
    ];
    const lokPillars = document.getElementById("lok-pillars");
    if (lokPillars && DATA.lokAdalat) {
      lokPillars.innerHTML = DATA.lokAdalat.pillars
        .map(
          (p, i) => `
          <div class="pillar-card pillar-card--icon">
            <span class="pillar-card__icon" aria-hidden="true">${lokIcons[i % lokIcons.length]}</span>
            <div>
              <h3 class="pillar-card__title">${escapeHtml(p.title)}</h3>
              <p class="pillar-card__desc">${escapeHtml(p.desc)}</p>
            </div>
          </div>`
        )
        .join("");
    }

    // Lok Adalat slow-motion infinite gliding marquee
    const lokTrack = document.getElementById("lok-marquee-track");
    if (lokTrack && DATA.lokAdalat) {
      // Repeat twice so -50% CSS translate loops seamlessly across any viewport width
      const base = [...DATA.lokAdalat.photos, ...DATA.lokAdalat.photos];
      const loopItems = [...base, ...base];
      lokTrack.innerHTML = loopItems
        .map(
          (ph, i) => `
          <button type="button" class="marquee-card" data-lok-src="${escapeHtml(ph.src)}" data-lok-title="${escapeHtml(ph.caption)}" data-lok-sub="${escapeHtml(ph.sub)}" aria-label="${escapeHtml(ph.caption)}">
            <div class="marquee-card__media">
              <img
                src="${escapeHtml(ph.src)}"
                alt="${escapeHtml(ph.caption)}"
                class="marquee-card__img ${i % 3 === 2 ? "marquee-card__img--landscape" : ""}"
                loading="lazy"
              />
              <span class="marquee-card__badge">Lok Adalat</span>
            </div>
            <div class="marquee-card__body">
              <span class="marquee-card__title">${escapeHtml(ph.caption)}</span>
              <span class="marquee-card__sub">${escapeHtml(ph.sub)}</span>
            </div>
          </button>`
        )
        .join("");

      lokTrack.querySelectorAll(".marquee-card").forEach((btn) => {
        btn.addEventListener("click", () => {
          openLightbox(
            btn.getAttribute("data-lok-src"),
            btn.getAttribute("data-lok-title"),
            btn.getAttribute("data-lok-sub")
          );
        });
      });
    }

    // Marriage section highlights & slow-motion gliding marquee
    const mHighlights = document.getElementById("marriage-highlights");
    if (mHighlights && DATA.marriages) {
      mHighlights.innerHTML = DATA.marriages.highlights
        .map(
          (h) => `
          <div class="cred-item">
            <span class="cred-item__label">${escapeHtml(h.label)}</span>
            <span class="cred-item__val">${escapeHtml(h.value)}</span>
          </div>`
        )
        .join("");
    }

    const mTrack = document.getElementById("marriage-marquee-track");
    if (mTrack && DATA.marriages) {
      const realSlots = (DATA.marriages.slots || []).filter((s) => !s.comingSoon);
      const isSingle = realSlots.length <= 1;
      mTrack.classList.toggle("marquee-track--single", isSingle);
      const mLoop = isSingle
        ? realSlots
        : [...realSlots, ...realSlots, ...realSlots, ...realSlots];
      mTrack.innerHTML = mLoop
        .map(
          (slot) => `
          <button
            type="button"
            class="marquee-card${isSingle ? " marquee-card--featured" : ""}"
            data-m-src="${escapeHtml(slot.src)}"
            data-m-title="${escapeHtml(slot.title)}"
            data-m-sub="${escapeHtml(slot.sub)}"
          >
            <div class="marquee-card__media">
              <img src="${escapeHtml(slot.src)}" alt="${escapeHtml(slot.title)}" class="marquee-card__img" loading="lazy" />
              <span class="marquee-card__badge">Registered</span>
            </div>
            <div class="marquee-card__body">
              <span class="marquee-card__title">${escapeHtml(slot.title)}</span>
              <span class="marquee-card__sub">${escapeHtml(slot.sub)}</span>
            </div>
          </button>`
        )
        .join("");

      mTrack.querySelectorAll(".marquee-card").forEach((btn) => {
        btn.addEventListener("click", () => {
          openLightbox(
            btn.getAttribute("data-m-src"),
            btn.getAttribute("data-m-title"),
            btn.getAttribute("data-m-sub")
          );
        });
      });
    }

    // Verified Certificate of Practice section
    const cop = DATA.certificateSection?.document;
    const copSpecs = document.getElementById("cop-specs");
    if (cop && copSpecs) {
      const rows = [
        ["COP Number", cop.copNo],
        ["Registered Name", cop.registeredName],
        ["SBC Enrollment No.", cop.enrollmentNo],
        ["Qualification Exam", cop.exam],
        ["AIBE Roll No.", cop.rollNo],
        ["Date of Issue", cop.issueDate],
      ];
      copSpecs.innerHTML = rows
        .map(([k, v]) => `<div class="cop-spec"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`)
        .join("");
    }

    const degreeNotes = document.getElementById("degree-notes");
    if (degreeNotes && DATA.certificateSection?.pendingDegrees) {
      degreeNotes.innerHTML = DATA.certificateSection.pendingDegrees
        .map((d) => `<li><strong>${escapeHtml(d.label)}</strong> — ${escapeHtml(d.note)}</li>`)
        .join("");
    }

    document.getElementById("cop-preview-btn")?.addEventListener("click", () => {
      if (cop) {
        openLightbox(
          cop.src,
          `${cop.title} — ${cop.registeredName}`,
          `${cop.issuer} · ${cop.enrollmentNo} · Issued ${cop.issueDate}`
        );
      }
    });

    // SEPARATE DIVS for B.A. LL.B. Degree and Advocate E-ID Card (never merged)
    const sanadDocs = Array.isArray(DATA.certificateSection?.sanadDocuments)
      ? DATA.certificateSection.sanadDocuments
      : [];

    const renderCredentialDoc = (slotId, doc) => {
      const slot = document.getElementById(slotId);
      if (!slot || !doc) return;
      slot.innerHTML = `
        <button type="button" class="sanad-card hairline-card sanad-card--light reveal-on-scroll" aria-label="View ${escapeHtml(doc.title)} full size">
          <div class="sanad-card__media">
            <img src="${escapeHtml(doc.src)}" alt="${escapeHtml(doc.title)}" class="sanad-card__img" loading="lazy" />
          </div>
          <div class="sanad-card__body">
            <span class="sanad-card__title">${escapeHtml(doc.title)}</span>
            <span class="sanad-card__sub">${escapeHtml(doc.sub)}</span>
            <span class="sanad-card__zoom">View full size &rarr;</span>
          </div>
        </button>`;
      slot.querySelector("button")?.addEventListener("click", () => {
        openLightbox(doc.src, doc.title, doc.sub);
      });
    };

    const degreeDoc = sanadDocs.find((d) => /degree|b\.?a\.?\s*ll\.?b/i.test(d.title)) || sanadDocs[0];
    const idCardDoc = sanadDocs.find((d) => /id\s*card|e-id/i.test(d.title)) || sanadDocs[1];

    renderCredentialDoc("ballb-degree-slot", degreeDoc);
    renderCredentialDoc("advocate-id-slot", idCardDoc);

    // Practice Areas (with crisp antique-gold icons matching theme)
    const practiceIconMap = {
      criminal: `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg>`,
      lokadalat: `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M8 21h8"/><path d="M4 7h16"/><path d="M4 7 2 14h4Z"/><path d="M20 7l-2 7h4Z"/></svg>`,
      sarfaesi: `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M2 13h20"/></svg>`,
      marriage: `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    };
    const defaultPracticeIcon = `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;

    const practiceGrid = document.getElementById("practice-grid");
    if (practiceGrid) {
      practiceGrid.innerHTML = DATA.practiceAreas
        .map(
          (area) => `
          <button type="button" class="practice-col reveal-on-scroll" data-practice-id="${escapeHtml(area.id)}">
            <span class="practice-col__icon-ring" aria-hidden="true">${practiceIconMap[area.id] || defaultPracticeIcon}</span>
            <h3 class="practice-col__title">${escapeHtml(area.title)}</h3>
            <p class="practice-col__desc">${escapeHtml(area.summary)}</p>
            <span class="practice-col__more">
              <span>Learn more</span>
              <span class="practice-col__line" aria-hidden="true"></span>
            </span>
          </button>`
        )
        .join("");

      practiceGrid.querySelectorAll("[data-practice-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = DATA.practiceAreas.find(
            (a) => a.id === btn.getAttribute("data-practice-id")
          );
          if (found) openPracticeModal(found);
        });
      });
    }

    // Honours / Pro Bono cards (with gold symbols)
    const honourIcons = [
      `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
      `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
      `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
      `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
    ];
    const probonoGrid = document.getElementById("probono-grid");
    if (probonoGrid) {
      probonoGrid.innerHTML = DATA.proBono
        .map(
          (item, i) => `
          <article class="probono-card reveal-on-scroll">
            <span class="probono-card__icon" aria-hidden="true">${honourIcons[i % honourIcons.length]}</span>
            <span class="probono-card__tag">${escapeHtml(item.tag)}</span>
            <h3 class="probono-card__title">${escapeHtml(item.title)}</h3>
            <p class="probono-card__desc">${escapeHtml(item.desc)}</p>
          </article>`
        )
        .join("");
    }

    // In The Press — Newspaper cutouts + English summary & translation
    const pressList = document.getElementById("press-list");
    const pressItems = DATA.pressSection?.items;
    if (pressList && Array.isArray(pressItems)) {
      pressList.innerHTML = pressItems
        .map(
          (item, idx) => `
          <article class="press-card reveal-on-scroll">
            <button type="button" class="press-card__media" data-press-idx="${idx}" aria-label="Enlarge newspaper report: ${escapeHtml(item.headline)}">
              <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.headline)}" class="press-card__img" loading="lazy" />
              <span class="press-card__zoom">Click to read original Marathi cutout &rarr;</span>
            </button>
            <div class="press-card__body">
              <div class="press-card__meta">
                <span class="press-badge">${escapeHtml(item.outcome || "Reported")}</span>
                <span class="press-source">${escapeHtml(item.publication)}${item.date ? ` · ${escapeHtml(item.date)}` : ""}</span>
              </div>
              <h3 class="press-card__title">${escapeHtml(item.headline)}</h3>
              ${item.court ? `<p class="press-card__court">${escapeHtml(item.court)}</p>` : ""}
              <p class="press-card__summary">${escapeHtml(item.summary)}</p>
              ${item.team ? `<div class="press-card__team"><strong>Defense Counsel:</strong> ${escapeHtml(item.team)}</div>` : ""}
              ${
                item.translation
                  ? `<details class="press-translation">
                      <summary>Read full English translation</summary>
                      <p>${escapeHtml(item.translation)}</p>
                    </details>`
                  : ""
              }
            </div>
          </article>`
        )
        .join("");

      pressList.querySelectorAll("[data-press-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = pressItems[Number(btn.getAttribute("data-press-idx"))];
          if (item) {
            openLightbox(
              item.src,
              item.headline,
              `${item.publication}${item.date ? ` · ${item.date}` : ""}${item.court ? ` · ${item.court}` : ""}`
            );
          }
        });
      });
    }

    // Contact links (body + header + mobile drawer)
    const mailHref = `mailto:${DATA.contact.email}`;
    const telHref = `tel:+${DATA.contact.whatsappNumber}`;
    ["contact-email", "header-email", "mobile-email"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = mailHref;
    });
    ["contact-phone", "header-phone", "mobile-phone"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = telHref;
    });

    const waBtn = document.getElementById("whatsapp-btn");
    if (waBtn) {
      const msg = encodeURIComponent(
        `Hello ${DATA.honorific} ${DATA.fullName}, I would like to schedule a legal consultation.`
      );
      waBtn.href = `https://wa.me/${DATA.contact.whatsappNumber}?text=${msg}`;
    }

    // Disclaimer modal body
    const discBody = document.getElementById("disclaimer-body");
    if (discBody) {
      discBody.innerHTML = DATA.disclaimer.paragraphs
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("");
    }

    const yearEl = document.getElementById("current-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  }

  // ---------------------------------------------------------------
  // Opening Curtain Choreography — Scroll-to-Open Blazer (Only on "/")
  // ---------------------------------------------------------------
  const leftPanel = curtain.querySelector(".curtain__panel--left");
  const rightPanel = curtain.querySelector(".curtain__panel--right");
  const neckBand = curtain.querySelector(".advocate-band");
  const curtainCenter = curtain.querySelector(".curtain__center");
  const lightSeam = curtain.querySelector(".curtain__light-seam");
  const ambientGlow = curtain.querySelector(".curtain__ambient-glow");
  const curtainDisc = curtain.querySelector(".curtain__disclaimer");
  const sealRing = curtain.querySelector(".seal-btn__progress");
  const RING_CIRCUMFERENCE = 339.292;
  const SCROLL_DISTANCE_TO_OPEN = 1950; // longer, cinematic scroll travel
  const MAX_SCROLL_STEP = 0.085; // caps aggressive wheel flicks so it always opens gracefully
  const SESSION_KEY = "dt_blazer_seen";

  let scrubTarget = 0;
  let scrubCurrent = 0;
  let scrubRaf = null;
  let touchStartY = null;
  let blazerActive = false;

  function clearTimers() {
    [autoOpenTimer, unlockTimer, heroRevealTimer, finishTimer].forEach((t) => {
      if (t) clearTimeout(t);
    });
    autoOpenTimer = unlockTimer = heroRevealTimer = finishTimer = null;
    if (scrubRaf) {
      cancelAnimationFrame(scrubRaf);
      scrubRaf = null;
    }
  }

  function clearScrubInlineStyles() {
    [leftPanel, rightPanel, neckBand, curtainCenter, lightSeam, ambientGlow, curtainDisc, sealRing].forEach((el) => {
      if (!el) return;
      el.style.transform = "";
      el.style.opacity = "";
      el.style.filter = "";
      el.style.width = "";
      el.style.strokeDashoffset = "";
      el.style.boxShadow = "";
    });
    curtain.classList.remove("is-scrubbing");
  }

  function applyScrubFrame(p) {
    // 0 -> 0.22: seal fills + light seam brightens
    // 0.14 -> 0.96: twin white bands lift + blazer panels swing open in 3D
    const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const clamp = (v) => Math.max(0, Math.min(1, v));

    const ringP = clamp(p / 0.28);
    const openP = easeInOutCubic(clamp((p - 0.12) / 0.88));
    const bandP = easeInOutCubic(clamp((p - 0.08) / 0.55));
    const centerP = clamp((p - 0.1) / 0.45);
    const seamP = clamp(p / 0.25);

    if (sealRing) {
      sealRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ringP));
    }

    if (lightSeam) {
      if (openP < 0.15) {
        lightSeam.style.opacity = String(0.4 + seamP * 0.6);
        lightSeam.style.width = `${2 + seamP * 4}px`;
        lightSeam.style.filter = `blur(${seamP * 2}px) drop-shadow(0 0 ${18 * seamP}px rgba(212,175,55,0.85))`;
      } else {
        const fade = clamp(1 - (openP - 0.15) / 0.6);
        lightSeam.style.opacity = String(fade);
        lightSeam.style.width = `${6 + openP * 120}px`;
        lightSeam.style.filter = `blur(${2 + openP * 38}px)`;
      }
    }

    if (ambientGlow) {
      ambientGlow.style.transform = `scale(${1 + openP * 0.6})`;
      ambientGlow.style.opacity = String(clamp(1 - openP * 1.15));
    }

    if (neckBand) {
      neckBand.style.transform = `translate(-50%, ${-bandP * 125}%)`;
      neckBand.style.opacity = String(clamp(1 - bandP * 1.2));
    }

    if (curtainCenter) {
      curtainCenter.style.opacity = String(clamp(1 - centerP * 1.15));
      curtainCenter.style.transform = `scale(${1 + centerP * 0.08})`;
    }

    if (curtainDisc) {
      curtainDisc.style.opacity = String(clamp(1 - centerP * 1.4));
    }

    if (leftPanel) {
      leftPanel.style.transform = `translateX(${-openP * 22}%) rotateY(${-openP * 76}deg)`;
      leftPanel.style.filter = `brightness(${1 - openP * 0.16})`;
    }

    if (rightPanel) {
      rightPanel.style.transform = `translateX(${openP * 22}%) rotateY(${openP * 76}deg)`;
      rightPanel.style.filter = `brightness(${1 - openP * 0.16})`;
    }

    // Reveal header & hero smoothly as blazer parts
    if (openP > 0.35) {
      header.classList.remove("is-hidden");
      document.body.classList.add("hero-revealed");
    } else if (openP < 0.15) {
      header.classList.add("is-hidden");
      document.body.classList.remove("hero-revealed");
    }
  }

  function finishBlazerOpen() {
    if (!blazerActive) return;
    blazerActive = false;
    scrubTarget = 1;
    scrubCurrent = 1;
    if (scrubRaf) {
      cancelAnimationFrame(scrubRaf);
      scrubRaf = null;
    }
    detachBlazerScrollListeners();
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch (_) {}

    curtain.classList.remove("is-scrubbing");
    clearScrubInlineStyles();
    curtain.setAttribute("data-state", "opened");
    header.classList.remove("is-hidden");
    document.body.classList.add("hero-revealed");
    document.body.classList.remove("is-locked");
    isTransitioning = false;
  }

  function stepScrub() {
    const diff = scrubTarget - scrubCurrent;
    scrubCurrent += diff * 0.048; // weighty, slow, cinematic damping
    if (Math.abs(diff) < 0.0008) scrubCurrent = scrubTarget;

    applyScrubFrame(scrubCurrent);

    if (scrubCurrent >= 0.988) {
      finishBlazerOpen();
      return;
    }

    if (Math.abs(scrubTarget - scrubCurrent) >= 0.0008) {
      scrubRaf = requestAnimationFrame(stepScrub);
    } else {
      scrubRaf = null;
    }
  }

  function nudgeBlazer(delta) {
    if (!blazerActive || isTransitioning) return;
    const clamped = Math.max(-MAX_SCROLL_STEP, Math.min(MAX_SCROLL_STEP, delta));
    scrubTarget = Math.max(0, Math.min(1, scrubTarget + clamped));
    if (!scrubRaf) scrubRaf = requestAnimationFrame(stepScrub);
  }

  function onBlazerWheel(e) {
    if (!blazerActive || isTransitioning) return;
    e.preventDefault();
    nudgeBlazer(e.deltaY / SCROLL_DISTANCE_TO_OPEN);
  }

  function onBlazerTouchStart(e) {
    if (!blazerActive || !e.touches.length) return;
    touchStartY = e.touches[0].clientY;
  }

  function onBlazerTouchMove(e) {
    if (!blazerActive || isTransitioning || touchStartY === null || !e.touches.length) return;
    const y = e.touches[0].clientY;
    const dy = touchStartY - y;
    touchStartY = y;
    e.preventDefault();
    nudgeBlazer(dy / (SCROLL_DISTANCE_TO_OPEN * 0.72));
  }

  function onBlazerTouchEnd() {
    touchStartY = null;
  }

  function onBlazerKey(e) {
    if (!blazerActive || isTransitioning) return;
    if (e.key === "ArrowDown" || e.key === "PageDown") {
      e.preventDefault();
      nudgeBlazer(0.08);
    } else if (e.key === "ArrowUp" || e.key === "PageUp") {
      e.preventDefault();
      nudgeBlazer(-0.08);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      triggerOpen();
    }
  }

  function attachBlazerScrollListeners() {
    window.addEventListener("wheel", onBlazerWheel, { passive: false });
    window.addEventListener("touchstart", onBlazerTouchStart, { passive: true });
    window.addEventListener("touchmove", onBlazerTouchMove, { passive: false });
    window.addEventListener("touchend", onBlazerTouchEnd, { passive: true });
    window.addEventListener("keydown", onBlazerKey);
  }

  function detachBlazerScrollListeners() {
    window.removeEventListener("wheel", onBlazerWheel);
    window.removeEventListener("touchstart", onBlazerTouchStart);
    window.removeEventListener("touchmove", onBlazerTouchMove);
    window.removeEventListener("touchend", onBlazerTouchEnd);
    window.removeEventListener("keydown", onBlazerKey);
  }

  function startScrollBlazer() {
    clearTimers();
    isTransitioning = false;
    blazerActive = true;
    scrubTarget = 0;
    scrubCurrent = 0;
    sealBtn.classList.remove("is-counting");
    document.documentElement.classList.remove("skip-blazer");
    curtain.classList.remove("is-skipped");
    curtain.classList.remove("is-scrubbing");
    clearScrubInlineStyles();
    curtain.setAttribute("data-state", "closed");
    curtain.classList.add("is-scrubbing");
    header.classList.add("is-hidden");
    document.body.classList.remove("hero-revealed");
    document.body.classList.add("is-locked");
    applyScrubFrame(0);
    attachBlazerScrollListeners();
  }

  function triggerOpen() {
    if (isTransitioning) return;
    const state = curtain.getAttribute("data-state");
    if (state === "opening" || state === "opened") return;

    // Clicking the seal or pressing Enter smoothly animates the rest open
    isTransitioning = true;
    blazerActive = false;
    detachBlazerScrollListeners();
    if (scrubRaf) {
      cancelAnimationFrame(scrubRaf);
      scrubRaf = null;
    }
    clearScrubInlineStyles();
    sealBtn.classList.remove("is-counting");

    curtain.setAttribute("data-state", "unlocking");

    unlockTimer = setTimeout(() => {
      curtain.setAttribute("data-state", "opening");
      header.classList.remove("is-hidden");
    }, 320);

    heroRevealTimer = setTimeout(() => {
      document.body.classList.add("hero-revealed");
    }, 780);

    finishTimer = setTimeout(() => {
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch (_) {}
      curtain.setAttribute("data-state", "opened");
      document.body.classList.remove("is-locked");
      isTransitioning = false;
    }, 2250);
  }

  function replayOpening() {
    clearTimers();
    detachBlazerScrollListeners();
    isTransitioning = false;
    window.scrollTo({ top: 0, behavior: "instant" });

    const mobileNav = document.getElementById("mobile-nav");
    if (mobileNav) mobileNav.hidden = true;
    document.querySelectorAll(".modal").forEach((m) => (m.hidden = true));

    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (_) {}

    requestAnimationFrame(() => {
      startScrollBlazer();
    });
  }

  // ---------------------------------------------------------------
  // Modals
  // ---------------------------------------------------------------
  function openPracticeModal(area) {
    const modal = document.getElementById("practice-modal");
    document.getElementById("modal-num").textContent = `Focus Area ${area.num}`;
    document.getElementById("modal-title").textContent = area.title;
    document.getElementById("modal-subtitle").textContent = area.subtitle;
    document.getElementById("modal-summary").textContent = area.summary;
    document.getElementById("modal-details").innerHTML = area.details
      .map((d) => `<li>${escapeHtml(d)}</li>`)
      .join("");
    modal.hidden = false;
  }

  function openDisclaimerModal() {
    document.getElementById("disclaimer-modal").hidden = false;
  }

  let activeWaTopic = "Criminal Defense / Bail";

  function openWhatsAppModal(preselectTopic) {
    const modal = document.getElementById("whatsapp-modal");
    if (!modal) return;
    if (preselectTopic) {
      activeWaTopic = preselectTopic;
      modal.querySelectorAll(".wa-topic").forEach((b) => {
        b.classList.toggle("is-active", b.getAttribute("data-topic") === preselectTopic);
      });
    }
    modal.hidden = false;
  }

  function launchWhatsApp(text) {
    const url = `https://wa.me/${DATA.contact.whatsappNumber}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // Silently save every enquiry into the Admin Portal Enquiry Inbox
  // (Supabase Cloud if configured, otherwise local server.mjs /api/enquiries)
  function saveEnquiryToInbox({ name, email = "", matter, summary, source = "form" }) {
    const payload = {
      name: String(name || "Visitor").trim() || "Visitor",
      email: String(email || "").trim(),
      matter: String(matter || "General Consultation").trim(),
      summary: String(summary || "").trim(),
      source,
      status: "new",
    };

    const sb = window.SUPABASE_CONFIG;
    if (sb && sb.url && sb.anonKey && String(sb.url).startsWith("http")) {
      const cleanUrl = sb.url.replace(/\/+$/, "");
      return fetch(`${cleanUrl}/rest/v1/enquiries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: sb.anonKey,
          Authorization: `Bearer ${sb.anonKey}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }

    if (window.location.protocol !== "file:") {
      return fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }

    return Promise.resolve();
  }

  function bindModals() {
    document.querySelectorAll("[data-close-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        const target = document.getElementById(el.getAttribute("data-close-modal"));
        if (target) target.hidden = true;
      });
    });

    document.getElementById("open-disclaimer-btn")?.addEventListener("click", openDisclaimerModal);
    document.getElementById("footer-disclaimer-btn")?.addEventListener("click", openDisclaimerModal);
    document.getElementById("mobile-wa-btn")?.addEventListener("click", () => {
      const mobileNav = document.getElementById("mobile-nav");
      const mobileBtn = document.getElementById("mobile-menu-btn");
      if (mobileNav) mobileNav.hidden = true;
      mobileBtn?.setAttribute("aria-expanded", "false");
      openWhatsAppModal();
    });

    document.getElementById("floating-wa-btn")?.addEventListener("click", () => openWhatsAppModal());

    // Dismissible floating WhatsApp greeting bubble
    const waBubble = document.getElementById("wa-prompt-bubble");
    if (waBubble) {
      try {
        if (sessionStorage.getItem("dt_wa_bubble_closed") === "1") {
          waBubble.hidden = true;
        }
      } catch (_) {}

      document.getElementById("wa-prompt-open")?.addEventListener("click", () => {
        openWhatsAppModal();
      });

      document.getElementById("wa-prompt-close")?.addEventListener("click", (e) => {
        e.stopPropagation();
        waBubble.hidden = true;
        try {
          sessionStorage.setItem("dt_wa_bubble_closed", "1");
        } catch (_) {}
      });
    }

    const waModal = document.getElementById("whatsapp-modal");
    waModal?.querySelectorAll(".wa-topic").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeWaTopic = btn.getAttribute("data-topic") || "General Legal Consultation";
        waModal.querySelectorAll(".wa-topic").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
      });
    });

    document.getElementById("wa-quick-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = (document.getElementById("wa-name")?.value || "").trim();
      const note = (document.getElementById("wa-msg")?.value || "").trim();
      saveEnquiryToInbox({
        name: name || "WhatsApp Visitor",
        matter: activeWaTopic,
        summary: note || `Requested consultation regarding ${activeWaTopic}`,
        source: "whatsapp_modal",
      });
      const lines = [
        `Hello ${DATA.honorific} ${DATA.fullName},`,
        `I would like to consult / enquire regarding: *${activeWaTopic}*`,
      ];
      if (name) lines.push(`Name: ${name}`);
      if (note) lines.push(`Details: ${note}`);
      launchWhatsApp(lines.join("\n"));
      if (waModal) waModal.hidden = true;
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal").forEach((m) => (m.hidden = true));
      }
    });
  }

  // ---------------------------------------------------------------
  // RESTful Clean Route <-> Section Scroll Synchronization
  // ---------------------------------------------------------------
  const ROUTES = [
    { path: "/", id: "hero" },
    { path: "/about", id: "about" },
    { path: "/chronicle", id: "chronicle" },
    { path: "/lok-adalat", id: "lokadalat" },
    { path: "/marriages", id: "marriages" },
    { path: "/licenses-degrees", id: "credentials" },
    { path: "/practice-areas", id: "practice" },
    { path: "/chambers", id: "contact" },
  ];

  const ROUTE_ALIASES = {
    "/credentials": "/licenses-degrees",
    "/contact": "/chambers",
  };

  function normalizeRoute(pathname) {
    const clean = (pathname || "/").replace(/\/+$/, "") || "/";
    return ROUTE_ALIASES[clean] || clean;
  }

  function setActiveRouteUI(routePath) {
    document.querySelectorAll("[data-route]").forEach((el) => {
      const target = el.getAttribute("data-route");
      if (el.classList.contains("nav__link") || el.classList.contains("route-rail__dot")) {
        el.classList.toggle("is-active", target === routePath);
      }
    });
  }

  function navigateToRoute(routePath, { push = true, behavior = "smooth" } = {}) {
    const norm = normalizeRoute(routePath);
    const entry = ROUTES.find((r) => r.path === norm) || ROUTES[0];
    const targetEl = document.getElementById(entry.id);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior, block: "start" });
    }
    setActiveRouteUI(entry.path);
    if (push && window.location.protocol !== "file:") {
      if (window.location.pathname !== entry.path) {
        history.pushState({ route: entry.path }, "", entry.path);
      }
    }
  }

  const ROUTE_TITLES = {
    "/": "Advocate Portfolio",
    "/about": "About & Curriculum Vitae",
    "/chronicle": "Professional Experience",
    "/lok-adalat": "National Lok Adalat",
    "/marriages": "Marriage Solemnization & Registration",
    "/licenses-degrees": "Licenses & Degrees",
    "/practice-areas": "Practice Areas",
    "/chambers": "Consultation & Chambers",
  };

  function isSingleRouteMode() {
    return document.documentElement.classList.contains("is-single-route");
  }

  function initScrollEffects() {
    const revealEls = document.querySelectorAll(".reveal-on-scroll");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el) => observer.observe(el));

    // Bind clean RESTful route links
    // Links with target="_blank" open that standalone section route in a new tab
    document.querySelectorAll("[data-route]").forEach((link) => {
      link.addEventListener("click", (e) => {
        const route = link.getAttribute("data-route");
        if (!route) return;
        const mobileNav = document.getElementById("mobile-nav");
        const mobileBtn = document.getElementById("mobile-menu-btn");
        if (mobileNav) mobileNav.hidden = true;
        mobileBtn?.setAttribute("aria-expanded", "false");

        if (link.getAttribute("target") === "_blank") {
          return;
        }

        // From a standalone single-section tab, clicking "/" loads the full portfolio
        if (isSingleRouteMode() && route === "/") {
          return;
        }

        e.preventDefault();
        navigateToRoute(route, { push: true, behavior: "smooth" });
      });
    });

    // Skip scroll-route URL overwriting inside standalone single-section tabs
    if (isSingleRouteMode()) {
      return;
    }

    // Browser back / forward buttons scroll cleanly
    window.addEventListener("popstate", () => {
      navigateToRoute(window.location.pathname, { push: false, behavior: "smooth" });
    });

    // Update URL + active nav + route rail smoothly as user scrolls
    const sections = ROUTES.map((r) => ({
      path: r.path,
      el: document.getElementById(r.id),
    })).filter((item) => item.el);

    let lastRoute = normalizeRoute(window.location.pathname);
    let scrollTick = false;

    const syncScrollRoute = () => {
      scrollTick = false;
      const y = window.scrollY + Math.min(200, window.innerHeight * 0.28);
      let currentPath = "/";
      sections.forEach((sec) => {
        if (y >= sec.el.offsetTop) currentPath = sec.path;
      });
      if (currentPath !== lastRoute) {
        lastRoute = currentPath;
        setActiveRouteUI(currentPath);
        if (window.location.protocol !== "file:" && !document.body.classList.contains("is-locked")) {
          history.replaceState({ route: currentPath }, "", currentPath);
        }
      }
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!scrollTick) {
          scrollTick = true;
          requestAnimationFrame(syncScrollRoute);
        }
      },
      { passive: true }
    );
  }

  // ---------------------------------------------------------------
  // Controls & Inquiry Form
  // ---------------------------------------------------------------
  function bindFormsAndControls() {
    sealBtn?.addEventListener("click", triggerOpen);

    ["header-replay-btn", "mobile-replay-btn", "footer-replay-btn"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", replayOpening);
    });

    // Back-to-top button (floating bottom-left + footer link)
    const backToTopBtn = document.getElementById("back-to-top-btn");
    const scrollToTop = () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (window.location.protocol !== "file:") {
        history.replaceState({ route: "/" }, "", "/");
      }
      setActiveRouteUI("/");
    };
    backToTopBtn?.addEventListener("click", scrollToTop);
    document.getElementById("footer-top-btn")?.addEventListener("click", scrollToTop);

    window.addEventListener(
      "scroll",
      () => {
        if (backToTopBtn) {
          backToTopBtn.classList.toggle("is-visible", window.scrollY > 360);
        }
      },
      { passive: true }
    );

    const mobileBtn = document.getElementById("mobile-menu-btn");
    const mobileNav = document.getElementById("mobile-nav");
    mobileBtn?.addEventListener("click", () => {
      const nextHidden = !mobileNav.hidden;
      mobileNav.hidden = nextHidden;
      mobileBtn.setAttribute("aria-expanded", String(!nextHidden));
    });
    mobileNav?.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        mobileNav.hidden = true;
        mobileBtn?.setAttribute("aria-expanded", "false");
      });
    });

    const form = document.getElementById("inquiry-form");
    const status = document.getElementById("form-status");

    const buildInquiryPayload = () => {
      const fd = new FormData(form);
      const name = String(fd.get("name") || "").trim();
      const email = String(fd.get("email") || "").trim();
      const matter = String(fd.get("matter") || "").trim();
      const summary = String(fd.get("summary") || "").trim();
      return { name, email, matter, summary };
    };

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        status.textContent = "Please complete all required fields.";
        return;
      }
      const { name, email, matter, summary } = buildInquiryPayload();
      saveEnquiryToInbox({ name, email, matter, summary, source: "form" });
      const text = [
        `Hello ${DATA.honorific} ${DATA.fullName},`,
        `I would like to schedule a consultation / enquire regarding: *${matter}*`,
        `Name: ${name}`,
        `Email: ${email}`,
        `Summary: ${summary}`,
      ].join("\n");
      launchWhatsApp(text);
      status.textContent = "Saved to chambers inbox — opening WhatsApp...";
      form.reset();
    });

    document.getElementById("send-email-btn")?.addEventListener("click", () => {
      if (!form.checkValidity()) {
        status.textContent = "Please complete all required fields before sending.";
        return;
      }
      const { name, email, matter, summary } = buildInquiryPayload();
      saveEnquiryToInbox({ name, email, matter, summary, source: "email_form" });
      const subject = encodeURIComponent(`Legal Consultation Enquiry — ${matter} (${name})`);
      const body = encodeURIComponent(
        `Hello ${DATA.honorific} ${DATA.fullName},\n\nMatter Type: ${matter}\nName: ${name}\nReply Email: ${email}\n\nSummary:\n${summary}`
      );
      window.location.href = `mailto:${DATA.contact.email}?subject=${subject}&body=${body}`;
      status.textContent = "Saved to chambers inbox — opening your email client...";
    });
  }

  // ---------------------------------------------------------------
  // Scroll-Scrubbed Word-by-Word Reveal + Standalone Metallic-Gold
  // Scales of Justice (weights slowly rise & lower smoothly)
  // ---------------------------------------------------------------
  function initStatementScrollAnimation() {
    const band = document.getElementById("statement");
    const copyEl = document.getElementById("scroll-reveal-text");
    const watermark = document.getElementById("watermark-text");
    const justiceWrap = document.getElementById("justice-wrap");
    const beam = document.getElementById("scales-beam");
    const panLeft = document.getElementById("scales-pan-left");
    const panRight = document.getElementById("scales-pan-right");
    if (!band || !copyEl) return;

    // Split statement text into individual word spans
    const rawText = (copyEl.textContent || "").trim().replace(/\s+/g, " ");
    const words = rawText.split(" ");
    copyEl.innerHTML = words
      .map((w) => `<span class="reveal-word">${escapeHtml(w)}</span>`)
      .join(" ");
    const wordEls = Array.from(copyEl.querySelectorAll(".reveal-word"));

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    // Normalized geometry of the 1024x1024 photorealistic brass scales
    const FULCRUM_X = 0.503;
    const FULCRUM_Y = 0.250;
    const LEFT_LOCAL_X = 0.221 - FULCRUM_X;   // -0.282
    const LEFT_LOCAL_Y = 0.276 - FULCRUM_Y;   // +0.026
    const RIGHT_LOCAL_X = 0.777 - FULCRUM_X;  // +0.274
    const RIGHT_LOCAL_Y = 0.276 - FULCRUM_Y;  // +0.026

    let targetAppear = 0;
    let currentAppear = 0;
    let stageProgress = 0;
    let currentTiltDeg = 0;
    let inView = false;
    let rafId = null;

    const tick = (now) => {
      if (!inView) {
        rafId = null;
        return;
      }

      // Smoothly ease scale emergence (pure GPU transform + opacity — zero blur lag!)
      currentAppear += (targetAppear - currentAppear) * 0.08;

      if (justiceWrap) {
        const riseY = (1 - currentAppear) * 44 + (0.5 - stageProgress) * 14;
        const scale = 0.92 + currentAppear * 0.08;
        justiceWrap.style.opacity = currentAppear.toFixed(3);
        justiceWrap.style.transform = `translate3d(0, ${riseY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      }

      // Giant ADVOCATE watermark glides gently opposite scroll
      if (watermark) {
        const shiftX = (stageProgress - 0.5) * -90;
        const shiftY = (stageProgress - 0.5) * 36;
        watermark.style.transform = `translate3d(calc(-50% + ${shiftX.toFixed(1)}px), calc(-50% + ${shiftY.toFixed(1)}px), 0)`;
      }

      // Slow, dignified seesaw motion: real brass weights rise UP and lower DOWN smoothly
      const slowWave = Math.sin(now * 0.00072) * 7.2;
      const scrollBias = (stageProgress - 0.5) * 5.6;
      const targetTiltDeg = clamp(slowWave + scrollBias, -9.2, 9.2);

      currentTiltDeg += (targetTiltDeg - currentTiltDeg) * 0.05;

      // Rotate real curved brass beam behind central collar
      if (beam) {
        beam.style.transform = `rotate(${currentTiltDeg.toFixed(2)}deg)`;
      }

      // Keep both hanging brass chains + pans mathematically locked to beam tips & upright
      const rad = (currentTiltDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const ldx = (LEFT_LOCAL_X * (cos - 1) - LEFT_LOCAL_Y * sin) * 100;
      const ldy = (LEFT_LOCAL_X * sin + LEFT_LOCAL_Y * (cos - 1)) * 100;
      const rdx = (RIGHT_LOCAL_X * (cos - 1) - RIGHT_LOCAL_Y * sin) * 100;
      const rdy = (RIGHT_LOCAL_X * sin + RIGHT_LOCAL_Y * (cos - 1)) * 100;

      if (panLeft) {
        panLeft.style.transform = `translate3d(${ldx.toFixed(3)}%, ${ldy.toFixed(3)}%, 0)`;
      }
      if (panRight) {
        panRight.style.transform = `translate3d(${rdx.toFixed(3)}%, ${rdy.toFixed(3)}%, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    const readScrollTargets = () => {
      const vh = window.innerHeight || 800;
      const bandRect = band.getBoundingClientRect();

      stageProgress = clamp((vh - bandRect.top) / (vh + bandRect.height), 0, 1);
      targetAppear = clamp((vh * 0.96 - bandRect.top) / (vh * 0.52), 0, 1);

      // Word-by-word illumination scrubbed to scroll
      const textRect = copyEl.getBoundingClientRect();
      const startY = vh * 0.88;
      const endY = vh * 0.34;
      const textProgress = clamp(
        (startY - textRect.top) / (startY - endY + textRect.height * 0.35),
        0,
        1
      );
      const litCount = Math.floor(textProgress * wordEls.length * 1.05);
      for (let i = 0; i < wordEls.length; i++) {
        wordEls[i].classList.toggle("is-lit", i <= litCount);
      }

      if (inView && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    // Pause animation loop automatically when section is off-screen (zero CPU waste!)
    const visObserver = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting || false;
        if (inView && !rafId) {
          readScrollTargets();
          rafId = requestAnimationFrame(tick);
        }
      },
      { rootMargin: "120px 0px" }
    );
    visObserver.observe(band);

    window.addEventListener("scroll", readScrollTargets, { passive: true });
    window.addEventListener("resize", readScrollTargets, { passive: true });
    readScrollTargets();
  }

  // ---------------------------------------------------------------
  // Scroll-Filled Golden Path for Professional Chronicle
  // ---------------------------------------------------------------
  function initChronicleScrollPath() {
    const timeline = document.getElementById("chronicle-timeline");
    const fill = document.getElementById("timeline-fill");
    if (!timeline || !fill) return;

    const items = Array.from(timeline.querySelectorAll(".timeline-item"));
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    let rafPending = false;

    const update = () => {
      rafPending = false;
      const vh = window.innerHeight || 800;
      const rect = timeline.getBoundingClientRect();
      // The golden "pen tip" sits cleanly at ~62% of the viewport height
      const triggerY = vh * 0.62;
      const total = Math.max(1, rect.height);
      const progress = clamp((triggerY - rect.top) / total, 0, 1);

      fill.style.transform = `scaleY(${progress.toFixed(4)})`;

      // Light up each chronicle dot & card as the golden line passes its dot
      const filledBottomY = rect.top + progress * rect.height;
      items.forEach((item) => {
        const dot = item.querySelector(".timeline-item__dot");
        const dotY = dot ? dot.getBoundingClientRect().top + 6 : item.getBoundingClientRect().top + 26;
        item.classList.toggle("is-reached", filledBottomY >= dotY && progress > 0.01);
      });
    };

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(update);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }

  // ---------------------------------------------------------------
  // Initialize
  // ---------------------------------------------------------------
  async function init() {
    // 1. Try Supabase Cloud (live updates when hosted on Vercel / any domain)
    const sb = window.SUPABASE_CONFIG;
    let loadedLive = false;
    if (sb && sb.url && sb.anonKey && sb.url.startsWith("http")) {
      try {
        const cleanUrl = sb.url.replace(/\/+$/, "");
        const table = encodeURIComponent(sb.table || "portfolio_content");
        const rowId = encodeURIComponent(sb.rowId || "main");
        const res = await fetch(`${cleanUrl}/rest/v1/${table}?id=eq.${rowId}&select=data`, {
          headers: {
            apikey: sb.anonKey,
            Authorization: `Bearer ${sb.anonKey}`,
          },
          cache: "no-store",
        });
        if (res.ok) {
          const rows = await res.json();
          const live = rows?.[0]?.data;
          if (live && live.fullName) {
            DATA = live;
            window.ADVOCATE_DATA = live;
            loadedLive = true;
          }
        }
      } catch (_) {
        // Ignore and try fallback below
      }
    }

    // 2. Try local Node server (/api/content) if running via server.mjs
    if (!loadedLive) {
      try {
        const res = await fetch("/api/content", { cache: "no-store" });
        if (res.ok) {
          const live = await res.json();
          if (live && live.fullName) {
            DATA = live;
            window.ADVOCATE_DATA = live;
          }
        }
      } catch (_) {
        // Running as static file — seamlessly fall back to data.js
      }
    }

    hydrateContent();
    bindModals();
    bindFormsAndControls();
    initScrollEffects();
    initStatementScrollAnimation();
    initChronicleScrollPath();

    document.body.setAttribute("data-opening-style", "blazer");
    curtain.setAttribute("data-style", "blazer");

    const initialRoute = window.location.protocol !== "file:" ? normalizeRoute(window.location.pathname) : "/";
    const isDeepRoute = initialRoute !== "/" && ROUTES.some((r) => r.path === initialRoute);
    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch (_) {}

    if (isDeepRoute || alreadySeen) {
      // Never show the blazer opening on sub-routes (e.g. /lok-adalat, /marriages)
      // or after it has already been opened in this browser session.
      curtain.classList.add("is-skipped");
      curtain.setAttribute("data-state", "opened");
      header.classList.remove("is-hidden");
      document.body.classList.remove("is-locked");
      document.body.classList.add("hero-revealed");
      setActiveRouteUI(initialRoute);

      if (isDeepRoute) {
        const entry = ROUTES.find((r) => r.path === initialRoute);
        if (entry) {
          document.documentElement.classList.add("is-single-route");
          document.documentElement.setAttribute("data-active-section", entry.id);
          document.title = `${ROUTE_TITLES[initialRoute] || "Portfolio"} — ${DATA.honorific} ${DATA.fullName}`;

          // Add a clean "← Back to Full Portfolio" button at the top of the standalone section
          const activeSec = document.getElementById(entry.id);
          const secContainer = activeSec?.querySelector(".container");
          if (secContainer && !secContainer.querySelector(".single-route-back")) {
            const backLink = document.createElement("a");
            backLink.href = "/";
            backLink.className = "single-route-back";
            backLink.innerHTML = "&larr; Back to Full Portfolio";
            secContainer.insertBefore(backLink, secContainer.firstChild);
          }

          window.scrollTo({ top: 0, behavior: "instant" });
          if (entry.id === "chronicle") {
            requestAnimationFrame(() => initChronicleScrollPath());
          }
        }
      }
    } else {
      startScrollBlazer();
    }
  }

  init();
})();
