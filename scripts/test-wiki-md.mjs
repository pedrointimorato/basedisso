import { renderMarkdown, classifyMedia, inline, parseAltSize, parseGalleryItems } from "../functions/_lib/wiki-md.js";

let failed = 0;
function check(name, cond, extra) {
  if (cond) console.log("ok", name);
  else { failed++; console.error("FAIL", name, extra || ""); }
}

function html(src) { return renderMarkdown(src).html; }
function hasEventAttr(s) {
  return /<(?:img|span|figure|a|p|video|iframe|div)\b[^>]*>/gi.test(s) &&
    [...(s.matchAll(/<[^>]+>/g))].some((m) => /\s(?:on\w+)=/i.test(m[0].replace(/="[^"]*"/g, '=""')));
}

check("bold still works", html("**oi**") === "<p><strong>oi</strong></p>");
check("link still works", html("[x](https://exemplo.com)").includes('href="https://exemplo.com"') && html("[x](https://exemplo.com)").includes("noopener"));

const img = html("![gato](https://exemplo.com/foto.jpg)");
check("md image", img.includes('<img class="wiki-img" src="https://exemplo.com/foto.jpg" alt="gato" loading="lazy"') && img.includes("wiki-figure") && !img.includes("<p>"));

const bareImg = html("https://exemplo.com/a.png");
check("bare image url", bareImg.includes('src="https://exemplo.com/a.png"') && bareImg.includes("wiki-figure"));

const cdn = html("![x](https://images.exemplo.com/abc)");
check("https image without extension via ![]", cdn.includes('src="https://images.exemplo.com/abc"'));

const bareCdn = html("https://images.exemplo.com/abc");
check("bare https without ext stays text", bareCdn === "<p>https://images.exemplo.com/abc</p>");

const mid = html("veja ![x](https://exemplo.com/a.jpg) aqui");
check("inline image stays in paragraph", mid.includes("<p>") && mid.includes('src="https://exemplo.com/a.jpg"') && !mid.includes("wiki-figure"));

const yt1 = html("https://www.youtube.com/watch?v=dQw4w9wgGcQ");
check("youtube watch", yt1.includes('src="https://www.youtube-nocookie.com/embed/dQw4w9wgGcQ"') && yt1.includes('loading="lazy"') && yt1.includes("wiki-embed-youtube") && yt1.includes("allowfullscreen"));

const yt2 = html("https://youtu.be/dQw4w9wgGcQ");
check("youtu.be", yt2.includes("youtube-nocookie.com/embed/dQw4w9wgGcQ"));

const yt3 = html("https://www.youtube.com/shorts/dQw4w9wgGcQ");
check("youtube shorts", yt3.includes("youtube-nocookie.com/embed/dQw4w9wgGcQ"));

const yt4 = html("https://www.youtube.com/watch?v=dQw4w9wgGcQ&t=1m30s");
check("youtube start time", yt4.includes("embed/dQw4w9wgGcQ?start=90"));

const ytLink = html("[veja](https://youtube.com/watch?v=dQw4w9wgGcQ)");
check("youtube markdown link on its own line", ytLink.includes("youtube-nocookie.com/embed/dQw4w9wgGcQ") && !ytLink.includes("<p>"));

const ytMid = html("veja https://www.youtube.com/watch?v=dQw4w9wgGcQ agora");
check("youtube mid-sentence is not an iframe", !ytMid.includes("iframe") && ytMid.includes("youtube.com/watch"));

const vim = html("https://vimeo.com/123456789");
check("vimeo", vim.includes('src="https://player.vimeo.com/video/123456789"') && vim.includes("wiki-embed-vimeo"));

const vimh = html("https://vimeo.com/123456789/abcdef1");
check("vimeo unlisted hash", vimh.includes("player.vimeo.com/video/123456789?h=abcdef1"));

const mp4 = html("https://cdn.exemplo.com/clip.mp4?token=1");
check("direct mp4", mp4.includes("<video controls") && mp4.includes('src="https://cdn.exemplo.com/clip.mp4?token=1"') && mp4.includes('type="video/mp4"'));

const webm = html("https://cdn.exemplo.com/clip.webm");
check("direct webm", webm.includes('type="video/webm"'));

const siteId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const siteImg = html(`![alt](/m/o/${siteId})`);
check("site upload image", siteImg.includes(`src="/m/o/${siteId}"`) && siteImg.includes("wiki-img"));

const siteVid = html(`!video[](/m/o/${siteId})`);
check("site upload video", siteVid.includes("<video controls") && siteVid.includes(`src="/m/o/${siteId}"`) && !siteVid.includes("type="));

const httpImg = html("![x](http://exemplo.com/a.jpg)");
check("http image is a link not an img", httpImg.includes('href="http://exemplo.com/a.jpg"') && !httpImg.includes("<img"));
check("http bare image stays text", html("http://exemplo.com/a.jpg") === "<p>http://exemplo.com/a.jpg</p>");
const js = html("![x](javascript:alert(1))");
check("javascript rejected", !js.includes("<img") && !js.includes('href="javascript:') && !js.includes('src="javascript:'));

const xssAlt = html('![<script>alert(1)</script>](https://exemplo.com/a.jpg)');
check("alt escaped", xssAlt.includes("alt=\"&lt;script&gt;alert(1)&lt;/script&gt;\"") && !xssAlt.includes("<script>"));

const rawIframe = html('<iframe src="https://evil.example/x"></iframe>');
check("raw iframe is text", rawIframe.includes("&lt;iframe") && !rawIframe.includes("<iframe"));

const fence = html("```\nhttps://www.youtube.com/watch?v=dQw4w9wgGcQ\n```");
check("fenced url is not embedded", fence.includes("<pre><code>") && !fence.includes("<iframe"));

check("credentials rejected", classifyMedia("https://user:pass@exemplo.com/a.jpg", "image") === null);
check("evil youtube host rejected", classifyMedia("https://youtube.com.evil.com/watch?v=dQw4w9wgGcQ", "bare") === null);
check("http classify null", classifyMedia("http://exemplo.com/a.jpg", "image") === null);
check("port rejected", classifyMedia("https://exemplo.com:8080/a.jpg", "image") === null);

const q = html('![x](https://exemplo.com/a.jpg?"onclick")');
check("odd query escaped in attr", q.includes("src=\"https://exemplo.com/a.jpg?&quot;onclick&quot;\"") || !q.includes("<img") );

check("existing heading", html("## Olá").includes('<h2 id="ola">Olá</h2>'));


const sized = html("![gato|300](https://exemplo.com/foto.jpg)");
check("sized width", sized.includes('alt="gato"') && sized.includes('width="300"') && !sized.includes('height=') && sized.includes("wiki-img-box") && !sized.includes('alt="gato|300"'));

const sized2 = html("![gato|300x200](https://exemplo.com/foto.jpg)");
check("sized width x height", sized2.includes('alt="gato"') && sized2.includes('width="300"') && sized2.includes('height="200"'));

const siteSized = html(`![legenda|400](/m/o/${siteId})`);
check("site upload with size", siteSized.includes(`src="/m/o/${siteId}"`) && siteSized.includes('width="400"') && siteSized.includes('alt="legenda"'));

check("clamp low", html("![x|5](https://exemplo.com/a.jpg)").includes('width="16"'));
check("clamp high", html("![x|99999](https://exemplo.com/a.jpg)").includes('width="2000"') && !html("![x|99999](https://exemplo.com/a.jpg)").includes("99999"));
check("clamp height", html("![x|300x5](https://exemplo.com/a.jpg)").includes('height="16"') && html("![x|300x5](https://exemplo.com/a.jpg)").includes('width="300"'));

check("non-numeric pipe stays in alt", html("![gato|preto](https://exemplo.com/a.jpg)").includes('alt="gato|preto"') && !html("![gato|preto](https://exemplo.com/a.jpg)").includes("width="));

const emptySized = html("![|240](https://exemplo.com/a.jpg)");
check("empty alt with size", emptySized.includes('alt=""') && emptySized.includes('width="240"'));

check("parseAltSize width only", parseAltSize("gato|300").alt === "gato" && parseAltSize("gato|300").width === 300 && parseAltSize("gato|300").height === null);
check("parseAltSize both", parseAltSize("a|120x80").width === 120 && parseAltSize("a|120x80").height === 80);

const xssSize = html('![x" onerror=alert(1)|300](https://exemplo.com/a.jpg)');
check("size alt quotes escaped", xssSize.includes('alt="x&quot; onerror=alert(1)"') && xssSize.includes('width="300"') && !hasEventAttr(xssSize));

const xssFake = html('![x|300" onclick=alert(1)](https://exemplo.com/a.jpg)');
check("fake size does not inject attrs", !hasEventAttr(xssFake) && !xssFake.includes('width="300"') && xssFake.includes("wiki-img") && xssFake.includes('alt="x|300&quot; onclick=alert(1)"'));

const xssTag = html('![<script>alert(1)</script>|300](https://exemplo.com/a.jpg)');
check("sized alt still escaped", xssTag.includes("alt=\"&lt;script&gt;alert(1)&lt;/script&gt;\"") && xssTag.includes('width="300"') && !xssTag.includes("<script>"));

const linked = html("[![gato](https://exemplo.com/foto.jpg)](https://exemplo.com/pagina)");
check("image inside markdown link stays a link", linked.includes("<a ") && linked.includes("wiki-img") && linked.includes('href="https://exemplo.com/pagina"'));


const a = "https://exemplo.com/a.jpg";
const b = "https://exemplo.com/b.jpg";
const galSame = html(`![um](${a}) ![dois](${b})`);
check("same-line images become a gallery", galSame.includes('class="wiki-gallery"') && (galSame.match(/wiki-gallery-item/g) || []).length === 2 && galSame.includes(`src="${a}"`) && galSame.includes(`src="${b}"`) && !galSame.includes("<p>") && !galSame.includes("wiki-figure"));

const galLines = html(`![um](${a})\n![dois](${b})`);
check("consecutive-line images become a gallery", galLines.includes("wiki-gallery") && (galLines.match(/<img /g) || []).length === 2 && !galLines.includes("<p>"));

const galBlank = html(`![um](${a})\n\n![dois](${b})`);
check("blank line keeps two separate figures", !galBlank.includes("wiki-gallery") && (galBlank.match(/wiki-figure/g) || []).length === 2);

const galText = html(`veja ![um](${a}) ![dois](${b})`);
check("text plus images stays a paragraph", galText.includes("<p>") && !galText.includes("wiki-gallery"));

const galOne = html(`![um](${a})`);
check("single image is not a gallery", !galOne.includes("wiki-gallery") && galOne.includes("wiki-figure"));

const galSite = html(`![](/m/o/${siteId})\n![](/m/o/${siteId})`);
check("site uploads on consecutive lines are a gallery", galSite.includes("wiki-gallery") && (galSite.match(new RegExp(siteId, "g")) || []).length === 2);

const galBare = html(`/m/o/${siteId}\n/m/o/${siteId}`);
check("bare /m/o uploads form a gallery", galBare.includes("wiki-gallery") && (galBare.match(/<img /g) || []).length === 2);

const galSized = html(`![x|300](${a}) ![y](${b})`);
check("sized gallery item keeps width", galSized.includes("wiki-gallery") && galSized.includes("wiki-gallery-item-sized") && galSized.includes('width="300"') && galSized.includes('style="width:300px"') && galSized.includes('alt="x"'));

const galLink = html(`[![um](${a})](https://exemplo.com/pagina) ![dois](${b})`);
check("linked image in gallery stays a link", galLink.includes("wiki-gallery") && galLink.includes('href="https://exemplo.com/pagina"') && galLink.includes("wiki-img") && !hasEventAttr(galLink));

const galXss = html(`![x" onerror=alert(1)](${a}) ![<script>](${b})`);
check("gallery alts stay escaped", galXss.includes("wiki-gallery") && galXss.includes('alt="x&quot; onerror=alert(1)"') && galXss.includes("alt=\"&lt;script&gt;\"") && !hasEventAttr(galXss) && !galXss.includes("<script>"));

const galJs = html(`![x](javascript:alert(1)) ![y](${a})`);
check("gallery rejects javascript url", !galJs.includes("wiki-gallery") && !galJs.includes('src="javascript:'));

const galVideo = html(`!video[](/m/o/${siteId})\n![y](${a})`);
check("video plus image is not a gallery", !galVideo.includes("wiki-gallery"));

const galFour = html(`![a](${a}) ![b](${b}) ![c](${a}) ![d](${b})`);
check("four images stay one gallery", galFour.includes("wiki-gallery") && (galFour.match(/wiki-gallery-item/g) || []).length === 4);

check("parseGalleryItems two", Array.isArray(parseGalleryItems(`![a](${a}) ![b](${b})`)) && parseGalleryItems(`![a](${a}) ![b](${b})`).length === 2);
check("parseGalleryItems rejects text", parseGalleryItems(`oi ![a](${a}) ![b](${b})`) === null);
check("parseGalleryItems one is null", parseGalleryItems(`![a](${a})`) === null);

if (failed) {
  console.error(failed, "failed");
  process.exit(1);
}
console.log("all passed");
