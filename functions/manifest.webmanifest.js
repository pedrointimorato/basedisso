import { brandOf, isIntlHost } from "./_lib/intl.js";
import { defaultDescription, ICON_192, ICON_512 } from "./_lib/social.js";

export async function onRequestGet(context) {
  const request = context.request;
  const intl = isIntlHost(request);
  const name = brandOf(request);
  const body = {
    name,
    short_name: name,
    description: defaultDescription(request),
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f1f2f2",
    theme_color: "#b92b27",
    lang: intl ? "en" : "pt-BR",
    icons: [
      { src: ICON_192, sizes: "192x192", type: "image/png" },
      { src: ICON_512, sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
