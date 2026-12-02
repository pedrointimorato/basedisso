// Markdown simples da wiki (MOR-46). Feito à mão para a wiki: NADA do texto vira HTML cru.
// Tudo é escapado; só as marcações abaixo geram tags, e links só aceitam http(s), caminhos do site, #âncora e mailto.
// Mídia só em https ou arquivo do site (/m/o/ e /m/t/); iframes só YouTube (youtube-nocookie) e Vimeo.
//
// Blocos:   ## título (## ### ####) · parágrafos · listas (- ou 1.) com subníveis por indentação · tabelas | a | b |
//           ``` código ``` · --- linha · ::: nota / importante / faq / demo ... ::: · [[cartoes]] (só na página inicial)
//           URL sozinha numa linha: YouTube, Vimeo, imagem (.jpg/.png/.gif/.webp/.avif) ou vídeo (.mp4/.webm)
// Em linha: **negrito** · *itálico* · ***os dois*** · `código` · [texto](endereço) · ![alt](imagem) · ![alt|300](imagem) · ![alt|300x200](imagem) · imagens seguidas viram uma fileira · !video[](vídeo /m/)
//           \* escapa o caractere
import { GREEN_RE } from "./greentext.js";

export function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Mesmo esquema do Python-Markdown (as âncoras antigas continuam valendo).
export function slugify(text) {
  let s = String(text || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/[^\w\s-]/g, "").trim().toLowerCase();
  s = s.replace(/[-\s]+/g, "-");
  return s || "secao";
}

const SAFE_URL = /^(https?:\/\/[^\s<>"'`]+|\/(?!\/)[^\s<>"'`]*|#[^\s<>"'`]*|mailto:[^\s<>"'`]+)$/i;

export function safeUrl(u) {
  const s = String(u || "").trim();
  return SAFE_URL.test(s) ? s : null;
}

const URL_MAX = 2048;
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_RE = /^\d{5,12}$/;
const VIMEO_HASH_RE = /^[A-Za-z0-9]{6,32}$/;
const SITE_MEDIA_RE = /^\/m\/(o|t)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;
const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "gif", "webp", "avif"]);
const VIDEO_EXTS = new Set(["mp4", "webm", "m4v"]);
const YT_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"]);
const VIMEO_HOSTS = new Set(["vimeo.com", "player.vimeo.com"]);

function pathExt(pathname) {
  const m = String(pathname || "").toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : "";
}

function youtubeStart(u) {
  let raw = u.searchParams.get("start") || u.searchParams.get("t") || "";
  if (!raw && u.hash) {
    const fm = u.hash.replace(/^#/, "").match(/(?:^|&)t=([^&]+)/);
    if (fm) raw = decodeURIComponent(fm[1]);
  }
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Math.min(Number(raw), 86400);
  const m = String(raw).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!m || (!m[1] && !m[2] && !m[3])) return 0;
  const sec = (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
  return Math.min(sec, 86400);
}

function youtubeId(u, host) {
  if (!YT_HOSTS.has(host)) return null;
  if (host === "youtu.be") {
    const id = u.pathname.split("/").filter(Boolean)[0] || "";
    return YT_ID_RE.test(id) ? { id, start: youtubeStart(u) } : null;
  }
  const v = u.searchParams.get("v");
  if (v && YT_ID_RE.test(v)) return { id: v, start: youtubeStart(u) };
  const parts = u.pathname.split("/").filter(Boolean);
  if (parts[0] && ["embed", "shorts", "live", "v", "e"].includes(parts[0].toLowerCase()) && YT_ID_RE.test(parts[1] || "")) {
    return { id: parts[1], start: youtubeStart(u) };
  }
  return null;
}

function vimeoInfo(u, host) {
  if (!VIMEO_HOSTS.has(host)) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  let id = null;
  let hash = u.searchParams.get("h") || "";
  if (host === "player.vimeo.com") {
    if (parts[0] === "video" && VIMEO_ID_RE.test(parts[1] || "")) id = parts[1];
  } else if (parts.length) {
    const last = parts[parts.length - 1];
    const prev = parts[parts.length - 2];
    if (VIMEO_ID_RE.test(last)) id = last;
    else if (VIMEO_ID_RE.test(prev) && VIMEO_HASH_RE.test(last)) {
      id = prev;
      hash = last;
    }
  }
  if (!id) return null;
  if (hash && !VIMEO_HASH_RE.test(hash)) hash = "";
  return { id, hash: hash || "" };
}

// raw: URL em markdown. mode: "image" (![]()), "video" (!video[]()), "bare" (URL sozinha), "auto" (marcação sozinha na linha).
export function classifyMedia(raw, mode = "auto") {
  const s = String(raw || "").trim();
  if (!s || s.length > URL_MAX || /[\s<>"'`\\]/.test(s)) return null;

  const site = s.match(SITE_MEDIA_RE);
  if (site) {
    const url = `/m/${site[1].toLowerCase()}/${site[2].toLowerCase()}`;
    return { type: mode === "video" ? "video" : "image", url };
  }

  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || !u.hostname) return null;
  if (u.port && u.port !== "443") return null;

  const host = u.hostname.replace(/^www\./i, "").toLowerCase();
  const yt = youtubeId(u, host);
  if (yt) return mode === "image" ? null : { type: "youtube", id: yt.id, start: yt.start };
  const vm = vimeoInfo(u, host);
  if (vm) return mode === "image" ? null : { type: "vimeo", id: vm.id, hash: vm.hash };

  const ext = pathExt(u.pathname);
  if (VIDEO_EXTS.has(ext)) {
    return { type: "video", url: u.href, mime: ext === "webm" ? "video/webm" : "video/mp4" };
  }
  if (IMAGE_EXTS.has(ext)) {
    return mode === "video" ? null : { type: "image", url: u.href };
  }
  if (mode === "image" || mode === "auto") return { type: "image", url: u.href };
  return null;
}

// Tamanho opcional no alt: ![descrição|300](url) ou ![descrição|300x200](url). Só dígitos; valores fora de 16–2000 são limitados.
const SIZE_MIN = 16;
const SIZE_MAX = 2000;

export function parseAltSize(raw) {
  const s = String(raw || "");
  const m = s.match(/^(.*)\|(\d{1,5})(?:x(\d{1,5}))?\s*$/i);
  if (!m) return { alt: s, width: null, height: null };
  const clamp = (n) => {
    const v = Number(n);
    if (!Number.isInteger(v) || v <= 0) return null;
    return Math.min(SIZE_MAX, Math.max(SIZE_MIN, v));
  };
  return { alt: m[1], width: clamp(m[2]), height: m[3] != null ? clamp(m[3]) : null };
}

function imageHtml(url, altRaw) {
  const { alt, width, height } = parseAltSize(altRaw);
  const dims = (width ? ` width="${width}"` : "") + (height ? ` height="${height}"` : "");
  // Só inteiros já limitados: o atributo width perde para o CSS da galeria, então o estilo inline guarda o tamanho pedido.
  const style = width ? ` style="width:${width}px"` : "";
  return `<span class="wiki-img-box"><img class="wiki-img" src="${esc(url)}" alt="${esc(alt)}"${dims}${style} loading="lazy" decoding="async" referrerpolicy="strict-origin-when-cross-origin"></span>`;
}

function embedHtml(media, alt) {
  if (!media) return "";
  if (media.type === "image") {
    return `<figure class="wiki-figure">${imageHtml(media.url, alt)}</figure>`;
  }
  if (media.type === "video") {
    const typ = media.mime ? ` type="${esc(media.mime)}"` : "";
    return `<div class="wiki-embed wiki-embed-video"><video controls preload="metadata" playsinline src="${esc(media.url)}"${typ}></video></div>`;
  }
  if (media.type === "youtube") {
    const q = media.start ? `?start=${media.start}` : "";
    const src = `https://www.youtube-nocookie.com/embed/${media.id}${q}`;
    return `<div class="wiki-embed wiki-embed-youtube"><iframe src="${esc(src)}" title="${esc(alt || "YouTube")}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  }
  if (media.type === "vimeo") {
    const q = media.hash ? `?h=${media.hash}` : "";
    const src = `https://player.vimeo.com/video/${media.id}${q}`;
    return `<div class="wiki-embed wiki-embed-vimeo"><iframe src="${esc(src)}" title="${esc(alt || "Vimeo")}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
  }
  return "";
}

const SOLO_VIDEO_RE = /^!video\[([^\]]*)\]\(\s*([^)\s]+)\s*\)$/;
const SOLO_IMG_RE = /^!\[([^\]]*)\]\(\s*([^)\s]+)\s*\)$/;
const SOLO_LINK_RE = /^\[([^\]]*)\]\(\s*([^)\s]+)\s*\)$/;
const SOLO_URL_RE = /^(https:\/\/[^\s<>"'`]+|\/m\/[ot]\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?)$/i;

function soloMediaHtml(src) {
  const t = String(src || "").trim();
  if (!t || /\n/.test(t)) return "";
  let alt = "";
  let url = "";
  let mode = "bare";
  let m;
  if ((m = t.match(SOLO_VIDEO_RE))) { alt = m[1]; url = m[2]; mode = "video"; }
  else if ((m = t.match(SOLO_IMG_RE))) { alt = m[1]; url = m[2]; mode = "auto"; }
  else if ((m = t.match(SOLO_LINK_RE))) { alt = m[1]; url = m[2]; mode = "bare"; }
  else if (SOLO_URL_RE.test(t)) { url = t; mode = "bare"; }
  else return "";
  const media = classifyMedia(url, mode);
  if (!media) return "";
  if (mode === "bare" && t.match(SOLO_LINK_RE) && media.type === "image" && !SITE_MEDIA_RE.test(String(url).trim()) && !IMAGE_EXTS.has(pathExt(safeHttpsPath(url)))) {
    return "";
  }
  return embedHtml(media, alt);
}

// Parágrafo só com 2+ imagens (markdown, /m/o, com ou sem tamanho; espaços ou quebras simples).
const GALLERY_MD_IMG = /^!\[([^\]]*)\]\(\s*([^)\s]+)\s*\)/;
const GALLERY_LINKED_IMG = /^\[(!\[[^\]]*\]\(\s*[^)\s]+\s*\))\]\(\s*([^)\s]+)\s*\)/;
const GALLERY_SITE = /^\/m\/[ot]\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?/i;
const GALLERY_HTTPS = /^https:\/\/[^\s<>"'`]+/;

export function parseGalleryItems(src) {
  let s = String(src || "").trim();
  if (!s) return null;
  const items = [];
  while (s.length) {
    s = s.replace(/^[ \t\r]+/, "");
    if (!s) break;
    if (s[0] === "\n") { s = s.slice(1); continue; }
    let m;
    if ((m = s.match(GALLERY_LINKED_IMG))) {
      const inner = m[1].match(GALLERY_MD_IMG);
      if (!inner) return null;
      const media = classifyMedia(inner[2], "image");
      if (!media || media.type !== "image") return null;
      const href = safeUrl(m[2]);
      if (!href) return null;
      items.push({ url: media.url, alt: inner[1], href });
      s = s.slice(m[0].length);
      continue;
    }
    if ((m = s.match(GALLERY_MD_IMG))) {
      const media = classifyMedia(m[2], "image");
      if (!media || media.type !== "image") return null;
      items.push({ url: media.url, alt: m[1], href: null });
      s = s.slice(m[0].length);
      continue;
    }
    if ((m = s.match(GALLERY_SITE))) {
      const media = classifyMedia(m[0], "bare");
      if (!media || media.type !== "image") return null;
      items.push({ url: media.url, alt: "", href: null });
      s = s.slice(m[0].length);
      continue;
    }
    if ((m = s.match(GALLERY_HTTPS))) {
      const media = classifyMedia(m[0], "bare");
      if (!media || media.type !== "image") return null;
      items.push({ url: media.url, alt: "", href: null });
      s = s.slice(m[0].length);
      continue;
    }
    return null;
  }
  return items.length >= 2 ? items : null;
}

function galleryHtml(src) {
  const items = parseGalleryItems(src);
  if (!items) return "";
  const inner = items.map((it) => {
    const sized = parseAltSize(it.alt).width ? " wiki-gallery-item-sized" : "";
    let body = imageHtml(it.url, it.alt);
    if (it.href) body = linkHtml(it.href, body);
    return `<figure class="wiki-gallery-item${sized}">${body}</figure>`;
  }).join("");
  return `<div class="wiki-gallery">${inner}</div>`;
}

function safeHttpsPath(raw) {
  try { return new URL(String(raw).trim()).pathname; } catch { return ""; }
}

function linkHtml(url, innerHtml) {
  const external = /^https?:/i.test(url);
  const attrs = external ? ' rel="noopener noreferrer nofollow ugc" target="_blank"' : "";
  return `<a href="${esc(url)}"${attrs}>${innerHtml}</a>`;
}

function inlineRaw(src, holds) {
  let s = String(src);
  const hold = (h) => {
    holds.push(h);
    return "\u0000" + (holds.length - 1) + "\u0000";
  };
  // Keep hold tokens already in this string (e.g. [![alt](img)](url)); drop other NULs.
  s = s.replace(/\u0001/g, "");
  const keptHolds = [];
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => {
    keptHolds.push("\u0000" + i + "\u0000");
    return "\u0001" + (keptHolds.length - 1) + "\u0001";
  });
  s = s.replace(/\u0000/g, "");
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => keptHolds[Number(i)] || "");
  s = s.replace(/\\([\\`*\[\]()#>|_\-.!<{}+~])/g, (_, c) => hold(esc(c)));
  s = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_, __, code) => hold(`<code>${esc(code.trim())}</code>`));
  s = s.replace(/!video\[([^\]]*)\]\(\s*([^)\s]+)\s*\)/g, (m, alt, url) => {
    const media = classifyMedia(url, "video");
    if (media && media.type !== "image") return hold(embedHtml(media, alt));
    const u = safeUrl(url);
    if (!u) return m;
    return hold(linkHtml(u, inlineRaw(alt || u, holds)));
  });
  s = s.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)\s*\)/g, (m, alt, url) => {
    const media = classifyMedia(url, "image");
    if (media && media.type === "image") return hold(imageHtml(media.url, alt));
    const u = safeUrl(url);
    if (!u) return m;
    return hold(linkHtml(u, inlineRaw(alt || u, holds)));
  });
  s = s.replace(/\[([^\]\n]+)\]\(\s*([^)\s]+)\s*\)/g, (m, text, url) => {
    const u = safeUrl(url);
    if (!u) return m;
    return hold(linkHtml(u, inlineRaw(text, holds)));
  });
  s = esc(s);
  s = s.replace(/\*\*\*(?=\S)([^*]*?\S)\*\*\*/g, "<strong><em>$1</em></strong>");
  s = s.replace(/\*\*(?=\S)(.+?\S)\*\*(?!\*)/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)/g, "$1<em>$2</em>");
  return s;
}

export function inline(src) {
  const holds = [];
  let out = inlineRaw(src, holds);
  for (let k = 0; k < 6 && /\u0000\d+\u0000/.test(out); k++) {
    out = out.replace(/\u0000(\d+)\u0000/g, (_, i) => holds[Number(i)] || "");
  }
  return out.replace(/\u0000/g, "");
}

function plainOfInline(src) {
  return String(src)
    .replace(/!video\[([^\]]*)\]\([^)\s]+\)/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)\s]+\)/g, (_, a) => parseAltSize(a).alt)
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1")
    .replace(/`+/g, "")
    .replace(/\\([\\`*\[\]()#>|_\-.!<{}+~])/g, "$1")
    .replace(/\*+/g, "");
}

const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HEAD_RE = /^(#{1,4})\s+(.+?)\s*#*\s*$/;
const FENCE_RE = /^\s*```/;
const CONT_OPEN_RE = /^:::\s*(nota|importante|faq|demo)\s*$/;
const CONT_CLOSE_RE = /^:::\s*$/;
const HR_RE = /^\s*(-{3,}|\*{3,})\s*$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells = [];
  let cur = "";
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && s[i + 1] === "|") { cur += "|"; i++; continue; }
    if (c === "`") inCode = !inCode;
    if (c === "|" && !inCode) { cells.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

function isBlockStart(line, next) {
  return (
    HEAD_RE.test(line) || FENCE_RE.test(line) || CONT_OPEN_RE.test(line) || HR_RE.test(line) ||
    LIST_RE.test(line) || /^\[\[cartoes\]\]\s*$/.test(line) ||
    (/^\s*\|/.test(line) && next != null && TABLE_SEP_RE.test(next))
  );
}

function renderGreen(text) {
  return String(text)
    .split("\n")
    .map((l) => (l && GREEN_RE.test(l) ? `<span class="bd-green">${esc(l)}</span>` : esc(l)))
    .join("\n");
}

// opts.cartoes: HTML dos cartões (substitui a linha [[cartoes]]).
export function renderMarkdown(src, opts = {}) {
  const text = String(src == null ? "" : src).replace(/\r\n?/g, "\n").replace(/\t/g, "    ");
  const headings = [];
  const used = new Set();
  const uniqueId = (base) => {
    let id = base;
    for (let n = 1; used.has(id); n++) id = `${base}_${n}`;
    used.add(id);
    return id;
  };

  function parseList(lines, start, indent) {
    let i = start;
    const first = lines[i].match(LIST_RE);
    const ordered = /\d/.test(first[2]);
    const items = [];
    while (i < lines.length) {
      const m = lines[i].match(LIST_RE);
      if (!m || m[1].length !== indent || /\d/.test(m[2]) !== ordered) break;
      const item = { text: m[3], nested: [] };
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (!l.trim()) {
          let j = i + 1;
          while (j < lines.length && !lines[j].trim()) j++;
          if (j < lines.length && LIST_RE.test(lines[j]) && lines[j].match(LIST_RE)[1].length >= indent) { i = j; continue; }
          break;
        }
        const lm = l.match(LIST_RE);
        const ind = l.length - l.trimStart().length;
        if (lm && ind > indent) {
          const sub = parseList(lines, i, ind);
          item.nested.push(sub.html);
          i = sub.next;
          continue;
        }
        if (lm && ind <= indent) break;
        if (ind > indent) { item.text += " " + l.trim(); i++; continue; }
        break;
      }
      items.push(item);
    }
    const tag = ordered ? "ol" : "ul";
    const html = `<${tag}>\n` + items.map((it) => `<li>${inline(it.text)}${it.nested.length ? "\n" + it.nested.join("\n") + "\n" : ""}</li>`).join("\n") + `\n</${tag}>`;
    return { html, next: i };
  }

  function parseBlocks(lines) {
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      if (FENCE_RE.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !FENCE_RE.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`);
        continue;
      }

      const co = line.match(CONT_OPEN_RE);
      if (co) {
        const kind = co[1];
        const buf = [];
        let depth = 1;
        i++;
        while (i < lines.length) {
          if (kind !== "demo" && CONT_OPEN_RE.test(lines[i])) depth++;
          else if (CONT_CLOSE_RE.test(lines[i])) { depth--; if (depth === 0) break; }
          buf.push(lines[i]);
          i++;
        }
        i++;
        if (kind === "demo") out.push(`<pre class="wiki-demo">${renderGreen(buf.join("\n").replace(/^\n+|\n+$/g, ""))}</pre>`);
        else {
          const cls = kind === "faq" ? "wiki-faq" : kind === "importante" ? "wiki-nota importante" : "wiki-nota";
          out.push(`<div class="${cls}">\n${parseBlocks(buf)}\n</div>`);
        }
        continue;
      }

      if (/^\[\[cartoes\]\]\s*$/.test(line)) { out.push(opts.cartoes || ""); i++; continue; }

      const hm = line.match(HEAD_RE);
      if (hm) {
        const level = Math.max(2, hm[1].length);
        const plain = plainOfInline(hm[2]);
        const id = uniqueId(slugify(plain));
        headings.push({ level, text: plain, id });
        out.push(`<h${level} id="${esc(id)}">${inline(hm[2])}</h${level}>`);
        i++;
        continue;
      }

      if (HR_RE.test(line)) { out.push("<hr>"); i++; continue; }

      if (/^\s*\|/.test(line) && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1])) {
        const head = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]));
        const th = head.map((c) => `<th>${inline(c)}</th>`).join("");
        const tb = rows.map((r) => "<tr>" + head.map((_, k) => `<td>${inline(r[k] || "")}</td>`).join("") + "</tr>").join("\n");
        out.push(`<div class="wiki-tabela"><table>\n<thead><tr>${th}</tr></thead>\n<tbody>\n${tb}\n</tbody>\n</table></div>`);
        continue;
      }

      const lm = line.match(LIST_RE);
      if (lm) {
        const r = parseList(lines, i, lm[1].length);
        out.push(r.html);
        i = r.next;
        continue;
      }

      const buf = [line.trim()];
      i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) buf.push(lines[i++].trim());
      const joined = buf.join("\n");
      const gallery = galleryHtml(joined);
      const media = gallery ? "" : soloMediaHtml(joined);
      out.push(gallery || media || `<p>${inline(joined)}</p>`);
    }
    return out.join("\n");
  }

  const html = parseBlocks(text.split("\n"));
  return { html, headings };
}

export function plainText(html) {
  return String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

// Seções (## ...) para a busca: [{ id, titulo, texto }]
export function sectionsOf(html) {
  const parts = String(html || "").split(/(?=<h2 id=")/);
  const out = [];
  for (const p of parts) {
    const m = p.match(/^<h2 id="([^"]+)">([\s\S]*?)<\/h2>/);
    if (!m) continue;
    out.push({ id: m[1], titulo: plainText(m[2]), texto: plainText(p) });
  }
  return out;
}

// Diff por linhas (para o histórico). Devolve [{ t: "=" | "+" | "-", s }] ou null se for grande demais.
export function lineDiff(a, b) {
  const A = String(a || "").split("\n");
  const B = String(b || "").split("\n");
  let pre = 0;
  while (pre < A.length && pre < B.length && A[pre] === B[pre]) pre++;
  let suf = 0;
  while (suf < A.length - pre && suf < B.length - pre && A[A.length - 1 - suf] === B[B.length - 1 - suf]) suf++;
  const a2 = A.slice(pre, A.length - suf);
  const b2 = B.slice(pre, B.length - suf);
  if (a2.length * b2.length > 4_000_000) return null;
  const n = a2.length, m = b2.length;
  const w = m + 1;
  const dp = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a2[i] === b2[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }
  const ops = [];
  for (let k = 0; k < pre; k++) ops.push({ t: "=", s: A[k] });
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a2[i] === b2[j]) { ops.push({ t: "=", s: a2[i] }); i++; j++; }
    else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) ops.push({ t: "-", s: a2[i++] });
    else ops.push({ t: "+", s: b2[j++] });
  }
  while (i < n) ops.push({ t: "-", s: a2[i++] });
  while (j < m) ops.push({ t: "+", s: b2[j++] });
  for (let k = A.length - suf; k < A.length; k++) ops.push({ t: "=", s: A[k] });
  return ops;
}
