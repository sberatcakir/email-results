(() => {
  const CFG = window.SITE_CONFIG || {};
  const DATA = window.PORTFOLIO_DATA;
  if (!DATA) return;

  const brandById = Object.fromEntries(DATA.brands.map((b) => [b.id, b]));
  const emailById = Object.fromEntries(DATA.emails.map((e) => [e.id, e]));

  const state = {
    vaultFilter: "hof",
    vaultBrand: "all",
    vaultSort: "revenue",
    filteredEmails: [],
    readerIndex: 0,
    readerMode: "email", // 'email' | 'report'
    readerZoom: false,
    chartMetric: "emailRev",
    tableSort: { key: "emailRev", dir: "desc" },
    activeBrandId: null,
  };

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  const fmtMoney = (n, decimals = 0) => {
    const abs = Math.abs(n).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${n < 0 ? "-" : ""}$${abs}`;
  };

  const fmtDelta = (n) => {
    const abs = Math.abs(n).toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
    return `${n >= 0 ? "+" : "-"}$${abs}`;
  };

  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function syncBodyLock() {
    const anyOpen =
      $("#email-modal").classList.contains("open") ||
      $("#brand-drawer").classList.contains("open") ||
      $("#proof-lightbox").classList.contains("open") ||
      $("#contact-modal").classList.contains("open");
    document.body.classList.toggle("modal-open", anyOpen);
  }

  function setModalOpen(el, open) {
    el.classList.toggle("open", open);
    el.setAttribute("aria-hidden", open ? "false" : "true");
    syncBodyLock();
  }

  /* 1. Hydrate Config */
  function initConfig() {
    if (CFG.name) {
      $("#header-name").textContent = CFG.name;
      $("#footer-name").textContent = CFG.name;
    }
    $("#contact-email-display").textContent = CFG.email || "berat@yourdomain.com";
    const bookLink = $("#contact-book-link");
    if (CFG.bookingUrl && CFG.bookingUrl !== "#book-call") {
      bookLink.href = CFG.bookingUrl;
    } else {
      bookLink.addEventListener("click", (e) => {
        e.preventDefault();
        copyEmail();
        showToast("Booking link placeholder — email copied instead!");
      });
    }
  }

  function copyEmail() {
    const addr = CFG.email || "berat@yourdomain.com";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(addr).then(() => showToast(`Copied ${addr}`));
    } else {
      showToast(`Email: ${addr}`);
    }
  }

  /* 2. Case Studies */
  function renderCaseStudies() {
    const grid = $("#case-grid");
    grid.innerHTML = DATA.caseStudies
      .map((cs) => {
        const b = brandById[cs.brandId];
        return `
          <article class="case-card">
            <button type="button" class="case-shot-btn" data-zoom-src="${esc(b.salesProofSrc)}" data-zoom-cap="${esc(b.label)} — Verified 18-Month Omnisend Sales Report">
              <img src="${esc(b.salesProofSrc)}" alt="${esc(b.label)} 18-month Omnisend Sales proof" loading="lazy" />
              <span class="zoom-chip">⤢ Zoom Omnisend Proof</span>
            </button>
            <div class="case-body">
              <div class="case-tag">${esc(cs.tag)}</div>
              <div class="case-stat-row">
                <span class="case-stat">${esc(cs.heroStat)}</span>
                <span class="case-stat-sub">${esc(b.code)}</span>
              </div>
              <div class="kpi-meta" style="margin-bottom:8px;">${esc(cs.heroSub)}</div>
              <h3 class="case-title">${esc(cs.title)}</h3>
              <ul class="case-bullets">
                ${cs.bullets.map((pt) => `<li>${esc(pt)}</li>`).join("")}
              </ul>
              <div class="case-actions">
                <button type="button" class="link-btn" data-open-email="${esc(cs.featuredEmailId)}">Read Top Email →</button>
                <button type="button" class="link-btn muted" data-open-brand="${esc(b.id)}">Brand Dossier</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* 3. Email Vault */
  function initVaultControls() {
    const brandSelect = $("#vault-brand-select");
    DATA.brands.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = `${b.code} — ${b.archetype} (${fmtMoney(b.emailRev)})`;
      brandSelect.appendChild(opt);
    });

    $("#vault-pills").addEventListener("click", (e) => {
      const btn = e.target.closest(".pill");
      if (!btn) return;
      state.vaultFilter = btn.dataset.filter;
      document.querySelectorAll("#vault-pills .pill").forEach((p) => p.classList.toggle("active", p === btn));
      renderVault();
    });

    brandSelect.addEventListener("change", (e) => {
      state.vaultBrand = e.target.value;
      renderVault();
    });

    $("#vault-sort-select").addEventListener("change", (e) => {
      state.vaultSort = e.target.value;
      renderVault();
    });
  }

  function getFilteredEmails() {
    let list = DATA.emails.filter((e) => {
      if (state.vaultBrand !== "all" && e.brandId !== state.vaultBrand) return false;
      if (state.vaultFilter === "hof") return e.isHallOfFame;
      if (state.vaultFilter === "5k") return e.revenueNum >= 5000;
      if (state.vaultFilter === "plaintext") return e.isPlainText;
      if (state.vaultFilter === "rpm") return e.rpmNum >= 2.0;
      if (state.vaultFilter === "zerospam") return e.isZeroSpam;
      return true;
    });

    const sorters = {
      revenue: (a, b) => b.revenueNum - a.revenueNum,
      rpm: (a, b) => b.rpmNum - a.rpmNum,
      open: (a, b) => b.openPct - a.openPct,
      click: (a, b) => b.clickPct - a.clickPct,
      aov: (a, b) => b.aovNum - a.aovNum,
    };
    list.sort(sorters[state.vaultSort] || sorters.revenue);
    return list;
  }

  function renderVault() {
    const list = getFilteredEmails();
    state.filteredEmails = list;
    $("#vault-count-label").textContent = `Showing ${list.length} of ${DATA.emails.length} verified campaigns`;

    const grid = $("#email-grid");
    if (!list.length) {
      grid.innerHTML = `<div class="chart-card" style="grid-column:1/-1;text-align:center;padding:42px;">No campaigns match that filter combination — try switching back to <strong>All 36 Emails</strong>.</div>`;
      return;
    }

    grid.innerHTML = list
      .map((em) => {
        const openClean = em.openRate.split(" ")[0];
        const clickClean = em.clickRate.split(" ")[0];
        return `
          <button type="button" class="email-card" data-open-email="${esc(em.id)}">
            <div class="email-thumb-wrap">
              <img src="${esc(em.thumbSrc)}" alt="${esc(em.subjectLine)} preview" loading="lazy" />
              <div class="email-thumb-fade"></div>
              <div class="email-card-badges">
                <span class="badge-dark ${em.isHallOfFame ? "hof" : ""}">${em.isHallOfFame ? "★ " : ""}${esc(em.angle)}</span>
                <span class="badge-dark">${esc(em.brandCode)}</span>
              </div>
            </div>
            <div class="email-card-body">
              <div class="email-card-meta">
                <span>${esc(em.brandArchetype)}</span>
                <span class="mono">${esc(em.revPerMsg)}/msg</span>
              </div>
              <h3 class="email-card-subj">${esc(em.subjectLine)}</h3>
              <p class="email-card-pre">${esc(em.preheader && em.preheader !== "–" ? em.preheader : em.campaignName)}</p>
              <div class="email-card-stats">
                <div class="stat-mini">
                  <span>Revenue</span>
                  <strong class="emerald">${esc(em.revenue)}</strong>
                </div>
                <div class="stat-mini">
                  <span>Open</span>
                  <strong>${esc(openClean)}</strong>
                </div>
                <div class="stat-mini">
                  <span>Click</span>
                  <strong>${esc(clickClean)}</strong>
                </div>
              </div>
              <div class="email-card-cta">Read Full Email &amp; Proof →</div>
            </div>
          </button>
        `;
      })
      .join("");
  }

  /* 4. Split-Screen Email Reader */
  function openEmailReader(emailId, listOverride = null) {
    const list = listOverride || (state.filteredEmails.some((e) => e.id === emailId) ? state.filteredEmails : DATA.emails);
    state.filteredEmails = list;
    state.readerIndex = Math.max(0, list.findIndex((e) => e.id === emailId));
    state.readerMode = "email";
    state.readerZoom = false;
    if ($("#brand-drawer").classList.contains("open")) {
      setModalOpen($("#brand-drawer"), false);
    }
    renderReaderContent();
    setModalOpen($("#email-modal"), true);
  }

  function renderReaderContent() {
    const em = state.filteredEmails[state.readerIndex];
    if (!em) return;

    $("#reader-brand-badge").textContent = `${em.brandCode} · ${em.brandArchetype}`;
    $("#reader-angle-badge").textContent = em.angle;
    $("#reader-date").textContent = em.sendDate;
    $("#reader-subject").textContent = em.subjectLine;
    $("#reader-preheader").textContent = em.preheader && em.preheader !== "–" ? `Preheader: ${em.preheader}` : "No preheader set";
    $("#reader-campaign-name").textContent = `Campaign: ${em.campaignName}`;

    const whyCard = $("#reader-why-card");
    if (em.whyItWorked) {
      whyCard.hidden = false;
      $("#reader-why-text").textContent = em.whyItWorked;
    } else {
      whyCard.hidden = true;
    }

    const metrics = [
      ["Revenue", em.revenue, "accent-emerald"],
      ["Placed Orders", em.placedOrders, ""],
      ["Email AOV", em.aov, ""],
      ["Rev / Email Sent", em.revPerMsg, "accent-emerald"],
      ["Recipients", em.messagesSent.toLocaleString("en-US"), ""],
      ["Open Rate", em.openRate, ""],
      ["Click Rate", em.clickRate, ""],
      ["Order Rate", em.orderRate, ""],
      ["Spam Rate", em.spamRate, em.isZeroSpam ? "accent-emerald" : ""],
      ["Unsubscribe", em.unsubRate, ""],
    ];
    $("#reader-metrics").innerHTML = metrics
      .map(([k, v, cls]) => `<div class="rm-item"><span>${esc(k)}</span><strong class="${cls}">${esc(v)}</strong></div>`)
      .join("");

    $("#reader-open-brand").dataset.brandId = em.brandId;

    const isReport = state.readerMode === "report";
    $("#view-email-btn").classList.toggle("active", !isReport);
    $("#view-report-btn").classList.toggle("active", isReport);
    $("#reader-zoom-btn").style.display = isReport ? "none" : "inline-flex";
    $("#reader-zoom-btn").classList.toggle("active", state.readerZoom);
    $("#reader-zoom-btn").textContent = state.readerZoom ? "Fit Width" : "100% Width";

    const img = $("#reader-img");
    img.src = isReport ? em.reportSrc : em.emailSrc;
    img.alt = isReport ? `${em.brandCode} Omnisend report proof` : `${em.subjectLine} full email render`;
    img.className = "reader-img " + (isReport ? "report-mode" : state.readerZoom ? "actual" : "fit");

    $("#reader-canvas").scrollTop = 0;
    $("#reader-prev").disabled = state.filteredEmails.length <= 1;
    $("#reader-next").disabled = state.filteredEmails.length <= 1;
  }

  function stepReader(delta) {
    if (!state.filteredEmails.length) return;
    const n = state.filteredEmails.length;
    state.readerIndex = (state.readerIndex + delta + n) % n;
    state.readerMode = "email";
    renderReaderContent();
  }

  /* 5. 12-Brand Chart & Sortable Table */
  function renderBarChart() {
    const metric = state.chartMetric;
    const metaMap = {
      emailRev: {
        title: "18-Month Email Revenue by Brand",
        sub: "Total Omnisend-attributed revenue (100% Email, $0 SMS). Click any bar for that brand's Dossier.",
        fmt: (b) => fmtMoney(b.emailRev),
        val: (b) => b.emailRev,
      },
      emailPct: {
        title: "Email Share of Total Store Revenue (%)",
        sub: "8 of 12 stores generate over 70% of total revenue directly from email.",
        fmt: (b) => `${b.emailPct.toFixed(1)}%`,
        val: (b) => b.emailPct,
      },
      emailDelta: {
        title: "18-Month Net Email Revenue Growth (Period-Over-Period)",
        sub: "9 of 12 brands grew email revenue — up to +$667,952 (+1,499%) on Brand 02.",
        fmt: (b) => fmtDelta(b.emailDelta),
        val: (b) => b.emailDelta,
      },
    };
    const cfg = metaMap[metric];
    $("#chart-title").textContent = cfg.title;
    $("#chart-sub").textContent = cfg.sub;

    const sorted = [...DATA.brands].sort((a, b) => cfg.val(b) - cfg.val(a));
    const maxAbs = Math.max(...sorted.map((b) => Math.abs(cfg.val(b))), 1);

    $("#brand-bar-chart").innerHTML = sorted
      .map((b) => {
        const v = cfg.val(b);
        const pct = Math.max(3, Math.round((Math.abs(v) / maxAbs) * 100));
        const neg = v < 0;
        return `
          <button type="button" class="bar-row" data-open-brand="${esc(b.id)}">
            <div class="bar-label">${esc(b.code)} <small>${esc(b.archetype)}</small></div>
            <div class="bar-track">
              <div class="bar-fill ${neg ? "negative" : ""}" style="width:${pct}%"></div>
            </div>
            <div class="bar-val ${neg ? "accent-rose" : "accent-emerald"}">${esc(cfg.fmt(b))}</div>
          </button>
        `;
      })
      .join("");
  }

  function renderBrandsTable() {
    const { key, dir } = state.tableSort;
    const rows = [...DATA.brands].sort((a, b) => (dir === "desc" ? b[key] - a[key] : a[key] - b[key]));

    document.querySelectorAll("#brands-table th.sortable").forEach((th) => {
      const k = th.dataset.sort;
      const base = th.textContent.replace(/ [↑↓]$/, "");
      th.classList.toggle("active-sort", k === key);
      th.textContent = k === key ? `${base} ${dir === "desc" ? "↓" : "↑"}` : base;
    });

    $("#brands-tbody").innerHTML = rows
      .map((b) => {
        const deltaCls = b.emailDelta >= 0 ? "accent-emerald" : "accent-rose";
        return `
          <tr data-open-brand="${esc(b.id)}">
            <td class="brand-cell">
              <strong>${esc(b.code)} · ${esc(b.archetype)}</strong>
              <span>${esc(b.highlight)}</span>
            </td>
            <td class="num mono">${esc(fmtMoney(b.totalStoreRev))}</td>
            <td class="num mono accent-emerald"><strong>${esc(fmtMoney(b.emailRev))}</strong></td>
            <td class="num mono">${b.emailPct.toFixed(1)}%</td>
            <td class="num mono ${deltaCls}">${esc(fmtDelta(b.emailDelta))}</td>
            <td>
              <div class="split-bar">
                <div class="split-track">
                  <div class="split-camp" style="width:${b.campaignsPct}%"></div>
                  <div class="split-auto" style="width:${b.automationPct}%"></div>
                </div>
                <div class="split-legend">${Math.round(b.campaignsPct)}% camp · ${Math.round(b.automationPct)}% flow</div>
              </div>
            </td>
            <td class="num mono">${esc(fmtMoney(b.aovEmail, 2))}</td>
            <td><button type="button" class="link-btn" data-open-brand="${esc(b.id)}">Inspect →</button></td>
          </tr>
        `;
      })
      .join("");
  }

  /* 6. Brand Dossier Drawer */
  function openBrandDrawer(brandId) {
    const b = brandById[brandId];
    if (!b) return;
    state.activeBrandId = brandId;

    $("#drawer-rank-eyebrow").textContent = `BRAND DOSSIER · RANK #${b.rank} BY EMAIL REVENUE`;
    $("#drawer-title").textContent = `${b.code} — ${b.archetype}`;
    $("#drawer-story").textContent = b.story;

    const deltaCls = b.emailDelta >= 0 ? "accent-emerald" : "accent-rose";
    $("#drawer-kpis").innerHTML = [
      ["Total Store Rev", fmtMoney(b.totalStoreRev), ""],
      ["Pure Email Rev", fmtMoney(b.emailRev), "accent-emerald"],
      ["Email Share", `${b.emailPct.toFixed(1)}%`, ""],
      ["18-Mo Growth", fmtDelta(b.emailDelta), deltaCls],
      ["Campaigns / Flows", `${Math.round(b.campaignsPct)}% / ${Math.round(b.automationPct)}%`, ""],
      ["Email AOV", fmtMoney(b.aovEmail, 2), ""],
    ]
      .map(([k, v, cls]) => `<div class="drawer-kpi"><span>${esc(k)}</span><strong class="${cls}">${esc(v)}</strong></div>`)
      .join("");

    $("#drawer-sales-img").src = b.salesProofSrc;
    $("#drawer-sales-btn").dataset.zoomSrc = b.salesProofSrc;
    $("#drawer-sales-btn").dataset.zoomCap = `${b.label} — 18-Month Omnisend Sales Report`;

    $("#drawer-table-img").src = b.tableProofSrc;
    $("#drawer-table-btn").dataset.zoomSrc = b.tableProofSrc;
    $("#drawer-table-btn").dataset.zoomCap = `${b.label} — Top Campaigns by Revenue`;

    const camps = b.topCampaignIds.map((id) => emailById[id]).filter(Boolean);
    $("#drawer-emails-list").innerHTML = camps
      .map(
        (em) => `
        <button type="button" class="drawer-email-row" data-brand-email="${esc(em.id)}">
          <div>
            <strong>#${em.campaignRank} · ${esc(em.subjectLine)}</strong>
            <span>${esc(em.sendDate)} · Open ${esc(em.openRate.split(" ")[0])} · Click ${esc(em.clickRate.split(" ")[0])} · ${esc(em.revPerMsg)}/msg</span>
          </div>
          <div class="drawer-email-rev">${esc(em.revenue)} →</div>
        </button>
      `
      )
      .join("");

    setModalOpen($("#brand-drawer"), true);
  }

  /* 7. Lightbox & Contact */
  function openLightbox(src, caption) {
    $("#lightbox-img").src = src;
    $("#lightbox-caption").textContent = caption || "Verified Omnisend Screenshot";
    setModalOpen($("#proof-lightbox"), true);
  }

  function openContact(mode = "") {
    if (mode === "agency") {
      $("#contact-badge").textContent = "FOR AGENCIES & EMAIL TEAMS";
      $("#contact-title").textContent = "Plug in a Senior Copy Strategist";
      $("#contact-desc").textContent =
        "Looking for copy & campaign strategy across multiple DTC accounts? Send a quick note with your stack and account volume.";
    } else {
      $("#contact-badge").textContent = "FOR DTC BRAND FOUNDERS";
      $("#contact-title").textContent = "Book a 15-Min List & Copy Audit";
      $("#contact-desc").textContent =
        "Send your store URL or email note. I'll reply within 24 hours with 3 concrete email angles tailored to your buyers.";
    }
    setModalOpen($("#contact-modal"), true);
  }

  /* 8. Global Event Wiring */
  function bindEvents() {
    document.addEventListener("click", (e) => {
      const emailTrigger = e.target.closest("[data-open-email]");
      if (emailTrigger) {
        openEmailReader(emailTrigger.dataset.openEmail);
        return;
      }

      const brandEmailTrigger = e.target.closest("[data-brand-email]");
      if (brandEmailTrigger) {
        const b = brandById[state.activeBrandId];
        const list = b ? b.topCampaignIds.map((id) => emailById[id]).filter(Boolean) : DATA.emails;
        openEmailReader(brandEmailTrigger.dataset.brandEmail, list);
        return;
      }

      const brandTrigger = e.target.closest("[data-open-brand]");
      if (brandTrigger) {
        openBrandDrawer(brandTrigger.dataset.openBrand);
        return;
      }

      const zoomTrigger = e.target.closest("[data-zoom-src]");
      if (zoomTrigger) {
        openLightbox(zoomTrigger.dataset.zoomSrc, zoomTrigger.dataset.zoomCap);
        return;
      }

      const contactTrigger = e.target.closest("[data-open-contact]");
      if (contactTrigger) {
        openContact(contactTrigger.dataset.openContact);
        return;
      }
    });

    $("#chart-tabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".chart-tab");
      if (!tab) return;
      state.chartMetric = tab.dataset.metric;
      document.querySelectorAll("#chart-tabs .chart-tab").forEach((t) => t.classList.toggle("active", t === tab));
      renderBarChart();
    });

    $("#brands-table thead").addEventListener("click", (e) => {
      const th = e.target.closest("th.sortable");
      if (!th) return;
      const key = th.dataset.sort;
      if (state.tableSort.key === key) {
        state.tableSort.dir = state.tableSort.dir === "desc" ? "asc" : "desc";
      } else {
        state.tableSort = { key, dir: "desc" };
      }
      renderBrandsTable();
    });

    // Reader controls
    $("#view-email-btn").addEventListener("click", () => {
      state.readerMode = "email";
      renderReaderContent();
    });
    $("#view-report-btn").addEventListener("click", () => {
      state.readerMode = "report";
      renderReaderContent();
    });
    $("#reader-zoom-btn").addEventListener("click", () => {
      state.readerZoom = !state.readerZoom;
      renderReaderContent();
    });
    $("#reader-prev").addEventListener("click", () => stepReader(-1));
    $("#reader-next").addEventListener("click", () => stepReader(1));
    $("#reader-open-brand").addEventListener("click", (e) => {
      const bid = e.currentTarget.dataset.brandId;
      setModalOpen($("#email-modal"), false);
      openBrandDrawer(bid);
    });

    // Close handlers
    $("#reader-close").addEventListener("click", () => setModalOpen($("#email-modal"), false));
    $("#drawer-close").addEventListener("click", () => setModalOpen($("#brand-drawer"), false));
    $("#lightbox-close").addEventListener("click", () => setModalOpen($("#proof-lightbox"), false));
    $("#contact-close").addEventListener("click", () => setModalOpen($("#contact-modal"), false));

    $("#email-modal").addEventListener("click", (e) => {
      if (e.target === $("#email-modal")) setModalOpen($("#email-modal"), false);
    });
    $("#brand-drawer").addEventListener("click", (e) => {
      if (e.target === $("#brand-drawer")) setModalOpen($("#brand-drawer"), false);
    });
    $("#proof-lightbox").addEventListener("click", (e) => {
      if (e.target === $("#proof-lightbox")) setModalOpen($("#proof-lightbox"), false);
    });
    $("#contact-modal").addEventListener("click", (e) => {
      if (e.target === $("#contact-modal")) setModalOpen($("#contact-modal"), false);
    });

    $("#contact-copy-btn").addEventListener("click", copyEmail);
    $("#quick-copy-email").addEventListener("click", copyEmail);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if ($("#proof-lightbox").classList.contains("open")) {
          setModalOpen($("#proof-lightbox"), false);
        } else if ($("#contact-modal").classList.contains("open")) {
          setModalOpen($("#contact-modal"), false);
        } else if ($("#email-modal").classList.contains("open")) {
          setModalOpen($("#email-modal"), false);
        } else if ($("#brand-drawer").classList.contains("open")) {
          setModalOpen($("#brand-drawer"), false);
        }
      } else if ($("#email-modal").classList.contains("open")) {
        if (e.key === "ArrowLeft") stepReader(-1);
        if (e.key === "ArrowRight") stepReader(1);
      }
    });
  }

  initConfig();
  renderCaseStudies();
  initVaultControls();
  renderVault();
  renderBarChart();
  renderBrandsTable();
  bindEvents();
})();
