import { enviarImagemIntemore } from "../../_lib/intemore-imagem.js";

export async function onRequest(context) {
  return enviarImagemIntemore(context);
}
