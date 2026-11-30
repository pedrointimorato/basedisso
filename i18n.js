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
    return text;
  }
  var CHROME = "nav.navbar, aside.right-sidebar, .sidebar-footer, .or-header, .or-head-actions, .or-tabmenu, .or-titlebox, .auth-card, .auth-main, .auth-alt, #bd-ajuda-dialog, .bd-ajuda-box, .mp-panel, .mp-sec, .wiki-nav, .wiki-actions, .wiki-toolbar, .wiki-btn, .inicio-feed-nav, .inicio-sec-h, .inicio-vazio, .inicio-erro, .or-join-msg, .f-index, .ferramentas, [data-i18n], [data-i18n-attr]";
  var ATTRS = ["placeholder", "title", "aria-label", "alt"];

  function translateNode(el) {
    if (!el || el.nodeType !== 1) return;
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
  }
  function walk(root) {
    if (lang() !== "en") return;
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
          var next = trText(node.nodeValue);
          if (next !== node.nodeValue) node.nodeValue = next;
        } else if (node.nodeType === 1) {
          translateNode(node);
        }
      }
    }
    if (document.title) {
      var tt = trText(document.title);
      if (tt !== document.title) document.title = tt;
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
    addLinks();
    document.documentElement.setAttribute("data-i18n-ready", "1");
  }
  window.BDI18n = { lang: lang, t: t, apply: walk, trText: trText, locale: function () { return lang() === "en" ? "en-US" : "pt-BR"; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
  if (window.MutationObserver && document.documentElement) {
    var scheduled = false;
    var obs = new MutationObserver(function () {
      if (lang() !== "en" || scheduled) return;
      scheduled = true;
      setTimeout(function () { scheduled = false; walk(document); }, 30);
    });
    function startObs() {
      if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    }
    if (document.body) startObs();
    else document.addEventListener("DOMContentLoaded", startObs);
  }
})();
