// GET /api/benigma/entrar?voltar=<endereço da Benigma> — usado quando a página da Benigma está em
// outro site (intimorato.dev) ou aberta de um arquivo. É uma navegação de página inteira, então o
// cookie bd_sess (SameSite=Lax) é enviado. Se a pessoa estiver conectada, volta para a página com o
// passe curto depois do "#" (o fragmento não é enviado a servidor nenhum). Se não estiver, vai para
// a página de entrar do basedisso e depois volta para cá.
import { emitirPasse, sessao } from "../../_lib/benigma-conta.js";

const VOLTAR_OK = [
  /^https:\/\/(www\.)?intimorato\.dev\/projetos\/benigma\/?(\?[^#]*)?$/,
  /^https:\/\/[a-z0-9-]+\.intimorato\.pages\.dev\/projetos\/benigma\/?(\?[^#]*)?$/,
  /^https:\/\/(www\.)?basedisso\.com\/f\/benigma\/?(\?[^#]*)?$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/(projetos|f)\/benigma\/?(\?[^#]*)?$/,
];

function voltarSeguro(raw) {
  if (!raw || raw.length > 500) return null;
  return VOLTAR_OK.some((re) => re.test(raw)) ? raw : null;
}

function redirect(location) {
  return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

function pagina(titulo, texto, status) {
  const html = '<!doctype html><html lang="pt-BR" translate="no"><head><meta charset="utf-8"><meta name="google" content="notranslate"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + titulo + '</title></head><body style="font-family:sans-serif;max-width:36rem;margin:3rem auto;padding:0 1rem"><h1>' + titulo + '</h1><p>' + texto + '</p></body></html>';
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const voltar = voltarSeguro(url.searchParams.get("voltar"));
  if (!voltar) return pagina("Endereço de volta não permitido", "Abra a Benigma e use o botão de entrar com a conta do basedisso.", 400);
  const user = await sessao(request, env);
  if (!user) {
    const aqui = "/api/benigma/entrar?voltar=" + encodeURIComponent(voltar);
    return redirect("/entrar/?next=" + encodeURIComponent(aqui));
  }
  if (!env.BENIGMA_CONTA_SEGREDO) return pagina("Confirmação de conta indisponível", "O basedisso ainda não está configurado para confirmar a conta para a Benigma.", 503);
  const p = await emitirPasse(user, env.BENIGMA_CONTA_SEGREDO);
  const sep = voltar.includes("?") ? "&" : "?";
  return redirect(voltar + sep + "benigma-conta=1#benigma-passe=" + encodeURIComponent(p.passe) + "&exp=" + p.expiraEm + "&usuario=" + encodeURIComponent(p.usuario));
}
