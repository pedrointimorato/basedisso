import { accessIp, accessCutoffIso, ACCESS_LOG_KEEP_DAYS } from "../functions/_lib/access-log.js";

function eq(name, a, b) {
  if (a !== b) {
    console.error("FAIL", name, "got", a, "expected", b);
    process.exitCode = 1;
  } else console.log("ok", name);
}

const h = (o) => ({ headers: { get(k) { const v = o[k] ?? o[k.toLowerCase()]; return v == null ? null : v; } } });

eq("CF-Connecting-IP first", accessIp(h({ "CF-Connecting-IP": "2001:db8::1", "X-Forwarded-For": "1.2.3.4, 5.6.7.8" })), "2001:db8::1");
eq("X-Forwarded-For first hop", accessIp(h({ "X-Forwarded-For": "  203.0.113.9, 10.0.0.1" })), "203.0.113.9");
eq("X-Real-IP last resort", accessIp(h({ "X-Real-IP": "198.51.100.2" })), "198.51.100.2");
eq("empty becomes dash", accessIp(h({})), "-");
eq("keep days", ACCESS_LOG_KEEP_DAYS, 180);
const now = Date.parse("2026-11-29T16:00:00.000Z");
eq("cutoff 180d", accessCutoffIso(now), "2026-06-02T16:00:00.000Z");

if (process.exitCode) process.exit(1);
console.log("test-access-log: ok");
