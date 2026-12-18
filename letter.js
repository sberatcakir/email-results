(() => {
  const CFG = window.SITE_CONFIG || {};
  const DATA = window.PORTFOLIO_DATA;
  if (!DATA) return;

  const brandById = Object.fromEntries(DATA.brands.map((b) => [b.id, b]));
  const emailById = Object.fromEntries(DATA.emails.map((e) => [e.id, e]));

  const BIGGEST_IDS = [
    "brand-01-top1",
    "brand-01-top2",
    "brand-01-top3",
    "brand-03-top1",
    "brand-04-top1",
    "brand-02-top1",
  ];

  const FAVORITE_IDS = [
    "brand-11-top1",
    "brand-11-top2",
    "brand-07-top1",
    "brand-02-top2",
  ];

  const state = {
    ddTab: "vault",
    vaultFilter: "all",
    vaultBrand: "all",
    vaultSort: "revenue",
    filteredEmails: DATA.emails,
    readerList: DATA.emails,
    readerIndex: 0,
    readerMode: "email",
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

  function copyEmail() {
    const addr = CFG.email || "berat@yourdomain.com";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(addr).then(() => showToast(`Copied ${addr}`));
    } else {
      showToast(`Email: ${addr}`);
    }
  }

  /* 1. Config & Optional Portrait */
  function initConfig() {
    if (CFG.name) {
      if ($("#letter-header-name")) $("#letter-header-name").textContent = CFG.name;
      $("#letter-author").textContent = CFG.name;
    }
    if (CFG.photoSrc) {
      const avatar = $(".portrait-initials");
      const img = document.createElement("img");
      img.src = CFG.photoSrc;
      img.alt = CFG.name || "Berat Çakır";
      avatar.textContent = "";
      avatar.appendChild(img);
      avatar.classList.add("has-photo");
      const note = $(".portrait-meta small");
      if (note) note.hidden = true;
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

  /* 2. Inline Proof Trio */
  function renderProofTrio() {
    $("#letter-proof-trio").innerHTML = DATA.caseStudies
      .map((cs) => {
        const b = brandById[cs.brandId];
        return `
          <article class="proof-card">
            <button type="button" class="proof-shot-btn" data-zoom-src="${esc(b.salesProofSrc)}" data-zoom-cap="${esc(b.label)} — Verified 18-Month Omnisend Sales Report">
              <img src="${esc(b.salesProofSrc)}" alt="${esc(b.label)} 18-month Omnisend Sales proof" loading="lazy" />
              <span class="zoom-chip">⤢ Zoom</span>
            </button>
            <div class="proof-card-body">
              <div class="proof-card-stat">${esc(cs.heroStat)}</div>
              <div class="proof-card-meta">${esc(b.code)} · ${esc(cs.heroSub)}</div>
              <h3 class="proof-card-title">${esc(cs.title)}</h3>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* 3. Email Card Builder & Letter Shelves */
  function emailCardHtml(em, listKey) {
    const openClean = em.openRate.split(" ")[0];
    const clickClean = em.clickRate.split(" ")[0];
    const subText = em.whyItWorked || (em.preheader && em.preheader !== "–" ? em.preheader : em.campaignName);
    return `
      <button type="button" class="email-card" data-open-email="${esc(em.id)}" data-list-key="${esc(listKey)}">
        <div class="email-thumb-wrap">
          <img src="${esc(em.thumbSrc)}" alt="${esc(em.subjectLine)} preview" loading="lazy" />
          <div class="email-card-badges">
            <span class="badge-paper">${esc(em.angle)}</span>
            <span class="badge-paper">${esc(em.brandCode)}</span>
          </div>
        </div>
        <div class="email-card-body">
          <div class="email-card-meta">
            <span>${esc(em.brandArchetype)}</span>
            <span class="mono">${esc(em.revPerMsg)}/msg</span>
          </div>
          <h3 class="email-card-subj">${esc(em.subjectLine)}</h3>
          <p class="email-card-why">${esc(subText)}</p>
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
  }

  function renderShelves() {
    const biggest = BIGGEST_IDS.map((id) => emailById[id]).filter(Boolean);
    const favs = FAVORITE_IDS.map((id) => emailById[id]).filter(Boolean);
    $("#shelf-biggest").innerHTML = biggest.map((em) => emailCardHtml(em, "biggest")).join("");
    if ($("#shelf-favorites")) $("#shelf-favorites").innerHTML = favs.map((em) => emailCardHtml(em, "favorites")).join("");
  }

  /* 4. Deep-Dive Vault + 12-Brand Explorer */
  function initDeepDiveControls() {
    const brandSelect = $("#vault-brand-select");
    DATA.brands.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = `${b.code} — ${b.archetype} (${fmtMoney(b.emailRev)})`;
      brandSelect.appendChild(opt);
    });

    $("#dd-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".dd-tab");
      if (!btn) return;
      state.ddTab = btn.dataset.dd;
      document.querySelectorAll("#dd-tabs .dd-tab").forEach((t) => t.classList.toggle("active", t === btn));
      $("#dd-panel-vault").hidden = state.ddTab !== "vault";
      $("#dd-panel-brands").hidden = state.ddTab !== "brands";
    });

    $("#vault-pills").addEventListener("click", (e) => {
      const btn = e.target.closest(".pill");
      if (!btn) return;
      state.vaultFilter = btn.dataset.filter;
      document.querySelectorAll("#vault-pills .pill").forEach((p) => p.classList.toggle("active", p === btn));
      renderDeepDiveVault();
    });

    brandSelect.addEventListener("change", (e) => {
      state.vaultBrand = e.target.value;
      renderDeepDiveVault();
    });

    $("#vault-sort-select").addEventListener("change", (e) => {
      state.vaultSort = e.target.value;
      renderDeepDiveVault();
    });
  }

  function renderDeepDiveVault() {
    const list = DATA.emails.filter((e) => {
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
    state.filteredEmails = list;

    $("#vault-count-label").textContent = `Showing ${list.length} of ${DATA.emails.length} verified campaigns`;
    const grid = $("#dd-email-grid");
    if (!list.length) {
      grid.innerHTML = `<div class="paper-card" style="grid-column:1/-1;text-align:center;">No emails match that combination — switch back to All 36 Emails.</div>`;
      return;
    }
    grid.innerHTML = list.map((em) => emailCardHtml(em, "vault")).join("");
  }

  function renderBarChart() {
    const metric = state.chartMetric;
    const metaMap = {
      emailRev: {
        title: "18-Month Email Revenue by Brand",
        sub: "Total Omnisend revenue (100% Email, $0 SMS). Click any bar for that brand's Dossier.",
        fmt: (b) => fmtMoney(b.emailRev),
        val: (b) => b.emailRev,
      },
      emailPct: {
        title: "Email Share of Total Store Revenue (%)",
        sub: "8 of 12 stores generate over 70% of total revenue from email.",
        fmt: (b) => `${b.emailPct.toFixed(1)}%`,
        val: (b) => b.emailPct,
      },
      emailDelta: {
        title: "18-Month Net Email Revenue Growth",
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
            <div class="bar-val ${neg ? "neg" : ""}">${esc(cfg.fmt(b))}</div>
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
        const deltaColor = b.emailDelta >= 0 ? "color:var(--emerald)" : "color:var(--rose)";
        return `
          <tr data-open-brand="${esc(b.id)}">
            <td class="brand-cell">
              <strong>${esc(b.code)} · ${esc(b.archetype)}</strong>
              <span>${esc(b.highlight)}</span>
            </td>
            <td class="num mono">${esc(fmtMoney(b.totalStoreRev))}</td>
            <td class="num mono" style="color:var(--emerald)"><strong>${esc(fmtMoney(b.emailRev))}</strong></td>
            <td class="num mono">${b.emailPct.toFixed(1)}%</td>
            <td class="num mono" style="${deltaColor}">${esc(fmtDelta(b.emailDelta))}</td>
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

  /* 5. Split-Screen Email Reader */
  function openEmailReader(emailId, listKey = "vault", explicitList = null) {
    let list = explicitList;
    if (!list) {
      if (listKey === "biggest") list = BIGGEST_IDS.map((id) => emailById[id]).filter(Boolean);
      else if (listKey === "favorites") list = FAVORITE_IDS.map((id) => emailById[id]).filter(Boolean);
      else list = state.filteredEmails;
    }
    if (!list || !list.some((e) => e.id === emailId)) list = DATA.emails;

    state.readerList = list;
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
    const em = state.readerList[state.readerIndex];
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
  }

  function stepReader(delta) {
    const n = state.readerList.length;
    if (!n) return;
    state.readerIndex = (state.readerIndex + delta + n) % n;
    state.readerMode = "email";
    renderReaderContent();
  }

  /* 6. Brand Dossier Drawer & Lightbox */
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

  function openLightbox(src, caption) {
    $("#lightbox-img").src = src;
    $("#lightbox-caption").textContent = caption || "Verified Omnisend Screenshot";
    setModalOpen($("#proof-lightbox"), true);
  }

  /* 7. Events */
  function bindEvents() {
    document.addEventListener("click", (e) => {
      const emailTrigger = e.target.closest("[data-open-email]");
      if (emailTrigger) {
        openEmailReader(emailTrigger.dataset.openEmail, emailTrigger.dataset.listKey || "vault");
        return;
      }

      const brandEmailTrigger = e.target.closest("[data-brand-email]");
      if (brandEmailTrigger) {
        const b = brandById[state.activeBrandId];
        const list = b ? b.topCampaignIds.map((id) => emailById[id]).filter(Boolean) : DATA.emails;
        openEmailReader(brandEmailTrigger.dataset.brandEmail, "brand", list);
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

      if (e.target.closest("[data-open-contact]")) {
        setModalOpen($("#contact-modal"), true);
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
    document.querySelectorAll("#letter-copy-email, [data-copy-email]").forEach((b) => b.addEventListener("click", copyEmail));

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
  renderProofTrio();
  renderShelves();
  initDeepDiveControls();
  renderDeepDiveVault();
  renderBarChart();
  renderBrandsTable();
  bindEvents();
})();
