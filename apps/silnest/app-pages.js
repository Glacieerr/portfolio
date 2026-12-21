/* 声藏阁 SilNest · 应用页面脚本（1.5，2026-12）
   在 <head> 里同步加载：先定语言（避免先闪一下别的语言），页面加载完再接上按钮。 */
(() => {
  "use strict";

  const html = document.documentElement;
  const LANGS = ["zh-Hans", "zh-Hant", "en"];
  const LANG_KEY = "silnest-site-language";

  /** 把各种写法归到三种语言之一；认不出来返回 null。 */
  function normalizeLanguage(value) {
    if (!value) return null;
    const v = String(value).trim().toLowerCase().replace(/_/g, "-");
    if (v === "zh" || v === "zh-hans" || v.startsWith("zh-hans-") || v === "zh-cn" || v === "zh-sg" || v === "zh-my") return "zh-Hans";
    if (v === "zh-hant" || v.startsWith("zh-hant-") || v === "zh-tw" || v === "zh-hk" || v === "zh-mo") return "zh-Hant";
    if (v.startsWith("zh-")) return "zh-Hans";
    if (v === "en" || v.startsWith("en-")) return "en";
    return null;
  }

  function detectLanguage() {
    try {
      const fromQuery = normalizeLanguage(new URLSearchParams(location.search).get("lang"));
      if (fromQuery) return fromQuery;
    } catch (e) {}
    try {
      const stored = normalizeLanguage(localStorage.getItem(LANG_KEY));
      if (stored) return stored;
    } catch (e) {}
    const preferred = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language];
    for (const tag of preferred) {
      const lang = normalizeLanguage(tag);
      if (lang) return lang;
    }
    return "en";
  }

  function titleFor(lang) {
    const key = { "zh-Hans": "titleZhHans", "zh-Hant": "titleZhHant", en: "titleEn" }[lang];
    return html.dataset[key];
  }

  function applyLanguage(lang, remember) {
    const resolved = LANGS.includes(lang) ? lang : "zh-Hans";
    html.dataset.siteLang = resolved;
    html.lang = resolved;
    const title = titleFor(resolved);
    if (title) document.title = title;
    document.querySelectorAll("[data-language]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.language === resolved));
    });
    if (remember) {
      try { localStorage.setItem(LANG_KEY, resolved); } catch (e) {}
    }
  }

  applyLanguage(detectLanguage(), false);

  /* ---------- 页面加载后 ---------- */

  function formatBytes(bytes) {
    const value = Number(bytes || 0);
    if (!Number.isFinite(value) || value <= 0) return "";
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
    if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
    return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
  }

  /** 安卓安装包：站点根目录的 /data/public-silnest.json 写明 available 和 https 的 .apk 地址时才显示下载按钮。 */
  async function loadAndroidRelease() {
    const card = document.querySelector("#androidDownloadCard");
    if (!card) return;
    const placeholder = card.querySelector("#androidDownloadPlaceholder");
    const button = card.querySelector("#androidDownloadButton");
    const status = card.querySelector("#androidReleaseStatus");
    const meta = card.querySelector("#androidReleaseMeta");
    if (!placeholder || !button || !status) return;

    try {
      const response = await fetch("/data/public-silnest.json", { cache: "no-store", redirect: "error" });
      if (!response.ok) return;
      const data = await response.json();
      const android = (data && data.android) || {};
      if (android.available !== true || typeof android.url !== "string") return;

      const download = new URL(android.url);
      if (download.protocol !== "https:" || download.username || download.password ||
          download.search || download.hash || !/\.apk$/i.test(download.pathname)) return;

      card.querySelectorAll("[data-android-state='pending']").forEach((el) => { el.hidden = true; });
      card.querySelectorAll("[data-android-state='available']").forEach((el) => { el.hidden = false; });
      status.classList.add("ok");

      if (meta) {
        const parts = [];
        if (android.version) parts.push(`v${android.version}`);
        const size = formatBytes(android.size);
        if (size) parts.push(size);
        if (android.publishedAt) parts.push(String(android.publishedAt));
        meta.textContent = parts.join(" · ");
        meta.hidden = parts.length === 0;
      }

      placeholder.hidden = true;
      button.hidden = false;
      button.href = download.href;
    } catch (error) {
      console.warn("Unable to load Android release metadata:", error);
    }
  }

  function setUpStageTabs() {
    document.querySelectorAll("[data-stage]").forEach((wrap) => {
      const tabs = [...wrap.querySelectorAll("[role='tab']")];
      const panels = [...wrap.querySelectorAll("[data-stage-panel]")];
      const select = (index, focus) => {
        tabs.forEach((tab, i) => {
          const selected = i === index;
          tab.setAttribute("aria-selected", String(selected));
          tab.tabIndex = selected ? 0 : -1;
          if (selected && focus) tab.focus();
        });
        panels.forEach((panel, i) => {
          panel.classList.toggle("active", i === index);
          panel.setAttribute("aria-hidden", String(i !== index));
        });
      };
      tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(i, false));
        tab.addEventListener("keydown", (event) => {
          const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
          if (event.key in keys) {
            event.preventDefault();
            select((i + keys[event.key] + tabs.length) % tabs.length, true);
          } else if (event.key === "Home") {
            event.preventDefault();
            select(0, true);
          } else if (event.key === "End") {
            event.preventDefault();
            select(tabs.length - 1, true);
          }
        });
      });
      select(0, false);
    });
  }

  function init() {
    applyLanguage(html.dataset.siteLang, false);

    document.querySelectorAll("[data-language]").forEach((button) => {
      button.addEventListener("click", () => applyLanguage(button.dataset.language, true));
    });

    const navToggle = document.querySelector("[data-nav-toggle]");
    if (navToggle) {
      navToggle.addEventListener("click", () => {
        const open = document.body.classList.toggle("nav-open");
        navToggle.setAttribute("aria-expanded", String(open));
      });
      document.querySelectorAll(".main-nav a").forEach((link) => {
        link.addEventListener("click", () => {
          document.body.classList.remove("nav-open");
          navToggle.setAttribute("aria-expanded", "false");
        });
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
          document.body.classList.remove("nav-open");
          navToggle.setAttribute("aria-expanded", "false");
          navToggle.focus();
        }
      });
    }

    setUpStageTabs();
    loadAndroidRelease();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
