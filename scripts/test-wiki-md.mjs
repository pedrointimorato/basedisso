import { renderMarkdown, classifyMedia, inline } from "../functions/_lib/wiki-md.js";

let failed = 0;
function check(name, cond, extra) {
  if (cond) console.log("ok", name);
  else { failed++; console.error("FAIL", name, extra || ""); }
}

function html(src) { return renderMarkdown(src).html; }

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

if (failed) {
  console.error(failed, "failed");
  process.exit(1);
}
console.log("all passed");
