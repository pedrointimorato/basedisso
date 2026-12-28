import { serveIntemore } from "./_lib/intemore.js";

export async function onRequest(context) {
  return serveIntemore(context, "html");
}
