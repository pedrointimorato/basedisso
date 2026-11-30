import { I18N_KEYS, PT_TO_EN } from "./i18n-strings.js";
import { isIntlHost, langFromRequest } from "./intl.js";

export { I18N_KEYS, PT_TO_EN, langFromRequest, isIntlHost };

export function t(lang, key, vars) {
  const pack = I18N_KEYS[lang] || I18N_KEYS.pt;
  let s = (pack && pack[key]) || I18N_KEYS.pt[key] || key;
  if (vars) s = String(s).replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? "" : String(vars[k])));
  return s;
}

export function tReq(request, key, vars) {
  return t(langFromRequest(request), key, vars);
}

export function translateErro(message) {
  if (message == null) return message;
  const s = String(message);
  if (PT_TO_EN[s]) return PT_TO_EN[s];
  const trimmed = s.trim();
  if (PT_TO_EN[trimmed]) return PT_TO_EN[trimmed];
  return s;
}

export function htmlLang(request) {
  return langFromRequest(request) === "en" ? "en" : "pt-BR";
}

export function alternateLinks(request) {
  try {
    const url = new URL(request.url);
    const path = url.pathname + url.search;
    const isso = "https://basedisso.com" + path;
    const iss = "https://basediss.com" + path;
    const canonical = (isIntlHost(request) ? iss : isso);
    return { canonical, isso, iss };
  } catch {
    return { canonical: "https://basedisso.com/", isso: "https://basedisso.com/", iss: "https://basediss.com/" };
  }
}
