import { I18N_KEYS, PT_TO_EN } from "./i18n-strings.js";
import { applyBrand, isIntlHost, langFromRequest } from "./intl.js";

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


export const PT_TO_EN_RE = [
  [/^A senha deve ter pelo menos (\d+) caracteres\.$/, "The password must have at least $1 characters."],
  [/^O texto pode ter até (\d+) caracteres\.$/, "The text can have up to $1 characters."],
  [/^A nota pode ter até (\d+) caracteres\.$/, "The note can have up to $1 characters."],
  [/^O título pode ter até (\d+) caracteres\.$/, "The title can have up to $1 characters."],
  [/^O nome no menu pode ter até (\d+) caracteres\.$/, "The menu name can have up to $1 characters."],
  [/^O resumo pode ter até (\d+) caracteres\.$/, "The summary can have up to $1 characters."],
  [/^O texto pode ter até (.+) caracteres\.$/, "The text can have up to $1 characters."],
  [/^O resumo da edição pode ter até (\d+) caracteres\.$/, "The edit summary can have up to $1 characters."],
  [/^O grupo pode ter até (\d+) caracteres\.$/, "The group name can have up to $1 characters."],
  [/^Comentário longo demais \(máx\. (\d+) caracteres\)\.$/, "Comment too long (max. $1 characters)."],
  [/^Texto longo demais \(máx\. (\d+) caracteres\)\.$/, "Text too long (max. $1 characters)."],
  [/^Título longo demais \(máx\. (\d+) caracteres\)\.$/, "Title too long (max. $1 characters)."],
  [/^A expressão pode ter até (\d+) caracteres\.$/, "The phrase can have up to $1 characters."],
  [/^Limite de (\d+) etiquetas neste escopo\.$/, "Limit of $1 tags in this scope."],
  [/^Limite de (\d+) expressões\.$/, "Limit of $1 phrases."],
  [/^Apenas ADMs do site ou de b\/([a-z0-9_-]+)\.$/, "Only site ADMs or ADMs of b/$1."],
  [/^Apenas ADMs do site ou de b\/([a-z0-9_-]+) podem editar este cartão\.$/, "Only site ADMs or ADMs of b/$1 can edit this card."],
  [/^Apenas ADMs do site ou de b\/([a-z0-9_-]+) podem mudar o avatar\.$/, "Only site ADMs or ADMs of b/$1 can change the avatar."],
  [/^>>(.+) já é ADM do site e pode editar sem autorização\.$/, ">>$1 is already a site ADM and can edit without authorization."],
  [/^>>(.+) já pode editar a wiki\.$/, ">>$1 can already edit the wiki."],
  [/^Valor inválido para (.+)\.$/, "Invalid value for $1."],
  [/^Subtítulo longo demais \(máx\. (\d+)\)\.$/, "Subtitle too long (max. $1)."],
];

function applyPatterns(s) {
  for (const [re, out] of PT_TO_EN_RE) {
    if (re.test(s)) return s.replace(re, out);
  }
  return s;
}

export function translateErro(message, request) {
  if (message == null) return message;
  const s = String(message);
  if (PT_TO_EN[s]) return applyBrand(PT_TO_EN[s], request);
  const trimmed = s.trim();
  if (PT_TO_EN[trimmed]) return applyBrand(PT_TO_EN[trimmed], request);
  return applyBrand(applyPatterns(trimmed), request);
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
