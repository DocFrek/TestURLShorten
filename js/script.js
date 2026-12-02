const SUPABASE_URL = "https://dxdlvurvkesuywvusspw.supabase.co";       // e.g. "https://abcdxyz.supabase.co"
const SUPABASE_ANON_KEY = "sb_publishable_nPiiVSZk_L99FlF1uyADJQ_1YtcSXEK";  // your anon public key
const SITE_URL = "https://docfrek.github.io/TestURLShorten/"; // e.g. "https://random-name.netlify.app/" third party hoster

const db = (SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const $ = (id) => document.getElementById(id);

function randomCode(len = 6) {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function normalizeUrl(raw) {
  let url = raw.trim();
  if (!url) return null;
  if (!/^(https?|ftp):\/\//i.test(url)) url = "https://" + url;
  try {
    const u = new URL(url);
    if (!u.hostname.includes(".")) return null;
    return u.href;
  } catch {
    return null;
  }
}

function showError(msg) {
  const el = $("error");
  el.textContent = msg;
  el.hidden = !msg;
}

// ---- storage (Supabase, or localStorage fallback) ----
async function saveLink(code, url) {
  if (db) {
    const { error } = await db.from("links").insert({ code, url });
    if (error) throw error;
  } else {
    const map = JSON.parse(localStorage.getItem("links") || "{}");
    map[code] = url;
    localStorage.setItem("links", JSON.stringify(map));
  }
}

async function loadLink(code) {
  if (db) {
    const { data, error } = await db.from("links").select("url").eq("code", code).maybeSingle();
    if (error) throw error;
    return data ? data.url : null;
  }
  const map = JSON.parse(localStorage.getItem("links") || "{}");
  return map[code] || null;
}

// ---- shorten ----
async function shorturl() {
  showError("");
  const longUrl = normalizeUrl($("urlinput").value);
  if (!longUrl) {
    showError("Enter a valid link, like https://example.com/page");
    return;
  }

  const btn = $("shortenBtn");
  btn.disabled = true;
  btn.textContent = "Shortening…";

  try {
    const code = randomCode();
    await saveLink(code, longUrl);

    const base = SITE_URL || (location.origin + location.pathname);
    const shortLink = base + "#" + code;

    //const shortLink = location.origin + location.pathname + "#" + code;
    $("shortOutput").value = shortLink;
    $("openLink").href = shortLink;
    $("result").hidden = false;
    $("copyBtn").textContent = "Copy";
  } catch (err) {
    console.error(err);
    //showError("Couldn’t save the link. Check your Supabase URL, key and table policies.");
    showError("Couldn’t save the link: " + (err.message || "unknown error"));
  } finally {
    btn.disabled = false;
    btn.textContent = "Shorten link";
  }
}

async function copyLink() {
  const input = $("shortOutput");
  try {
    await navigator.clipboard.writeText(input.value);
  } catch {
    input.select();
    document.execCommand("copy");
  }
  $("copyBtn").textContent = "Copied";
}

// ---- redirect when opened with #code ----
async function redirectIfNeeded() {
  const code = location.hash.slice(1);
  if (!code) return;

  const status = $("status");
  status.hidden = false;
  status.textContent = "Looking up your link…";

  try {
    const url = await loadLink(code);
    if (url) {
      location.replace(url);
    } else {
      status.textContent = "This short link wasn’t found. It may have been mistyped.";
    }
  } catch (err) {
    console.error(err);
    status.textContent = "Couldn’t look up this link. Try again in a moment.";
  }
}

$("shortenBtn").addEventListener("click", shorturl);
$("copyBtn").addEventListener("click", copyLink);
$("urlinput").addEventListener("keydown", (e) => { if (e.key === "Enter") shorturl(); });
window.addEventListener("hashchange", redirectIfNeeded);

if (!db) {
  const s = $("status");
  s.hidden = false;
  s.textContent = "Demo mode: links only work in this browser until you add your Supabase details in script.js.";
}
redirectIfNeeded();

// ---------------------------------------------------------------
// SETUP (one time): create a free project at https://supabase.com
// then run this in the SQL editor:
//
//   create table links (
//     code text primary key,
//     url  text not null,
//     created_at timestamptz default now()
//   );
//   alter table links enable row level security;
//   create policy "anyone can read"   on links for select using (true);
//   create policy "anyone can insert" on links for insert with check (true);
//
// Then paste your Project URL and anon public key below.
// If left empty, links are saved in this browser only (demo mode).
// ---------------------------------------------------------------
