/** Versão vigente dos Termos de Uso, gravada no aceite de cada conta nova. */
export const TERMOS_VERSAO = "2.0";

export const MSG_ACEITE =
  "É preciso aceitar os Termos de Uso e a Política de Privacidade.";

/** Interpreta o campo de aceite enviado no cadastro (boolean, 1 ou "true"/"on"). */
export function aceiteInformado(data) {
  const v = data && (data.aceite ?? data.aceito ?? data.termos);
  return v === true || v === 1 || v === "1" || v === "true" || v === "on";
}

export function exigirAceite(data) {
  if (!aceiteInformado(data)) {
    return { error: MSG_ACEITE, status: 400 };
  }
  return { ok: true, versao: TERMOS_VERSAO, at: new Date().toISOString() };
}
