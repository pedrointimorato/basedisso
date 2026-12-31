// Language follows the hostname: basediss.com → English, basedisso.com → Portuguese.
// Does nothing visible on basedisso.com. User content is never translated.
(function () {
  "use strict";
  function host() {
    try { return (location.hostname || "").replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; }
  }
  function lang() {
    if (document.documentElement.getAttribute("data-lang") === "en" || host() === "basediss.com") return "en";
    return "pt";
  }
  function brand() { return lang() === "en" ? "basediss" : "basedisso"; }
  function applyBrand(s) {
    if (lang() !== "en" || s == null) return s;
    return String(s)
      .replace(/adm@basedisso\.com/gi, "adm@basediss.com")
      .replace(/basedisso\.com/gi, "basediss.com")
      .replace(/Basedisso/g, "Basediss")
      .replace(/basedisso/g, "basediss");
  }
  function unbrand(s) {
    return String(s)
      .replace(/basediss\.com/g, "basedisso.com")
      .replace(/adm@basediss\.com/g, "adm@basedisso.com")
      .replace(/Basediss/g, "Basedisso")
      .replace(/basediss/g, "basedisso");
  }

  function locale() { return lang() === "en" ? "en-US" : "pt-BR"; }
  function applyHtmlTemplates(root) {
    if (lang() !== "en") return;
    var nodes = (root && root.querySelectorAll) ? (root.nodeType === 1 && root.hasAttribute && root.hasAttribute("data-i18n-en") ? [root] : []) : [];
    if (root && root.querySelectorAll) {
      var list = root.querySelectorAll("[data-i18n-en]");
      for (var i = 0; i < list.length; i++) nodes.push(list[i]);
    } else {
      nodes = document.querySelectorAll("[data-i18n-en]");
    }
    for (var j = 0; j < nodes.length; j++) {
      var html = nodes[j].getAttribute("data-i18n-en");
      if (html != null && html !== "" && nodes[j].getAttribute("data-i18n-applied") !== "1") {
        nodes[j].innerHTML = html;
        nodes[j].setAttribute("data-i18n-applied", "1");
      }
    }
    var ph = (root && root.querySelectorAll) ? root.querySelectorAll("[data-i18n-en-placeholder]") : document.querySelectorAll("[data-i18n-en-placeholder]");
    if (root && root.nodeType === 1 && root.hasAttribute && root.hasAttribute("data-i18n-en-placeholder")) ph = [root].concat([].slice.call(ph));
    for (var k = 0; k < ph.length; k++) {
      var v = ph[k].getAttribute("data-i18n-en-placeholder");
      if (v != null) ph[k].setAttribute("placeholder", v);
    }
  }
  function relativeTime(iso, kind) {
    var t = Date.parse(iso);
    if (Number.isNaN(t)) return "";
    var en = lang() === "en";
    var sec = Math.max(0, Math.round((Date.now() - t) / 1000));
    var min = Math.round(sec / 60), hr = Math.round(min / 60), day = Math.round(hr / 24);
    var short = kind === "short";
    if (short) {
      if (min < 1) return en ? "just now" : "agora";
      if (min < 60) return en ? min + " min ago" : "há " + min + " min";
      if (hr < 24) return en ? hr + "h ago" : "há " + hr + " h";
      if (day < 30) return day === 1 ? (en ? "1 day ago" : "há 1 dia") : (en ? day + " days ago" : "há " + day + " dias");
      var mo = Math.round(day / 30);
      if (mo < 12) return mo === 1 ? (en ? "1 month ago" : "há 1 mês") : (en ? mo + " months ago" : "há " + mo + " meses");
      var y = Math.round(day / 365);
      return y === 1 ? (en ? "1 year ago" : "há 1 ano") : (en ? y + " years ago" : "há " + y + " anos");
    }
    if (sec < 45) return en ? "a few seconds ago" : "há poucos segundos";
    if (min < 60) return min === 1 ? (en ? "1 minute ago" : "há 1 minuto") : (en ? min + " minutes ago" : "há " + min + " minutos");
    if (hr < 24) return hr === 1 ? (en ? "1 hour ago" : "há 1 hora") : (en ? hr + " hours ago" : "há " + hr + " horas");
    if (day < 30) return day === 1 ? (en ? "1 day ago" : "há 1 dia") : (en ? day + " days ago" : "há " + day + " dias");
    try { return new Date(t).toLocaleDateString(locale()); } catch (e) { return iso; }
  }
  function strings() { return window.BD_STRINGS || { keys: { pt: {}, en: {} }, ptToEn: {} }; }
  function interpolate(s, vars) {
    if (!vars) return s;
    return String(s).replace(/\{(\w+)\}/g, function (_, k) { return vars[k] == null ? "" : String(vars[k]); });
  }
  function t(key, vars) {
    var L = lang();
    var keys = strings().keys || {};
    var s = (keys[L] && keys[L][key]) || (keys.pt && keys.pt[key]) || key;
    return interpolate(s, vars);
  }
  function trText(text) {
    if (lang() !== "en") return text;
    var map = strings().ptToEn || {};
    var raw = text;
    if (map[raw]) return map[raw];
    var trimmed = raw.replace(/\s+/g, " ").trim();
    if (map[trimmed]) {
      var lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
      return lead + map[trimmed] + trail;
    }
    return applyBrand(text);
  }
  var CHROME = "nav.navbar, aside.right-sidebar, .sidebar-footer, .or-header, .or-head-actions, .or-tabmenu, .or-titlebox, .auth-card, .auth-main, .auth-alt, #bd-ajuda-dialog, .bd-ajuda-box, .mp-panel, .mp-sec, .mp-lead, .mod-main, .mod-card, .mod-section, .mod-lead, .mod-tabs, .mod-btn, .den-tab, .den-filtros, .wiki-nav, .wiki-actions, .wiki-toolbar, .wiki-btn, .inicio-feed-nav, .inicio-sec-h, .inicio-vazio, .inicio-erro, .or-join-msg, .f-index, .ferramentas, [data-i18n], [data-i18n-attr]";
  var ATTRS = ["placeholder", "title", "aria-label", "alt"];

  function translateNode(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.getAttribute && el.getAttribute("data-i18n-done") === "1") return;
    if (el.closest && el.closest(".or-listing .or-entry, .or-post-body, .bd-comment-body, .wiki-corpo, .wiki-doc, [data-card-body], .feed-card, .profile-anon-title, pre, code, textarea, input[type=password]")) {
      // still translate placeholders on inputs
      if (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA" && el.tagName !== "BUTTON") return;
    }
    var key = el.getAttribute && el.getAttribute("data-i18n");
    if (key) {
      var cur = el.childNodes.length === 1 && el.childNodes[0].nodeType === 3 ? el.childNodes[0] : null;
      if (cur) cur.nodeValue = t(key);
      else if (!el.children.length) el.textContent = t(key);
    }
    var ai = el.getAttribute && el.getAttribute("data-i18n-attr");
    if (ai) {
      var parts = ai.split(",");
      for (var p = 0; p < parts.length; p++) {
        var pair = parts[p].split(":");
        if (pair.length === 2) el.setAttribute(pair[0], t(pair[1]));
      }
    }
    for (var a = 0; a < ATTRS.length; a++) {
      var name = ATTRS[a];
      if (!el.getAttribute) continue;
      var v = el.getAttribute(name);
      if (!v) continue;
      var nv = trText(v);
      if (nv !== v) el.setAttribute(name, nv);
    }
    if (el.getAttribute && (el.getAttribute("data-i18n") || el.getAttribute("data-i18n-attr"))) el.setAttribute("data-i18n-done", "1");
  }

  function normText(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  var SKIP_BLOCK = ".or-listing .or-entry, .or-post-body, .bd-comment-body, .wiki-corpo, .wiki-doc, .termos-doc, .satira, [data-card-body], .feed-card, pre, code, textarea, input[type=password], [data-i18n-en], [data-i18n-applied]";
  function translateBlocks(root) {
    if (lang() !== "en") return;
    var map = strings().ptToEn || {};
    var nodes = (root || document).querySelectorAll("h1,h2,h3,h4,p,li,label,legend,button,summary,option,th,td,a,span,small,title,.auth-lead,.mod-lead,.or-side-meta,.or-side-name");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.closest && el.closest(SKIP_BLOCK)) continue;
      if (el.tagName === "A" && el.classList && el.classList.contains("nav-logo")) continue;
      var flat = normText(el.innerText || el.textContent || "");
      if (!flat || flat.length < 2) continue;
      var en = map[flat] || map[unbrand(flat)];
      if (!en) {
        var branded = applyBrand(flat);
        if (map[branded]) en = map[branded];
      }
      if (!en) continue;
      if (el.getAttribute("data-i18n-done") === "1") continue;
      // If the element has no element children, or only inline phrasing, replace text content.
      el.textContent = applyBrand(en);
      el.setAttribute("data-i18n-done", "1");
    }
  }
  function walk(root) {
    if (lang() !== "en") return;
    applyHtmlTemplates(root || document);
    var scope = root || document;
    var nodes = [];
    if (scope.nodeType === 1 && scope.matches && scope.matches(CHROME)) nodes.push(scope);
    if (scope.querySelectorAll) {
      var list = scope.querySelectorAll(CHROME);
      for (var i = 0; i < list.length; i++) nodes.push(list[i]);
    }
    if (!nodes.length && scope === document) {
      // fallback: header/sidebar only
      var n1 = document.querySelector("nav.navbar"); if (n1) nodes.push(n1);
      var n2 = document.querySelector("aside.right-sidebar"); if (n2) nodes.push(n2);
    }
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      translateNode(el);
      var tw = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
      var node;
      while ((node = tw.nextNode())) {
        if (node.nodeType === 3) {
          var parent = node.parentNode;
          if (!parent || parent.tagName === "SCRIPT" || parent.tagName === "STYLE") continue;
          if (parent.closest && parent.closest(".or-post-body, .bd-comment-body, .wiki-corpo, .wiki-doc, [data-card-body], textarea, code, pre")) continue;
          if (parent.getAttribute && parent.getAttribute("data-i18n-done") === "1") continue;
          var next = trText(node.nodeValue);
          if (next !== node.nodeValue) {
            node.nodeValue = next;
            if (parent.setAttribute) parent.setAttribute("data-i18n-done", "1");
          }
        } else if (node.nodeType === 1) {
          translateNode(node);
        }
      }
    }
    translateBlocks(root || document);
    if (document.title) {
      var tt = trText(document.title);
      tt = applyBrand(tt);
      if (tt !== document.title) document.title = tt;
    }
    if (lang() === "en") {
      var logos = document.querySelectorAll("a.nav-logo, .nav-logo");
      for (var li = 0; li < logos.length; li++) {
        if (logos[li].childNodes.length === 1 && logos[li].childNodes[0].nodeType === 3) {
          logos[li].childNodes[0].nodeValue = logos[li].childNodes[0].nodeValue.replace(/Basedisso/g, "Basediss").replace(/basedisso/g, "basediss");
        } else if (!logos[li].children.length) {
          logos[li].textContent = String(logos[li].textContent || "").replace(/Basedisso/g, "Basediss").replace(/basedisso/g, "basediss");
        }
      }
      var mails = document.querySelectorAll("a[href^='mailto:adm@basedisso.com']");
      for (var mi = 0; mi < mails.length; mi++) {
        mails[mi].setAttribute("href", "mailto:adm@basediss.com");
        if (mails[mi].textContent.indexOf("adm@basedisso.com") >= 0) mails[mi].textContent = mails[mi].textContent.replace(/adm@basedisso.com/g, "adm@basediss.com");
      }
      var atoa = document.querySelectorAll(".or-card-links a[href='/b/atoa/'], .or-card-links a[href='/b/atoa']");
      for (var ai = 0; ai < atoa.length; ai++) {
        atoa[ai].setAttribute("href", "/b/random/");
        atoa[ai].textContent = "b/random";
      }
    }
  }
  function addLinks() {
    try {
      var path = location.pathname + location.search;
      var isso = "https://basedisso.com" + path;
      var iss = "https://basediss.com" + path;
      var head = document.head;
      if (!head) return;
      if (!head.querySelector("link[rel=canonical]")) {
        var c = document.createElement("link");
        c.rel = "canonical";
        c.href = (lang() === "en" ? iss : isso);
        head.appendChild(c);
      }
      if (!head.querySelector("link[hreflang]")) {
        function alt(langCode, href) {
          var l = document.createElement("link");
          l.rel = "alternate";
          l.hreflang = langCode;
          l.href = href;
          head.appendChild(l);
        }
        alt("pt-BR", isso);
        alt("en", iss);
        alt("x-default", isso);
      }
    } catch (e) {}
  }
  function ready() {
    walk(document);
    translateBlocks(document);
    addLinks();
    document.documentElement.setAttribute("data-i18n-ready", "1");
  }
  function anonName() { return lang() === "en" ? "anonymous" : "anônimo"; }
  function shownName(name, isAnon) {
    var n = name == null ? "" : String(name);
    var f = n.normalize ? n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() : n.trim().toLowerCase();
    if (isAnon || !n || f === "anonimo" || f === "anonymous") return anonName();
    return n;
  }
  window.BDI18n = { lang: lang, t: t, apply: walk, trText: trText, brand: brand, locale: locale, relativeTime: relativeTime, applyHtmlTemplates: applyHtmlTemplates, anonName: anonName, shownName: shownName };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
  if (window.MutationObserver && document.documentElement) {
    var scheduled = false;
    var applying = false;
    var stamps = [];
    var obs = new MutationObserver(function (records) {
      if (lang() !== "en" || scheduled || applying) return;
      var ours = true;
      for (var r = 0; r < records.length; r++) {
        var rec = records[r];
        if (rec.type !== "childList") continue;
        var added = rec.addedNodes || [];
        for (var a = 0; a < added.length; a++) {
          var node = added[a];
          if (node.nodeType === 1 && node.getAttribute && node.getAttribute("data-i18n-done") === "1") continue;
          if (node.nodeType === 1 && node.closest && node.closest("[data-i18n-done='1']")) continue;
          ours = false;
        }
      }
      if (ours) return;
      var now = Date.now();
      stamps = stamps.filter(function (t) { return now - t < 1000; });
      if (stamps.length >= 8) {
        obs.disconnect();
        return;
      }
      stamps.push(now);
      scheduled = true;
      setTimeout(function () {
        scheduled = false;
        applying = true;
        obs.disconnect();
        try { walk(document); } finally {
          applying = false;
          if (document.body) obs.observe(document.body, { childList: true, subtree: true });
        }
      }, 30);
    });
    function startObs() {
      if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    }
    if (document.body) startObs();
    else document.addEventListener("DOMContentLoaded", startObs);
  }
})();
