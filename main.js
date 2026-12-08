/* ════════════════════════════════════════════════════════════
   邀请内容 —— 只需要改这里
   群发用：直接把网址丢进 group 就可以，不需要每人一条链接
   （可选）想给某人专属链接：网址后加 ?to=名字
   ════════════════════════════════════════════════════════════ */
const INVITE = {
  titleScript: "Christmas",               // 花体大标题
  titleCaps: "Soirée 2026",               // 标题下方的大写小字
  titleZh: "圣诞聚会 · 诚邀莅临",
  lede: "这一年，谢谢有你。\n灯火与乐声之间，\n美酒、美食与惊喜都已备好，\n只差你的到来。",

  start: "2026-12-23T15:00:00+08:00",     // 开始时间（含时区）
  end: "2026-12-23T19:00:00+08:00",       // 结束时间
  dateEn: "23 December 2026",
  dateZh: "星期三",
  timeEn: "3:00 PM",
  timeZh: "",                             // 时间下方的小字，留空不显示

  venue: "Icon City",
  address: "",                            // 地点下方的小字，留空不显示
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Icon+City+Petaling+Jaya",

  rsvpBy: "请于 12 月 18 日前回复",
  // 后端在 cPanel：出席回复存进 MySQL，统计看 https://chrismas.ipssoftware.my/admin.php
  rsvpEndpoint: "https://chrismas.ipssoftware.my/api/rsvp.php",
  whatsapp: "",                           // 「在 group 说一声」/ 备用回复用；留空 = 宾客自己选 group
  defaultGuest: "Friends",                // 群发时显示 Dear Friends,
  sound: true,                            // 拆开时的铃音
  music: true,                            // 拆开后自动播放圣诞背景音乐（右上角可关）
};

/* ───────────── 工具 ───────────── */
const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const params = new URLSearchParams(location.search);
const guest = (params.get("to") || params.get("name") || "").trim().slice(0, 40);

/* ───────────── 填充内容 ───────────── */
$("stageGuest").textContent = guest ? `To ${guest}` : "For You";
$("guest").textContent = guest || INVITE.defaultGuest;
$("titleScript").textContent = INVITE.titleScript;
$("titleCaps").textContent = INVITE.titleCaps;
$("titleZh").textContent = INVITE.titleZh;
$("lede").textContent = INVITE.lede;
$("dDate").textContent = INVITE.dateEn;
$("dDateZh").textContent = INVITE.dateZh;
$("dTime").textContent = INVITE.timeEn;
$("dTimeZh").textContent = INVITE.timeZh;
$("dVenue").textContent = INVITE.venue;
$("dAddress").textContent = INVITE.address;
document.querySelectorAll(".detail small").forEach((el) => { el.hidden = !el.textContent.trim(); });
const place = `${INVITE.venue} ${INVITE.address}`.trim();
$("rsvpNote").textContent = INVITE.rsvpBy;
$("mapBtn").href = INVITE.mapUrl;


const eventTitle = `${INVITE.titleScript} ${INVITE.titleCaps}`;

/* ───────────── 出席确认（不需要 server：整理成一条 WhatsApp 讯息发给主办人） ───────────── */
const form = $("rsvpForm");
const nameInput = $("rName");
nameInput.value = guest || localStorage.getItem("rsvp-name") || "";

let pax = 1;
$("paxMinus").addEventListener("click", () => setPax(pax - 1));
$("paxPlus").addEventListener("click", () => setPax(pax + 1));
function setPax(n) {
  pax = Math.max(1, Math.min(10, n));
  $("paxVal").textContent = pax;
}

form.addEventListener("change", () => {
  const going = form.elements.going.value === "yes";
  form.classList.toggle("is-decline", !going);
  if (!form.classList.contains("is-sent")) $("rsvpBtn").querySelector("span").textContent = going ? "确认出席" : "送出回复";
});

// 每部手机一个随机编号：同一个人改主意再提交，会覆盖之前的回复，不会重复计算
let token = localStorage.getItem("rsvp-token");
if (!/^[a-f0-9]{32}$/.test(token || "")) {
  token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  localStorage.setItem("rsvp-token", token);
}
if (localStorage.getItem("rsvp-sent")) {
  $("rsvpDone").textContent = "你已经回复过了，修改后再按一次就会更新 ✨";
}

const ERRORS = {
  name_required: "请填写你的名字",
  too_many: "提交太频繁了，请稍后再试",
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  if (!name) { nameInput.focus(); form.classList.add("is-invalid"); return; }
  form.classList.remove("is-invalid");
  localStorage.setItem("rsvp-name", name);

  const going = form.elements.going.value === "yes";
  const note = $("rNote").value.trim();
  const done = $("rsvpDone");
  done.classList.remove("is-error");
  done.textContent = "正在送出…";
  form.classList.add("is-sending");

  // WhatsApp 讯息：送出成功后可以顺便在 group 说一声；服务器连不上时作为备用
  const lines = going
    ? [`🎄 ${eventTitle}`, `${INVITE.dateEn} ${INVITE.timeEn} · ${place}`, "", `✅ ${name} 会出席（${pax} 位）`]
    : [`🎄 ${eventTitle}`, "", `🙏 ${name} 这次没办法出席`];
  if (note) lines.push(`💬 ${note}`);
  const share = $("rsvpShare");
  share.href = `https://wa.me/${INVITE.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;

  try {
    const res = await fetch(INVITE.rsvpEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, name, attending: going, pax, note, website: $("rWebsite").value }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw Object.assign(new Error(data.error || res.status), { code: data.error });

    localStorage.setItem("rsvp-sent", "1");
    form.classList.add("is-sent");
    $("rsvpBtn").querySelector("span").textContent = "已送出 · 再按可更新";
    done.textContent = going
      ? (data.updated ? `已更新！${name}，${INVITE.dateEn.split(" ").slice(0, 2).join(" ")} 见 ✨` : `谢谢 ${name}！我们 ${INVITE.dateEn.split(" ").slice(0, 2).join(" ")} 见 ✨`)
      : `收到，${name}，我们会想念你的 ♡`;
    share.textContent = "也在 WhatsApp group 说一声 →";
    share.hidden = false;
  } catch (err) {
    done.classList.add("is-error");
    if (ERRORS[err.code]) {
      done.textContent = ERRORS[err.code];
      share.hidden = true;
    } else {
      done.textContent = "暂时送不出去，可以改用 WhatsApp 回复：";
      share.textContent = "用 WhatsApp 回复 →";
      share.hidden = false;
    }
  } finally {
    form.classList.remove("is-sending");
  }
});

/* ───────────── 加入日历 (.ics) ───────────── */
$("calBtn").addEventListener("click", () => {
  const fmt = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s) => String(s).replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Christmas Invitation//ZH", "BEGIN:VEVENT",
    `UID:${fmt(INVITE.start)}-xmas-invite`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(INVITE.start)}`, `DTEND:${fmt(INVITE.end)}`,
    `SUMMARY:${esc(eventTitle)}`,
    `LOCATION:${esc(place)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "christmas-invitation.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

/* ───────────── 倒计时 ───────────── */
const target = new Date(INVITE.start).getTime();
const pad = (n) => String(n).padStart(2, "0");
function tick() {
  let d = target - Date.now();
  if (d <= 0) {
    $("countLabel").textContent = "The Night Is Here · 就在今夜";
    $("countRow").innerHTML = '<p class="count__done">See you tonight</p>';
    clearInterval(timer);
    return;
  }
  const s = Math.floor(d / 1000);
  $("cD").textContent = pad(Math.floor(s / 86400));
  $("cH").textContent = pad(Math.floor(s / 3600) % 24);
  $("cM").textContent = pad(Math.floor(s / 60) % 60);
  $("cS").textContent = pad(s % 60);
}
const timer = setInterval(tick, 1000);
tick();

/* ───────────── 雪花 + 金箔粒子 ───────────── */
const cv = $("fx");
const ctx = cv.getContext("2d");
let W = 0, H = 0, DPR = 1;
const flakes = [];
const sparks = [];
const GOLDS = ["#f7e6b4", "#d8b56a", "#b89045", "#fff8e6", "#e9cf8f"];

function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const want = reduced ? 0 : Math.round(Math.min(130, (W * H) / 9000));
  while (flakes.length < want) flakes.push(newFlake(true));
  flakes.length = want;
}
function newFlake(anywhere) {
  const depth = Math.random();
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : -8,
    r: 0.6 + depth * 2.1,
    vy: 0.18 + depth * 0.75,
    sway: Math.random() * Math.PI * 2,
    a: 0.18 + depth * 0.55,
  };
}
function burst(x, y, n, power, spread) {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * spread;
    const v = power * (0.35 + Math.random() * 0.9);
    sparks.push({
      x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v,
      w: 2 + Math.random() * 5, h: 1.5 + Math.random() * 3.5,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
      life: 1, decay: 0.004 + Math.random() * 0.007,
      c: GOLDS[(Math.random() * GOLDS.length) | 0], round: Math.random() < 0.35,
    });
  }
}
function rain(n) {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    sparks.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 1.2, vy: 1 + Math.random() * 2.5,
      w: 2 + Math.random() * 5, h: 1.5 + Math.random() * 3.5,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
      life: 1, decay: 0.003 + Math.random() * 0.004,
      c: GOLDS[(Math.random() * GOLDS.length) | 0], round: Math.random() < 0.3,
    });
  }
}
function frame() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  for (const f of flakes) {
    f.sway += 0.008;
    f.y += f.vy; f.x += Math.sin(f.sway) * 0.35;
    if (f.y > H + 8) Object.assign(f, newFlake(false));
    ctx.globalAlpha = f.a;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.11;
    p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
    if (p.life <= 0 || p.y > H + 30) { sparks.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, p.life * 1.6);
    ctx.fillStyle = p.c;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h * 0.7, 0, 6.283); ctx.fill(); }
    else ctx.fillRect(-p.w / 2, (-p.h / 2) * Math.cos(p.rot * 2), p.w, p.h * Math.cos(p.rot * 2));
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
addEventListener("resize", resize);
resize();
requestAnimationFrame(frame);

/* ───────────── 铃音 ───────────── */
function chime() {
  if (!INVITE.sound) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    const out = ac.createGain(); out.gain.value = 0.16; out.connect(ac.destination);
    const notes = [1046.5, 1318.5, 1568, 2093, 2637, 3136];
    notes.forEach((f, i) => {
      const t = ac.currentTime + 0.2 + i * 0.085;
      for (const [mult, vol] of [[1, 1], [2.76, 0.25]]) {     // 基音 + 铃铛泛音
        const o = ac.createOscillator(); const g = ac.createGain();
        o.type = "sine"; o.frequency.value = f * mult;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 2);
      }
    });
    setTimeout(() => ac.close(), 4500);
  } catch (_) { /* 无声也不影响体验 */ }
}

/* ───────────── 背景音乐：音乐盒版圣诞歌（公版旋律，网页即时合成，不需要音乐档） ─────────────
   Jingle Bells 副歌 → We Wish You a Merry Christmas，循环播放 */
const NOTE = (n) => {                      // "E5" → 频率
  const i = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[n[0]];
  return 440 * Math.pow(2, (i + (parseInt(n.slice(1), 10) - 4) * 12) / 12);
};
const SONGS = [
  { bpm: 128, // Jingle Bells
    mel: "E5 1 E5 1 E5 2 | E5 1 E5 1 E5 2 | E5 1 G5 1 C5 1.5 D5 .5 | E5 4 | F5 1 F5 1 F5 1.5 F5 .5 | F5 1 E5 1 E5 1 E5 .5 E5 .5 | E5 1 D5 1 D5 1 E5 1 | D5 2 G5 2 | E5 1 E5 1 E5 2 | E5 1 E5 1 E5 2 | E5 1 G5 1 C5 1.5 D5 .5 | E5 4 | F5 1 F5 1 F5 1.5 F5 .5 | F5 1 E5 1 E5 1 E5 .5 E5 .5 | G5 1 G5 1 F5 1 D5 1 | C5 4",
    bass: "C3 2 G2 2 | C3 2 G2 2 | C3 2 G2 2 | C3 2 E3 2 | F2 2 C3 2 | C3 2 G2 2 | D3 2 A2 2 | G2 2 B2 2 | C3 2 G2 2 | C3 2 G2 2 | C3 2 G2 2 | C3 2 E3 2 | F2 2 C3 2 | C3 2 G2 2 | G2 2 B2 2 | C3 4" },
  { bpm: 150, // We Wish You a Merry Christmas（3/4 拍，第一拍弱起）
    mel: "G4 1 | C5 1 C5 .5 D5 .5 C5 .5 B4 .5 | A4 1 A4 1 A4 1 | D5 1 D5 .5 E5 .5 D5 .5 C5 .5 | B4 1 G4 1 G4 1 | E5 1 E5 .5 F5 .5 E5 .5 D5 .5 | C5 1 A4 1 G4 .5 G4 .5 | A4 1 D5 1 B4 1 | C5 3 | R 1",
    bass: "R 1 | C3 3 | F2 3 | D3 3 | G2 3 | E3 3 | A2 3 | F2 1.5 G2 1.5 | C3 3 | R 1" },
];
const parse = (s) => s.replace(/\|/g, " ").trim().split(/\s+/).reduce((a, x, i, arr) => (i % 2 ? a : a.concat([[arr[i], +arr[i + 1]]])), []);

const music = {
  ac: null, out: null, bus: null, on: false, timer: 0, next: 0, song: 0,
  prepare() {                              // 必须在点击当下调用，iPhone 才允许出声
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ac) {
      this.ac = new AC();
      this.out = this.ac.createGain();
      this.out.gain.value = 0.11;              // 总音量
      this.out.connect(this.ac.destination);
    }
    this.ac.resume();
    return true;
  },
  start() {
    if (!this.prepare()) return;
    if (this.on) return;
    this.on = true;
    // 每次播放用一条新的线路；关掉时整条拔掉，已排好的音符也一起停，不会两首叠在一起
    this.bus = this.ac.createGain();
    this.bus.gain.value = 0;
    this.bus.gain.setTargetAtTime(1, this.ac.currentTime, 0.6);      // 慢慢淡入
    this.bus.connect(this.out);
    this.next = this.ac.currentTime + 0.3; this.queue();
    toggleBtn();
  },
  stop() {
    if (!this.ac) return;
    if (!this.on) return;
    this.on = false;
    clearTimeout(this.timer); this.timer = 0;
    const bus = this.bus; this.bus = null;
    bus.gain.setTargetAtTime(0, this.ac.currentTime, 0.12);
    setTimeout(() => bus.disconnect(), 600);
    toggleBtn();
  },
  queue() {                                // 一次排好一整首，播完前再排下一首
    const ac = this.ac, s = SONGS[this.song], beat = 60 / s.bpm;
    let len = 0;
    for (const [part, fn] of [[s.mel, "bell"], [s.bass, "low"]]) {
      let t = this.next;
      for (const [n, b] of parse(part)) {
        if (n !== "R") this[fn](NOTE(n), t, b * beat);
        t += b * beat;
      }
      len = Math.max(len, t - this.next);
    }
    this.next += len + beat;
    this.song = (this.song + 1) % SONGS.length;
    this.timer = setTimeout(() => this.on && this.queue(), (this.next - ac.currentTime - 1) * 1000);
  },
  bell(f, t, d) {                          // 音乐盒：基音 + 泛音，敲击后自然衰减
    for (const [m, v] of [[1, 0.5], [2, 0.16], [3.01, 0.06]]) {
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = "sine"; o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.9, d * 1.6));
      o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 2);
    }
  },
  low(f, t, d) {
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.95);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + d);
  },
};
function toggleBtn() {
  const b = $("musicBtn");
  b.classList.toggle("is-on", music.on);
  b.setAttribute("aria-pressed", music.on);
  b.setAttribute("aria-label", music.on ? "关闭音乐" : "播放音乐");
}
let musicMuted = false;                    // 用户自己按掉了，就不再自动播
$("musicBtn").addEventListener("click", () => {
  if (music.on) { musicMuted = true; music.stop(); } else { musicMuted = false; music.start(); }
});

/* 一进网页就放音乐：
   浏览器允许的话（电脑上常见）直接开始；
   不允许的话（手机都会挡），在第一次碰到画面任何地方时开始。 */
const GESTURES = ["pointerdown", "touchend", "click", "keydown"];
function autoMusic(e) {
  if (!INVITE.music || musicMuted || music.on) return unbindAuto();
  if (e && $("musicBtn").contains(e.target)) return;      // 按音乐键交给按钮自己
  if (e && opener.contains(e.target) && !opened) return;   // 点火漆的话交给拆信封动画处理
  if (!music.prepare()) return unbindAuto();
  if (e) { music.start(); unbindAuto(); return; }
  // 没有手势：看浏览器是否放行
  setTimeout(() => { if (music.ac.state === "running" && !music.on && !musicMuted) { music.start(); unbindAuto(); } }, 200);
}
function unbindAuto() { GESTURES.forEach((t) => document.removeEventListener(t, autoMusic, true)); }
if (INVITE.music) {
  GESTURES.forEach((t) => document.addEventListener(t, autoMusic, true));
  autoMusic();
}
document.addEventListener("visibilitychange", () => {   // 切到别的 app 时暂停
  if (!music.ac) return;
  if (document.hidden) music.ac.suspend(); else if (music.on) music.ac.resume();
});

/* ───────────── 拆信封 ───────────── */
const stage = $("stage"), invite = $("invite"), opener = $("openBtn");
let opened = false;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 60) : ms));

async function openGift() {
  if (opened) return;
  opened = true;
  chime();
  if (INVITE.music && !music.on && !musicMuted && music.prepare()) {
    unbindAuto();
    setTimeout(() => { if (!musicMuted) music.start(); }, reduced ? 0 : 1800);
  }

  opener.blur();
  const body = document.body;

  // 信纸飞到画面中央时的放大倍数：手机上不超过屏幕宽度
  const letterEl = document.querySelector(".letter");
  const zoom = Math.min(1.55, (innerWidth * 0.9) / letterEl.offsetWidth, (innerHeight * 0.62) / letterEl.offsetHeight);
  opener.style.setProperty("--zoom", zoom.toFixed(3));

  // ① 火漆裂开 + 封盖掀起
  const seal = document.querySelector(".seal").getBoundingClientRect();
  body.classList.add("is-open");
  burst(seal.left + seal.width / 2, seal.top + seal.height / 2, 46, 8, 5.5);
  await wait(1150);

  // ② 信纸整张抽出
  body.classList.add("is-pull");
  await wait(1200);

  // ③ 信纸飞向你，信封往下掉
  body.classList.add("is-fly");
  const lr = letterEl.getBoundingClientRect();
  burst(lr.left + lr.width / 2, lr.top + lr.height * 0.4, 60, 9, 2.6);
  await wait(1350);

  // ④ 淡入正式邀请函
  body.classList.add("is-out");
  await wait(520);

  stage.remove();
  invite.hidden = false;
  body.classList.remove("is-sealed", "is-open", "is-pull", "is-fly", "is-out");
  document.body.classList.add("is-opened");
  scrollTo(0, 0);
  rain(80);
  reveal();
}
opener.addEventListener("click", openGift);
opener.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openGift(); }
});

/* ───────────── 内容逐项浮现 ───────────── */
function reveal() {
  const io = new IntersectionObserver((entries) => {
    let i = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.style.transitionDelay = `${0.35 + i++ * 0.14}s`;
      e.target.classList.add("in");
      io.unobserve(e.target);
    }
  }, { threshold: 0.15 });
  document.querySelectorAll("[data-r]").forEach((el) => io.observe(el));
}

$("replay").addEventListener("click", () => location.reload());
