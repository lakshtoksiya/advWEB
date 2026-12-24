(() => {
  const TOKEN_KEY = "dt_admin_token";
  const SB_CFG = window.SUPABASE_CONFIG || {};
  const USE_SUPABASE = Boolean(
    window.supabase &&
      SB_CFG.url &&
      SB_CFG.anonKey &&
      String(SB_CFG.url).startsWith("http")
  );
  const sbClient = USE_SUPABASE
    ? window.supabase.createClient(SB_CFG.url, SB_CFG.anonKey)
    : null;
  const SB_TABLE = SB_CFG.table || "portfolio_content";
  const SB_ROW_ID = SB_CFG.rowId || "main";
  const SB_BUCKET = SB_CFG.bucket || "portfolio-media";

  let token = sessionStorage.getItem(TOKEN_KEY) || "";
  let state = null;
  let activeTab = "profile";
  let dirty = false;

  const loginScreen = document.getElementById("login-screen");
  const adminApp = document.getElementById("admin-app");
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");
  const emailField = document.getElementById("email-field");
  const loginEmail = document.getElementById("login-email");
  const loginSecretLabel = document.getElementById("login-secret-label");
  const loginModeNote = document.getElementById("login-mode-note");
  const modeBadge = document.getElementById("mode-badge");
  const tabHeading = document.getElementById("tab-heading");
  const tabPanel = document.getElementById("tab-panel");
  const dirtyBadge = document.getElementById("dirty-badge");
  const saveBtn = document.getElementById("save-btn");
  const toastEl = document.getElementById("toast");

  if (USE_SUPABASE) {
    if (emailField) emailField.hidden = false;
    if (loginEmail) loginEmail.required = true;
    if (loginSecretLabel) loginSecretLabel.textContent = "Password";
    const pwInput = document.getElementById("login-passcode");
    if (pwInput) pwInput.placeholder = "Enter password";
    if (loginModeNote) loginModeNote.textContent = "Cloud Mode · Supabase Auth & Storage";
    if (modeBadge) {
      modeBadge.textContent = "Cloud · Supabase";
      modeBadge.classList.remove("is-local");
      modeBadge.hidden = false;
    }
  } else {
    if (loginModeNote) loginModeNote.textContent = "Local Mode · Connect supabase-config.js for online editing";
    if (modeBadge) {
      modeBadge.textContent = "Local Server";
      modeBadge.classList.add("is-local");
      modeBadge.hidden = false;
    }
  }

  const TAB_TITLES = {
    inbox: "Enquiry Inbox",
    profile: "Profile & Hero",
    about: "About & Skills",
    lokadalat: "Lok Adalat Gallery",
    marriages: "Marriages Gallery",
    chronicle: "Professional Experience",
    practice: "Practice Areas",
    credentials: "Licenses & Degrees",
    contact: "Contact & Settings",
  };

  let toastTimer = null;
  function toast(msg, isError = false) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("is-error", isError);
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3400);
  }

  function setDirty(flag = true) {
    dirty = flag;
    dirtyBadge.hidden = !flag;
  }

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function api(url, opts = {}) {
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function uploadImage(file, label) {
    if (!file) return null;
    if (file.size > 10 * 1024 * 1024) {
      throw new Error("Image must be under 10 MB.");
    }
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      throw new Error("Only JPG, PNG, or WEBP images are supported.");
    }

    toast(USE_SUPABASE ? "Uploading photo to cloud..." : "Uploading image...");

    if (USE_SUPABASE) {
      const extMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const ext = extMap[file.type] || "jpg";
      const safeLabel = String(label || "photo")
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 28) || "photo";
      const filePath = `${safeLabel}-${Date.now()}.${ext}`;

      const { error } = await sbClient.storage
        .from(SB_BUCKET)
        .upload(filePath, file, { contentType: file.type, upsert: false });
      if (error) throw new Error(error.message);

      const { data } = sbClient.storage.from(SB_BUCKET).getPublicUrl(filePath);
      toast("Uploaded to cloud — tap 'Save & Publish' to go live.");
      return data.publicUrl;
    }

    const dataUrl = await readFileAsDataUrl(file);
    const result = await api("/api/upload", {
      method: "POST",
      body: JSON.stringify({ dataUrl, label }),
    });
    toast("Image uploaded — click 'Save & Publish' to update live site.");
    return result.path;
  }

  function bindValue(el, getter, setter) {
    if (!el) return;
    el.value = getter() ?? "";
    el.addEventListener("input", () => {
      setter(el.value);
      setDirty(true);
    });
  }

  function moveItem(arr, index, delta) {
    const target = index + delta;
    if (target < 0 || target >= arr.length) return;
    const [item] = arr.splice(index, 1);
    arr.splice(target, 0, item);
    setDirty(true);
    renderTab();
  }

  // ---------------------------------------------------------------
  // Auth (Supabase Cloud or Local Node Server)
  // ---------------------------------------------------------------
  async function checkSession() {
    if (USE_SUPABASE) {
      const { data } = await sbClient.auth.getSession();
      if (data?.session) {
        await loadContent();
        showApp();
      } else {
        showLogin();
      }
      return;
    }

    if (!token) {
      showLogin();
      return;
    }
    try {
      const res = await api("/api/session");
      if (res.authenticated) {
        await loadContent();
        showApp();
      } else {
        showLogin();
      }
    } catch {
      showLogin();
    }
  }

  function showLogin() {
    loginScreen.hidden = false;
    adminApp.hidden = true;
  }

  function showApp() {
    loginScreen.hidden = true;
    adminApp.hidden = false;
    refreshInboxBadge();
    renderTab();
  }

  async function loadContent() {
    if (USE_SUPABASE) {
      const { data, error } = await sbClient
        .from(SB_TABLE)
        .select("data")
        .eq("id", SB_ROW_ID)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (data?.data && data.data.fullName) {
        state = data.data;
        setDirty(false);
      } else if (window.ADVOCATE_DATA) {
        // First time setup: pre-fill from data.js so user can click Save & Publish once to seed cloud
        state = JSON.parse(JSON.stringify(window.ADVOCATE_DATA));
        setDirty(true);
        toast("Pre-loaded current website data — click 'Save & Publish' to sync to Supabase.");
      } else {
        throw new Error("No portfolio data found.");
      }
      return;
    }

    state = await api("/api/content");
    setDirty(false);
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.textContent = "";
    const secret = document.getElementById("login-passcode").value;
    try {
      if (USE_SUPABASE) {
        const email = (loginEmail?.value || "").trim();
        const { error } = await sbClient.auth.signInWithPassword({ email, password: secret });
        if (error) throw new Error(error.message);
        document.getElementById("login-passcode").value = "";
        await loadContent();
        showApp();
        return;
      }

      const res = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ passcode: secret }),
      });
      token = res.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      document.getElementById("login-passcode").value = "";
      await loadContent();
      showApp();
    } catch (err) {
      loginError.textContent = err.message;
    }
  });

  document.getElementById("logout-btn").addEventListener("click", async () => {
    if (USE_SUPABASE) {
      await sbClient.auth.signOut().catch(() => {});
    } else {
      try {
        await api("/api/logout", { method: "POST" });
      } catch (_) {}
      token = "";
      sessionStorage.removeItem(TOKEN_KEY);
    }
    showLogin();
  });

  // Save & Publish
  saveBtn.addEventListener("click", async () => {
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
    try {
      if (USE_SUPABASE) {
        const { error } = await sbClient
          .from(SB_TABLE)
          .upsert(
            { id: SB_ROW_ID, data: state, updated_at: new Date().toISOString() },
            { onConflict: "id" }
          );
        if (error) throw new Error(error.message);
        setDirty(false);
        toast("Published live to Supabase! Refresh the website to see your updates.");
        return;
      }

      await api("/api/content", {
        method: "POST",
        body: JSON.stringify(state),
      });
      setDirty(false);
      toast("Saved & published live! Refresh the website to see your updates.");
    } catch (err) {
      toast(err.message, true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save & Publish";
    }
  });

  // Sidebar Tabs
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.getAttribute("data-tab");
      document.querySelectorAll(".nav-tab").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      tabHeading.textContent = TAB_TITLES[activeTab] || "Admin";
      renderTab();
    });
  });

  window.addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // ---------------------------------------------------------------
  // Tab Renderers
  // ---------------------------------------------------------------
  let enquiries = [];
  let inboxFilter = "all";

  async function fetchEnquiries() {
    if (USE_SUPABASE) {
      const { data, error } = await sbClient
        .from("enquiries")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      enquiries = data || [];
      return enquiries;
    }
    enquiries = await api("/api/enquiries");
    return enquiries;
  }

  function updateInboxBadge() {
    const badge = document.getElementById("inbox-badge");
    if (!badge) return;
    const count = enquiries.filter((e) => e.status === "new").length;
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  async function refreshInboxBadge() {
    try {
      await fetchEnquiries();
      updateInboxBadge();
    } catch (_) {
      // ignore if table not yet created in Supabase
    }
  }

  async function setEnquiryStatus(id, status) {
    if (USE_SUPABASE) {
      const { error } = await sbClient.from("enquiries").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      await api(`/api/enquiries/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    }
    const found = enquiries.find((e) => e.id === id);
    if (found) found.status = status;
    updateInboxBadge();
    renderInboxList();
  }

  async function removeEnquiry(id) {
    if (USE_SUPABASE) {
      const { error } = await sbClient.from("enquiries").delete().eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      await api(`/api/enquiries/${encodeURIComponent(id)}`, { method: "DELETE" });
    }
    enquiries = enquiries.filter((e) => e.id !== id);
    updateInboxBadge();
    renderInboxList();
  }

  function formatDateTime(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  }

  function renderInboxList() {
    const wrap = document.getElementById("inbox-list");
    if (!wrap) return;
    const filtered =
      inboxFilter === "all"
        ? enquiries
        : enquiries.filter((item) => item.status === inboxFilter);

    if (!filtered.length) {
      wrap.innerHTML = `<div class="inbox-empty">No ${inboxFilter === "all" ? "" : `${inboxFilter} `}enquiries yet. Every consultation submitted from the website or WhatsApp popup will appear here automatically.</div>`;
      return;
    }

    const sourceLabel = {
      form: "Website Form",
      whatsapp_modal: "WhatsApp Popup",
      email_form: "Email Form",
    };

    wrap.innerHTML = filtered
      .map((item) => {
        const status = item.status || "new";
        const mailHref = item.email
          ? `mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`Re: ${item.matter || "Consultation Enquiry"}`)}`
          : "";
        return `
          <article class="enquiry-card is-${esc(status)}">
            <div class="enquiry-card__top">
              <div>
                <h4 class="enquiry-card__name">${esc(item.name || "Visitor")}</h4>
                <div class="enquiry-card__meta">
                  <span class="matter-tag">${esc(item.matter || "General Consultation")}</span>
                  <span>${esc(formatDateTime(item.created_at))}</span>
                  <span>&middot; ${esc(sourceLabel[item.source] || "Website")}</span>
                  ${item.email ? `<span>&middot; <a href="${mailHref}" style="text-decoration:underline;">${esc(item.email)}</a></span>` : ""}
                </div>
              </div>
              <span class="status-tag status-tag--${esc(status)}">${esc(status)}</span>
            </div>
            <p class="enquiry-card__summary">${esc(item.summary || "No additional message provided.")}</p>
            <div class="enquiry-card__actions">
              ${mailHref ? `<a href="${mailHref}" class="btn btn-navy btn--sm">Reply by Email</a>` : ""}
              ${status !== "read" ? `<button type="button" class="btn btn-outline btn--sm" data-enq-status="read" data-enq-id="${esc(item.id)}">Mark Read</button>` : ""}
              ${status !== "replied" ? `<button type="button" class="btn btn-gold btn--sm" data-enq-status="replied" data-enq-id="${esc(item.id)}">Mark Replied</button>` : ""}
              <button type="button" class="btn btn-danger btn--sm" data-enq-del="${esc(item.id)}">Delete</button>
            </div>
          </article>`;
      })
      .join("");

    wrap.querySelectorAll("[data-enq-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await setEnquiryStatus(btn.dataset.enqId, btn.dataset.enqStatus);
          toast(`Marked as ${btn.dataset.enqStatus}.`);
        } catch (err) {
          toast(err.message, true);
        }
      });
    });

    wrap.querySelectorAll("[data-enq-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await removeEnquiry(btn.dataset.enqDel);
          toast("Enquiry deleted.");
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  }

  async function renderInbox() {
    tabPanel.innerHTML = `
      <div class="card">
        <div class="inbox-toolbar">
          <div class="inbox-filters" role="group" aria-label="Filter enquiries">
            ${["all", "new", "read", "replied"]
              .map(
                (f) => `<button type="button" class="filter-pill ${inboxFilter === f ? "is-active" : ""}" data-filter="${f}">${f[0].toUpperCase() + f.slice(1)}</button>`
              )
              .join("")}
          </div>
          <button id="inbox-refresh" type="button" class="btn btn-outline btn--sm">Refresh Inbox</button>
        </div>
        <div id="inbox-list"><div class="inbox-empty">Loading enquiries...</div></div>
      </div>
    `;

    tabPanel.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        inboxFilter = btn.dataset.filter;
        tabPanel.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        renderInboxList();
      });
    });

    document.getElementById("inbox-refresh").addEventListener("click", async () => {
      try {
        await fetchEnquiries();
        updateInboxBadge();
        renderInboxList();
        toast("Inbox refreshed.");
      } catch (err) {
        toast(err.message, true);
      }
    });

    try {
      await fetchEnquiries();
      updateInboxBadge();
      renderInboxList();
    } catch (err) {
      document.getElementById("inbox-list").innerHTML = `<div class="inbox-empty">Could not load enquiries: ${esc(err.message)}</div>`;
    }
  }

  function renderTab() {
    if (!state) return;
    switch (activeTab) {
      case "inbox": return renderInbox();
      case "profile": return renderProfile();
      case "about": return renderAbout();
      case "lokadalat": return renderLokAdalat();
      case "marriages": return renderMarriages();
      case "chronicle": return renderChronicle();
      case "practice": return renderPractice();
      case "credentials": return renderCredentials();
      case "contact": return renderContact();
    }
  }

  // 1. PROFILE & HERO
  function renderProfile() {
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">Hero Portrait Photo</h3>
            <p class="card__hint">Displayed right after the Blazer opening animation reveals.</p>
          </div>
        </div>
        <div class="media-row">
          <img id="pf-portrait-preview" src="${esc(state.portraitUrl)}" alt="Portrait" class="media-thumb" />
          <div class="media-actions">
            <label class="btn btn-navy" style="align-self:flex-start;">
              Upload New Portrait
              <input id="pf-portrait-file" type="file" accept="image/jpeg,image/png,image/webp" hidden />
            </label>
            <input id="pf-portrait-url" class="input" placeholder="./assets/divya-portrait.jpg" />
            <span class="card__hint">Tip: Vertical (4:5) photo in advocate blazer looks sharpest.</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3 class="card__title">Identity &amp; Headline</h3></div>
        <div class="grid-3">
          <div class="field"><label class="field__label">Honorific</label><input id="pf-honorific" class="input" /></div>
          <div class="field"><label class="field__label">Full Name</label><input id="pf-fullname" class="input" /></div>
          <div class="field"><label class="field__label">Monogram</label><input id="pf-monogram" class="input" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field__label">Blazer Display Name</label><input id="pf-displayname" class="input" /></div>
          <div class="field"><label class="field__label">Designation / Subtitle</label><input id="pf-designation" class="input" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field__label">Qualifications Line</label><input id="pf-qual" class="input" /></div>
          <div class="field"><label class="field__label">Portrait Caption / Enrollment</label><input id="pf-enroll" class="input" /></div>
        </div>
        <div class="field"><label class="field__label">Hero Tagline</label><textarea id="pf-tagline" class="input" rows="3"></textarea></div>
      </div>

      <div class="card">
        <div class="card__head"><h3 class="card__title">Hero Highlight Cards</h3></div>
        <div class="grid-2">
          <div class="field"><label class="field__label">Label 1</label><input id="hl-l1" class="input" /></div>
          <div class="field"><label class="field__label">Value 1</label><input id="hl-v1" class="input" /></div>
          <div class="field"><label class="field__label">Label 2</label><input id="hl-l2" class="input" /></div>
          <div class="field"><label class="field__label">Value 2</label><input id="hl-v2" class="input" /></div>
          <div class="field"><label class="field__label">Label 3</label><input id="hl-l3" class="input" /></div>
          <div class="field"><label class="field__label">Value 3</label><input id="hl-v3" class="input" /></div>
        </div>
      </div>
    `;

    bindValue(document.getElementById("pf-portrait-url"), () => state.portraitUrl, (v) => {
      state.portraitUrl = v;
      document.getElementById("pf-portrait-preview").src = v;
    });
    document.getElementById("pf-portrait-file").addEventListener("change", async (e) => {
      try {
        const path = await uploadImage(e.target.files?.[0], "portrait");
        if (path) {
          state.portraitUrl = path;
          document.getElementById("pf-portrait-url").value = path;
          document.getElementById("pf-portrait-preview").src = path;
          setDirty(true);
        }
      } catch (err) {
        toast(err.message, true);
      }
    });

    bindValue(document.getElementById("pf-honorific"), () => state.honorific, (v) => (state.honorific = v));
    bindValue(document.getElementById("pf-fullname"), () => state.fullName, (v) => (state.fullName = v));
    bindValue(document.getElementById("pf-monogram"), () => state.monogram, (v) => (state.monogram = v));
    bindValue(document.getElementById("pf-displayname"), () => state.displayName, (v) => (state.displayName = v));
    bindValue(document.getElementById("pf-designation"), () => state.designation, (v) => (state.designation = v));
    bindValue(document.getElementById("pf-qual"), () => state.qualifications, (v) => (state.qualifications = v));
    bindValue(document.getElementById("pf-enroll"), () => state.enrollmentNo, (v) => (state.enrollmentNo = v));
    bindValue(document.getElementById("pf-tagline"), () => state.tagline, (v) => (state.tagline = v));

    bindValue(document.getElementById("hl-l1"), () => state.highlights.jurisdictionLabel, (v) => (state.highlights.jurisdictionLabel = v));
    bindValue(document.getElementById("hl-v1"), () => state.highlights.jurisdictionValue, (v) => (state.highlights.jurisdictionValue = v));
    bindValue(document.getElementById("hl-l2"), () => state.highlights.expertiseLabel, (v) => (state.highlights.expertiseLabel = v));
    bindValue(document.getElementById("hl-v2"), () => state.highlights.expertiseValue, (v) => (state.highlights.expertiseValue = v));
    bindValue(document.getElementById("hl-l3"), () => state.highlights.standingLabel, (v) => (state.highlights.standingLabel = v));
    bindValue(document.getElementById("hl-v3"), () => state.highlights.standingValue, (v) => (state.highlights.standingValue = v));
  }

  // 2. ABOUT & SKILLS
  function renderAbout() {
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head"><h3 class="card__title">About &amp; Biography</h3></div>
        <div class="field"><label class="field__label">Section Heading</label><input id="ab-heading" class="input" /></div>
        <div class="grid-2">
          <div class="field"><label class="field__label">Practice Arena</label><input id="ab-arena" class="input" /></div>
          <div class="field"><label class="field__label">Chambers Location</label><input id="ab-loc" class="input" /></div>
        </div>
        <div class="field">
          <label class="field__label">Biography Paragraphs (blank line between paragraphs)</label>
          <textarea id="ab-paras" class="input" rows="8"></textarea>
        </div>
        <div class="field">
          <label class="field__label">Core &amp; Interpretation Skills (one per line)</label>
          <textarea id="ab-skills" class="input" rows="5"></textarea>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3 class="card__title">Credentials Summary Strip</h3></div>
        <div id="ab-creds"></div>
      </div>
    `;

    bindValue(document.getElementById("ab-heading"), () => state.aboutHeading, (v) => (state.aboutHeading = v));
    bindValue(document.getElementById("ab-arena"), () => state.arenaValue, (v) => (state.arenaValue = v));
    bindValue(document.getElementById("ab-loc"), () => state.location, (v) => (state.location = v));

    const parasEl = document.getElementById("ab-paras");
    parasEl.value = (state.aboutParagraphs || []).join("\n\n");
    parasEl.addEventListener("input", () => {
      state.aboutParagraphs = parasEl.value.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
      setDirty(true);
    });

    const skillsEl = document.getElementById("ab-skills");
    skillsEl.value = (state.skills || []).join("\n");
    skillsEl.addEventListener("input", () => {
      state.skills = skillsEl.value.split("\n").map((s) => s.trim()).filter(Boolean);
      setDirty(true);
    });

    const credsEl = document.getElementById("ab-creds");
    credsEl.innerHTML = (state.credentials || [])
      .map(
        (c, i) => `
        <div class="grid-2" style="margin-bottom:10px;">
          <input class="input" data-cl="${i}" value="${esc(c.label)}" placeholder="Label" />
          <input class="input" data-cv="${i}" value="${esc(c.value)}" placeholder="Value" />
        </div>`
      )
      .join("");
    credsEl.querySelectorAll("[data-cl]").forEach((inp) =>
      inp.addEventListener("input", () => {
        state.credentials[Number(inp.dataset.cl)].label = inp.value;
        setDirty(true);
      })
    );
    credsEl.querySelectorAll("[data-cv]").forEach((inp) =>
      inp.addEventListener("input", () => {
        state.credentials[Number(inp.dataset.cv)].value = inp.value;
        setDirty(true);
      })
    );
  }

  // 3. LOK ADALAT GALLERY
  function renderLokAdalat() {
    const la = state.lokAdalat;
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head"><h3 class="card__title">Lok Adalat Overview</h3></div>
        <div class="field"><label class="field__label">Section Title</label><input id="la-title" class="input" /></div>
        <div class="field"><label class="field__label">About Lok Adalat</label><textarea id="la-intro" class="input" rows="4"></textarea></div>
        <div class="field"><label class="field__label">Her Role &amp; Representation</label><textarea id="la-role" class="input" rows="3"></textarea></div>
      </div>

      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">Lok Adalat Photographs (${la.photos.length})</h3>
            <p class="card__hint">Shown in the slow-motion gliding marquee.</p>
          </div>
          <label class="btn btn-gold">
            + Upload Photo
            <input id="la-add-file" type="file" accept="image/jpeg,image/png,image/webp" hidden />
          </label>
        </div>
        <div id="la-photos"></div>
      </div>
    `;

    bindValue(document.getElementById("la-title"), () => la.title, (v) => (la.title = v));
    bindValue(document.getElementById("la-intro"), () => la.intro, (v) => (la.intro = v));
    bindValue(document.getElementById("la-role"), () => la.roleSummary, (v) => (la.roleSummary = v));

    document.getElementById("la-add-file").addEventListener("change", async (e) => {
      try {
        const path = await uploadImage(e.target.files?.[0], "lokadalat");
        if (path) {
          la.photos.unshift({
            src: path,
            caption: "National Lok Adalat Session",
            sub: "District & Sessions Court, Nagpur",
            mirrored: false,
          });
          setDirty(true);
          renderLokAdalat();
        }
      } catch (err) {
        toast(err.message, true);
      }
    });

    const list = document.getElementById("la-photos");
    list.innerHTML = la.photos
      .map(
        (ph, i) => `
        <div class="item-box">
          <div class="item-box__head">
            <span class="item-box__label">Photo ${i + 1}</span>
            <div class="item-box__tools">
              <button type="button" class="btn btn-outline btn--sm" data-la-up="${i}">&uarr;</button>
              <button type="button" class="btn btn-outline btn--sm" data-la-dn="${i}">&darr;</button>
              <button type="button" class="btn btn-danger btn--sm" data-la-del="${i}">Delete</button>
            </div>
          </div>
          <div class="gallery-edit-grid">
            <img src="${esc(ph.src)}" class="gallery-edit-thumb" alt="" />
            <div>
              <div class="field"><label class="field__label">Caption</label><input class="input" data-la-cap="${i}" value="${esc(ph.caption)}" /></div>
              <div class="field"><label class="field__label">Subtitle / Date</label><input class="input" data-la-sub="${i}" value="${esc(ph.sub)}" /></div>
            </div>
          </div>
        </div>`
      )
      .join("");

    list.querySelectorAll("[data-la-up]").forEach((b) => b.addEventListener("click", () => moveItem(la.photos, Number(b.dataset.laUp), -1)));
    list.querySelectorAll("[data-la-dn]").forEach((b) => b.addEventListener("click", () => moveItem(la.photos, Number(b.dataset.laDn), 1)));
    list.querySelectorAll("[data-la-del]").forEach((b) =>
      b.addEventListener("click", () => {
        la.photos.splice(Number(b.dataset.laDel), 1);
        setDirty(true);
        renderLokAdalat();
      })
    );
    list.querySelectorAll("[data-la-cap]").forEach((inp) =>
      inp.addEventListener("input", () => { la.photos[Number(inp.dataset.laCap)].caption = inp.value; setDirty(true); })
    );
    list.querySelectorAll("[data-la-sub]").forEach((inp) =>
      inp.addEventListener("input", () => { la.photos[Number(inp.dataset.laSub)].sub = inp.value; setDirty(true); })
    );
  }

  // 4. MARRIAGES GALLERY
  function renderMarriages() {
    const mg = state.marriages;
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head"><h3 class="card__title">Marriage Section Text</h3></div>
        <div class="field"><label class="field__label">Section Title</label><input id="mg-title" class="input" /></div>
        <div class="field"><label class="field__label">Description</label><textarea id="mg-intro" class="input" rows="3"></textarea></div>
        <div class="field"><label class="field__label">Gallery Note</label><input id="mg-note" class="input" /></div>
      </div>

      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">Marriage Photographs (${mg.slots.length})</h3>
            <p class="card__hint">Upload new photos or uncheck 'Coming Soon' to display them clearly in the marquee.</p>
          </div>
          <label class="btn btn-gold">
            + Upload Marriage Photo
            <input id="mg-add-file" type="file" accept="image/jpeg,image/png,image/webp" hidden />
          </label>
        </div>
        <div id="mg-slots"></div>
      </div>
    `;

    bindValue(document.getElementById("mg-title"), () => mg.title, (v) => (mg.title = v));
    bindValue(document.getElementById("mg-intro"), () => mg.intro, (v) => (mg.intro = v));
    bindValue(document.getElementById("mg-note"), () => mg.galleryNote, (v) => (mg.galleryNote = v));

    document.getElementById("mg-add-file").addEventListener("change", async (e) => {
      try {
        const path = await uploadImage(e.target.files?.[0], "marriage");
        if (path) {
          mg.slots.unshift({
            id: `marriage-${Date.now()}`,
            src: path,
            title: "Registered Marriage — Nagpur",
            sub: "Office of Sub-Registrar & Marriage Officer, Nagpur",
            comingSoon: false,
          });
          setDirty(true);
          renderMarriages();
        }
      } catch (err) {
        toast(err.message, true);
      }
    });

    const list = document.getElementById("mg-slots");
    list.innerHTML = mg.slots
      .map(
        (sl, i) => `
        <div class="item-box">
          <div class="item-box__head">
            <span class="item-box__label">Card ${i + 1} ${sl.comingSoon ? "(Coming Soon)" : "(Published)"}</span>
            <div class="item-box__tools">
              <button type="button" class="btn btn-outline btn--sm" data-mg-up="${i}">&uarr;</button>
              <button type="button" class="btn btn-outline btn--sm" data-mg-dn="${i}">&darr;</button>
              <button type="button" class="btn btn-danger btn--sm" data-mg-del="${i}">Delete</button>
            </div>
          </div>
          <div class="gallery-edit-grid">
            <div>
              <img src="${esc(sl.src)}" class="gallery-edit-thumb" alt="" />
              <label class="btn btn-outline btn--sm btn--full" style="margin-top:8px;">
                Replace Photo
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden data-mg-file="${i}" />
              </label>
            </div>
            <div>
              <div class="field"><label class="field__label">Title</label><input class="input" data-mg-title="${i}" value="${esc(sl.title)}" /></div>
              <div class="field"><label class="field__label">Subtitle / Venue</label><input class="input" data-mg-sub="${i}" value="${esc(sl.sub)}" /></div>
              <label class="checkbox-row">
                <input type="checkbox" data-mg-soon="${i}" ${sl.comingSoon ? "checked" : ""} />
                Show dark "COMING SOON" overlay
              </label>
            </div>
          </div>
        </div>`
      )
      .join("");

    list.querySelectorAll("[data-mg-up]").forEach((b) => b.addEventListener("click", () => moveItem(mg.slots, Number(b.dataset.mgUp), -1)));
    list.querySelectorAll("[data-mg-dn]").forEach((b) => b.addEventListener("click", () => moveItem(mg.slots, Number(b.dataset.mgDn), 1)));
    list.querySelectorAll("[data-mg-del]").forEach((b) =>
      b.addEventListener("click", () => {
        mg.slots.splice(Number(b.dataset.mgDel), 1);
        setDirty(true);
        renderMarriages();
      })
    );
    list.querySelectorAll("[data-mg-title]").forEach((inp) =>
      inp.addEventListener("input", () => { mg.slots[Number(inp.dataset.mgTitle)].title = inp.value; setDirty(true); })
    );
    list.querySelectorAll("[data-mg-sub]").forEach((inp) =>
      inp.addEventListener("input", () => { mg.slots[Number(inp.dataset.mgSub)].sub = inp.value; setDirty(true); })
    );
    list.querySelectorAll("[data-mg-soon]").forEach((cb) =>
      cb.addEventListener("change", () => {
        mg.slots[Number(cb.dataset.mgSoon)].comingSoon = cb.checked;
        setDirty(true);
        renderMarriages();
      })
    );
    list.querySelectorAll("[data-mg-file]").forEach((inp) =>
      inp.addEventListener("change", async (e) => {
        const idx = Number(inp.dataset.mgFile);
        try {
          const path = await uploadImage(e.target.files?.[0], "marriage");
          if (path) {
            mg.slots[idx].src = path;
            mg.slots[idx].comingSoon = false;
            setDirty(true);
            renderMarriages();
          }
        } catch (err) {
          toast(err.message, true);
        }
      })
    );
  }

  // 5. CHRONICLE TIMELINE
  function renderChronicle() {
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head">
          <h3 class="card__title">Professional Experience (${state.chronicle.length})</h3>
          <button id="ch-add" type="button" class="btn btn-gold">+ Add Milestone</button>
        </div>
        <div id="ch-list"></div>
      </div>
    `;

    document.getElementById("ch-add").addEventListener("click", () => {
      state.chronicle.unshift({
        period: "2026",
        role: "New Role / Achievement",
        place: "Nagpur",
        summary: "Describe this milestone.",
        tag: "Highlight",
      });
      setDirty(true);
      renderChronicle();
    });

    const list = document.getElementById("ch-list");
    list.innerHTML = state.chronicle
      .map(
        (c, i) => `
        <div class="item-box">
          <div class="item-box__head">
            <span class="item-box__label">Entry ${i + 1}</span>
            <div class="item-box__tools">
              <button type="button" class="btn btn-outline btn--sm" data-ch-up="${i}">&uarr;</button>
              <button type="button" class="btn btn-outline btn--sm" data-ch-dn="${i}">&darr;</button>
              <button type="button" class="btn btn-danger btn--sm" data-ch-del="${i}">Delete</button>
            </div>
          </div>
          <div class="grid-3">
            <div class="field"><label class="field__label">Period</label><input class="input" data-ch-k="period" data-i="${i}" value="${esc(c.period)}" /></div>
            <div class="field"><label class="field__label">Tag</label><input class="input" data-ch-k="tag" data-i="${i}" value="${esc(c.tag)}" /></div>
            <div class="field"><label class="field__label">Court / Place</label><input class="input" data-ch-k="place" data-i="${i}" value="${esc(c.place)}" /></div>
          </div>
          <div class="field"><label class="field__label">Role / Degree Title</label><input class="input" data-ch-k="role" data-i="${i}" value="${esc(c.role)}" /></div>
          <div class="field"><label class="field__label">Summary</label><textarea class="input" rows="2" data-ch-k="summary" data-i="${i}">${esc(c.summary)}</textarea></div>
        </div>`
      )
      .join("");

    list.querySelectorAll("[data-ch-up]").forEach((b) => b.addEventListener("click", () => moveItem(state.chronicle, Number(b.dataset.chUp), -1)));
    list.querySelectorAll("[data-ch-dn]").forEach((b) => b.addEventListener("click", () => moveItem(state.chronicle, Number(b.dataset.chDn), 1)));
    list.querySelectorAll("[data-ch-del]").forEach((b) => b.addEventListener("click", () => { state.chronicle.splice(Number(b.dataset.chDel), 1); setDirty(true); renderChronicle(); }));
    list.querySelectorAll("[data-ch-k]").forEach((inp) =>
      inp.addEventListener("input", () => {
        state.chronicle[Number(inp.dataset.i)][inp.dataset.chK] = inp.value;
        setDirty(true);
      })
    );
  }

  // 6. PRACTICE AREAS
  function renderPractice() {
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head">
          <h3 class="card__title">Practice Areas (${state.practiceAreas.length})</h3>
          <button id="pr-add" type="button" class="btn btn-gold">+ Add Practice Area</button>
        </div>
        <div id="pr-list"></div>
      </div>
    `;

    document.getElementById("pr-add").addEventListener("click", () => {
      const nextNum = String(state.practiceAreas.length + 1).padStart(2, "0");
      state.practiceAreas.push({
        id: `area-${Date.now()}`,
        num: nextNum,
        title: "New Practice Area",
        subtitle: "Focus subtitle",
        summary: "Short overview shown on the card.",
        details: ["Scope bullet 1", "Scope bullet 2"],
      });
      setDirty(true);
      renderPractice();
    });

    const list = document.getElementById("pr-list");
    list.innerHTML = state.practiceAreas
      .map(
        (p, i) => `
        <div class="item-box">
          <div class="item-box__head">
            <span class="item-box__label">Area ${esc(p.num)}</span>
            <button type="button" class="btn btn-danger btn--sm" data-pr-del="${i}">Delete</button>
          </div>
          <div class="grid-3">
            <div class="field"><label class="field__label">Number</label><input class="input" data-pr-k="num" data-i="${i}" value="${esc(p.num)}" /></div>
            <div class="field"><label class="field__label">Title</label><input class="input" data-pr-k="title" data-i="${i}" value="${esc(p.title)}" /></div>
            <div class="field"><label class="field__label">Subtitle</label><input class="input" data-pr-k="subtitle" data-i="${i}" value="${esc(p.subtitle)}" /></div>
          </div>
          <div class="field"><label class="field__label">Card Summary</label><textarea class="input" rows="2" data-pr-k="summary" data-i="${i}">${esc(p.summary)}</textarea></div>
          <div class="field"><label class="field__label">Modal Bullet Points (one per line)</label><textarea class="input" rows="3" data-pr-bullets="${i}">${esc((p.details || []).join("\n"))}</textarea></div>
        </div>`
      )
      .join("");

    list.querySelectorAll("[data-pr-del]").forEach((b) => b.addEventListener("click", () => { state.practiceAreas.splice(Number(b.dataset.prDel), 1); setDirty(true); renderPractice(); }));
    list.querySelectorAll("[data-pr-k]").forEach((inp) =>
      inp.addEventListener("input", () => { state.practiceAreas[Number(inp.dataset.i)][inp.dataset.prK] = inp.value; setDirty(true); })
    );
    list.querySelectorAll("[data-pr-bullets]").forEach((inp) =>
      inp.addEventListener("input", () => {
        state.practiceAreas[Number(inp.dataset.prBullets)].details = inp.value.split("\n").map((s) => s.trim()).filter(Boolean);
        setDirty(true);
      })
    );
  }

  // 8. CREDENTIALS & COP
  function renderCredentials() {
    const cs = state.certificateSection;
    const doc = cs.document;
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head"><h3 class="card__title">Bar Council Certificate of Practice (COP)</h3></div>
        <div class="media-row" style="margin-bottom:18px;">
          <img id="cop-admin-preview" src="${esc(doc.src)}" class="media-thumb media-thumb--wide" alt="COP" />
          <div class="media-actions">
            <label class="btn btn-navy" style="align-self:flex-start;">
              Upload Updated Certificate Image
              <input id="cop-admin-file" type="file" accept="image/jpeg,image/png,image/webp" hidden />
            </label>
            <input id="cop-src" class="input" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field__label">COP Number</label><input id="cop-no" class="input" /></div>
          <div class="field"><label class="field__label">Registered Name</label><input id="cop-name" class="input" /></div>
          <div class="field"><label class="field__label">SBC Enrollment No.</label><input id="cop-enr" class="input" /></div>
          <div class="field"><label class="field__label">Exam Qualified</label><input id="cop-exam" class="input" /></div>
          <div class="field"><label class="field__label">AIBE Roll No.</label><input id="cop-roll" class="input" /></div>
          <div class="field"><label class="field__label">Date of Issue</label><input id="cop-date" class="input" /></div>
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <h3 class="card__title">B.A. LL.B. Degree &amp; Advocate E-ID Card</h3>
          <label class="btn btn-gold btn--sm">
            + Add Document
            <input id="sanad-add-file" type="file" accept="image/jpeg,image/png,image/webp" hidden />
          </label>
        </div>
        <div id="sanad-admin-list"></div>
      </div>

      <div class="card">
        <div class="card__head">
          <h3 class="card__title">Academic Degree Notes</h3>
          <button id="deg-add" type="button" class="btn btn-gold btn--sm">+ Add Degree</button>
        </div>
        <div id="deg-list"></div>
      </div>
    `;

    bindValue(document.getElementById("cop-src"), () => doc.src, (v) => { doc.src = v; document.getElementById("cop-admin-preview").src = v; });
    bindValue(document.getElementById("cop-no"), () => doc.copNo, (v) => (doc.copNo = v));
    bindValue(document.getElementById("cop-name"), () => doc.registeredName, (v) => (doc.registeredName = v));
    bindValue(document.getElementById("cop-enr"), () => doc.enrollmentNo, (v) => (doc.enrollmentNo = v));
    bindValue(document.getElementById("cop-exam"), () => doc.exam, (v) => (doc.exam = v));
    bindValue(document.getElementById("cop-roll"), () => doc.rollNo, (v) => (doc.rollNo = v));
    bindValue(document.getElementById("cop-date"), () => doc.issueDate, (v) => (doc.issueDate = v));

    document.getElementById("cop-admin-file").addEventListener("change", async (e) => {
      try {
        const path = await uploadImage(e.target.files?.[0], "certificate");
        if (path) {
          doc.src = path;
          document.getElementById("cop-src").value = path;
          document.getElementById("cop-admin-preview").src = path;
          setDirty(true);
        }
      } catch (err) {
        toast(err.message, true);
      }
    });

    if (!Array.isArray(cs.sanadDocuments)) cs.sanadDocuments = [];
    document.getElementById("sanad-add-file").addEventListener("change", async (e) => {
      try {
        const path = await uploadImage(e.target.files?.[0], "sanad");
        if (path) {
          cs.sanadDocuments.push({
            src: path,
            title: "Official Document",
            sub: "Bar Council / University Certificate",
          });
          setDirty(true);
          renderCredentials();
        }
      } catch (err) {
        toast(err.message, true);
      }
    });

    const sanadList = document.getElementById("sanad-admin-list");
    sanadList.innerHTML = cs.sanadDocuments
      .map(
        (sd, i) => `
        <div class="item-box">
          <div class="item-box__head">
            <span class="item-box__label">Document ${i + 1}</span>
            <button type="button" class="btn btn-danger btn--sm" data-sd-del="${i}">Delete</button>
          </div>
          <div class="gallery-edit-grid">
            <div>
              <img src="${esc(sd.src)}" class="gallery-edit-thumb" style="object-fit:contain;background:#f5f4f0;" alt="" />
              <label class="btn btn-outline btn--sm btn--full" style="margin-top:8px;">
                Replace Image
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden data-sd-file="${i}" />
              </label>
            </div>
            <div>
              <div class="field"><label class="field__label">Title</label><input class="input" data-sd-title="${i}" value="${esc(sd.title)}" /></div>
              <div class="field"><label class="field__label">Subtitle / Details</label><input class="input" data-sd-sub="${i}" value="${esc(sd.sub)}" /></div>
            </div>
          </div>
        </div>`
      )
      .join("");

    sanadList.querySelectorAll("[data-sd-del]").forEach((b) =>
      b.addEventListener("click", () => { cs.sanadDocuments.splice(Number(b.dataset.sdDel), 1); setDirty(true); renderCredentials(); })
    );
    sanadList.querySelectorAll("[data-sd-title]").forEach((inp) =>
      inp.addEventListener("input", () => { cs.sanadDocuments[Number(inp.dataset.sdTitle)].title = inp.value; setDirty(true); })
    );
    sanadList.querySelectorAll("[data-sd-sub]").forEach((inp) =>
      inp.addEventListener("input", () => { cs.sanadDocuments[Number(inp.dataset.sdSub)].sub = inp.value; setDirty(true); })
    );
    sanadList.querySelectorAll("[data-sd-file]").forEach((inp) =>
      inp.addEventListener("change", async (e) => {
        const idx = Number(inp.dataset.sdFile);
        try {
          const path = await uploadImage(e.target.files?.[0], "sanad");
          if (path) { cs.sanadDocuments[idx].src = path; setDirty(true); renderCredentials(); }
        } catch (err) {
          toast(err.message, true);
        }
      })
    );

    document.getElementById("deg-add").addEventListener("click", () => {
      cs.pendingDegrees.push({ label: "Degree Title", note: "University & year" });
      setDirty(true);
      renderCredentials();
    });

    const degList = document.getElementById("deg-list");
    degList.innerHTML = cs.pendingDegrees
      .map(
        (d, i) => `
        <div class="grid-2" style="margin-bottom:10px;align-items:center;">
          <input class="input" data-dl="${i}" value="${esc(d.label)}" placeholder="Degree label" />
          <div style="display:flex;gap:8px;">
            <input class="input" data-dn="${i}" value="${esc(d.note)}" placeholder="Details" />
            <button type="button" class="btn btn-danger btn--sm" data-dd="${i}">&times;</button>
          </div>
        </div>`
      )
      .join("");
    degList.querySelectorAll("[data-dl]").forEach((inp) => inp.addEventListener("input", () => { cs.pendingDegrees[Number(inp.dataset.dl)].label = inp.value; setDirty(true); }));
    degList.querySelectorAll("[data-dn]").forEach((inp) => inp.addEventListener("input", () => { cs.pendingDegrees[Number(inp.dataset.dn)].note = inp.value; setDirty(true); }));
    degList.querySelectorAll("[data-dd]").forEach((btn) => btn.addEventListener("click", () => { cs.pendingDegrees.splice(Number(btn.dataset.dd), 1); setDirty(true); renderCredentials(); }));
  }

  // 9. CONTACT, SECURITY & BACKUP
  function renderContact() {
    const ct = state.contact;
    tabPanel.innerHTML = `
      <div class="card">
        <div class="card__head"><h3 class="card__title">Chambers &amp; Contact Information</h3></div>
        <div class="grid-2">
          <div class="field"><label class="field__label">Phone Display</label><input id="ct-phone" class="input" /></div>
          <div class="field"><label class="field__label">WhatsApp Digits (with 91)</label><input id="ct-wa" class="input" /></div>
          <div class="field"><label class="field__label">Email Address</label><input id="ct-email" class="input" /></div>
          <div class="field"><label class="field__label">Consultation Hours</label><input id="ct-hours" class="input" /></div>
        </div>
        <div class="field"><label class="field__label">Address</label><input id="ct-addr" class="input" /></div>
        <div class="field"><label class="field__label">Jurisdiction Note</label><input id="ct-jur" class="input" /></div>
      </div>

      <div class="card">
        <div class="card__head"><h3 class="card__title">${USE_SUPABASE ? "Change Admin Password" : "Change Admin Passcode"}</h3></div>
        <form id="pin-form" class="grid-2">
          ${USE_SUPABASE ? "" : `<div class="field"><label class="field__label">Current Passcode</label><input id="pin-cur" type="password" class="input" required /></div>`}
          <div class="field" ${USE_SUPABASE ? `style="grid-column:1 / -1;"` : ""}><label class="field__label">${USE_SUPABASE ? "New Password (min 6 chars)" : "New Passcode"}</label><input id="pin-new" type="password" class="input" minlength="${USE_SUPABASE ? 6 : 4}" required /></div>
          <div style="grid-column:1 / -1;">
            <button type="submit" class="btn btn-navy">${USE_SUPABASE ? "Update Password" : "Update Passcode"}</button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">Backup &amp; Static Export</h3>
            <p class="card__hint">Download a backup or export <code>data.js</code> anytime you want to host the site statically.</p>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:12px;">
          <button id="exp-json" type="button" class="btn btn-outline">Download content.json</button>
          <button id="exp-js" type="button" class="btn btn-gold">Download data.js</button>
        </div>
      </div>
    `;

    bindValue(document.getElementById("ct-phone"), () => ct.phone, (v) => (ct.phone = v));
    bindValue(document.getElementById("ct-wa"), () => ct.whatsappNumber, (v) => (ct.whatsappNumber = v.replace(/\D/g, "")));
    bindValue(document.getElementById("ct-email"), () => ct.email, (v) => (ct.email = v));
    bindValue(document.getElementById("ct-hours"), () => ct.hours, (v) => (ct.hours = v));
    bindValue(document.getElementById("ct-addr"), () => ct.address, (v) => (ct.address = v));
    bindValue(document.getElementById("ct-jur"), () => ct.jurisdictionNote, (v) => (ct.jurisdictionNote = v));

    document.getElementById("pin-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const nextVal = document.getElementById("pin-new").value;
        if (USE_SUPABASE) {
          const { error } = await sbClient.auth.updateUser({ password: nextVal });
          if (error) throw new Error(error.message);
          document.getElementById("pin-new").value = "";
          toast("Supabase admin password updated.");
          return;
        }
        await api("/api/change-passcode", {
          method: "POST",
          body: JSON.stringify({
            currentPasscode: document.getElementById("pin-cur").value,
            newPasscode: nextVal,
          }),
        });
        document.getElementById("pin-cur").value = "";
        document.getElementById("pin-new").value = "";
        toast("Admin passcode updated.");
      } catch (err) {
        toast(err.message, true);
      }
    });

    const download = (filename, content, type) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([content], { type }));
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    };

    document.getElementById("exp-json").addEventListener("click", () => {
      download("content.json", JSON.stringify(state, null, 2), "application/json");
    });

    document.getElementById("exp-js").addEventListener("click", () => {
      const js = `// Exported from Adv. Divya Toksiya Admin Portal\nwindow.ADVOCATE_DATA = ${JSON.stringify(state, null, 2)};\n`;
      download("data.js", js, "application/javascript");
    });
  }

  checkSession();
})();
