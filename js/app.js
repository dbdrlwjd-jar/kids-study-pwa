const STORAGE_KEY = 'kids_study_pwa_state_v1';
const PARENT_PIN = '1234';
const DAYS_PER_DATE = 2; // how many study days may be done on one calendar date

let schedule = null;
const DEFAULT_STATE = {
  v: 2,
  dayIndex: 0,
  stars: 0,
  completedDays: [],
  done: {},          // { [day]: [task ids] }
  today: null,       // { date, days: [days studied on that date] }
  wrongLog: [],
  failStreak: 0,
  disableHardWriting: false,
  voiceName: '',
  voiceRate: 0.95,
  sfxEnabled: true
};
let state = loadState();
let stories = [];
let section = null;  // null = today's home screen
let taskPos = 0;

function loadState() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (_) {}
  if (!saved) return { ...DEFAULT_STATE };
  if (saved.v === 2) return { ...DEFAULT_STATE, ...saved };
  // The curriculum was rebuilt: start at day 1 again but keep stars and settings
  const { stars, voiceName, voiceRate, sfxEnabled, disableHardWriting } = saved;
  const keep = Object.fromEntries(Object.entries({ stars, voiceName, voiceRate, sfxEnabled, disableHardWriting })
    .filter(([, v]) => v !== undefined));
  return { ...DEFAULT_STATE, ...keep };
}

const SECTIONS = [
  { id: 'hangul', name: '한글', desc: '읽고, 낱말 쓰기', icon: '📖', art: '<img src="./images/guide-read.png" alt="" />', core: true },
  { id: 'math', name: '수학', desc: '개념 보고 문제 풀기', icon: '🔢', art: '<span>🧮</span>', core: true },
  { id: 'mind', name: '마음·학교', desc: '마음과 학교생활', icon: '💕', art: '<img src="./images/mascot-bunny.png" alt="" />', core: true },
  { id: 'quiz', name: '상식퀴즈', desc: '보너스! 신기한 이야기', icon: '💡', art: '<img src="./images/guide-star.png" alt="" />', core: false }
];

const CRAYON_COLORS = [
  { name: '주황', hex: '#ff8b3d' },
  { name: '하늘', hex: '#0ea5e9' },
  { name: '초록', hex: '#10b981' },
  { name: '딸기', hex: '#f43f5e' },
  { name: '보라', hex: '#8b5cf6' }
];
let currentCrayon = CRAYON_COLORS[0].hex;
let audioCtx = null;

function playSfx(kind = 'tap') {
  if (state.sfxEnabled === false) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const tone = (freq, start, dur, type = 'triangle', gainVal = 0.14) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.exponentialRampToValueAtTime(gainVal, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };
    if (kind === 'tap') {
      tone(587.33, 0, 0.08, 'sine', 0.09);
    } else if (kind === 'ok') {
      tone(523.25, 0, 0.14);
      tone(659.25, 0.09, 0.14);
      tone(783.99, 0.18, 0.22);
      tone(1046.5, 0.27, 0.28, 'sine', 0.11);
    } else if (kind === 'try') {
      tone(330, 0, 0.14, 'sine', 0.1);
      tone(293.66, 0.11, 0.18, 'sine', 0.1);
    } else if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(f, i * 0.09, 0.34, 'triangle', 0.13);
      });
    }
  } catch (_) {}
}

let cachedKoVoices = [];
let ttsReady = false;

function loadKoreanVoices() {
  if (!('speechSynthesis' in window)) return [];
  const all = window.speechSynthesis.getVoices() || [];
  const ko = all.filter(v => (v.lang || '').toLowerCase().startsWith('ko'));
  const scoreVoice = (v) => {
    const n = `${v.name} ${v.voiceURI}`.toLowerCase();
    let s = 0;
    if (n.includes('sunhi') || n.includes('선희')) s += 100;
    if (n.includes('injoon') || n.includes('인준')) s += 88;
    if (n.includes('natural') || n.includes('online')) s += 80;
    if (n.includes('google') && n.includes('한국')) s += 75;
    if (n.includes('yuna') || n.includes('유나')) s += 70;
    if (n.includes('sora')) s += 68;
    if (n.includes('google')) s += 60;
    if (n.includes('heami') || n.includes('혜미')) s += 10;
    if (!v.localService) s += 15;
    return s;
  };
  cachedKoVoices = [...ko].sort((a, b) => scoreVoice(b) - scoreVoice(a));
  ttsReady = cachedKoVoices.length > 0;
  return cachedKoVoices;
}

function getSelectedKoreanVoice() {
  const list = cachedKoVoices.length ? cachedKoVoices : loadKoreanVoices();
  if (!list.length) return null;
  if (state.voiceName) {
    const picked = list.find(v => v.name === state.voiceName);
    if (picked) return picked;
  }
  return list[0];
}

function cleanTextForTts(raw) {
  let s = String(raw || '');
  // Convert math symbols & placeholders to natural Korean speech
  s = s.replace(/○는/g, '빈칸은').replace(/○와/g, '빈칸과').replace(/○를/g, '빈칸을').replace(/○가/g, '빈칸이').replace(/○로/g, '빈칸으로');
  s = s.replace(/○/g, '빈칸');
  s = s.replace(/(\d+)\s*\+\s*(\d+)/g, '$1 더하기 $2');
  s = s.replace(/(\d+)\s*-\s*(\d+)/g, '$1 빼기 $2');
  s = s.replace(/\s*\+\s*/g, ' 더하기 ');
  s = s.replace(/\s*-\s*/g, ' 빼기 ');
  s = s.replace(/(\d)\s*=\s*/g, (_, d) => `${d}${'013678'.includes(d) ? '은' : '는'} `);
  s = s.replace(/\s*=\s*/g, '는 ');
  // Add gentle pause between sentences & strip stray emojis
  s = s.replace(/([.!?])\s*/g, '$1 ');
  s = s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

if ('speechSynthesis' in window) {
  loadKoreanVoices();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', loadKoreanVoices);
  } else {
    window.speechSynthesis.onvoiceschanged = loadKoreanVoices;
  }
}

let currentLineIdx = 0;
let passedLines = new Set();
let recognition = null;
let isListening = false;
let isAdvancing = false;
let strokes = 0;
let traceCtx = null;
let drawing = false;
let showStrokeGuide = true;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setMascotState(mood, message) {
  const bar = document.getElementById('mascotBar');
  const bubble = document.getElementById('mascotBubble');
  if (!bar) return;
  bar.className = `mascot-bar mood-${mood}`;
  if (bubble && message) bubble.textContent = message;
  // Re-render avatar SVG for eyes/mouth/sparkles
  const avatar = bar.querySelector('.mascot-avatar');
  if (avatar && window.KidsVisuals) {
    const temp = document.createElement('div');
    temp.innerHTML = window.KidsVisuals.renderMascot(mood, message || '');
    const nextAvatar = temp.querySelector('.mascot-avatar');
    if (nextAvatar) avatar.replaceWith(nextAvatar);
  }
}

function setWaveMode(mode, label) {
  const wave = document.getElementById('voiceWave');
  const waveLabel = document.getElementById('waveLabel');
  if (!wave) return;
  wave.className = `voice-wave ${mode}`;
  if (waveLabel && label) waveLabel.textContent = label;
}

function launchConfetti(count = 28) {
  const layer = document.getElementById('confettiLayer');
  if (!layer) return;
  const colors = ['#ff8a3d', '#facc15', '#38bdf8', '#4ade80', '#fb7185', '#a78bfa'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'confetti-piece';
    el.style.left = `${Math.random() * 100}%`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--cdur', `${1.3 + Math.random() * 1.1}s`);
    el.style.setProperty('--cdelay', `${Math.random() * 0.35}s`);
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }
}

function kioskVoice() {
  return !cachedKoVoices.length && window.fully && typeof window.fully.textToSpeech === 'function' ? window.fully : null;
}

// ===== Recorded voice (voice/<hash of the text>.mp3, made by tools/make_voice.py) =====
const VOICE_CACHE = 'kids-voice-1'; // raise when the recordings themselves change
let voiceFiles = new Set();
let voiceTurn = 0; // only the latest request may play
let voiceAudio = null;

async function voiceName(text) {
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(d, 0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// A text may be several recorded sentences in a row; [] unless every part is recorded
async function findRecordings(text) {
  const parts = text.split(/(?<=[.!?]) /);
  const found = [];
  for (let i = 0; i < parts.length;) {
    let end = parts.length;
    let name = '';
    for (; end > i; end--) {
      name = await voiceName(parts.slice(i, end).join(' '));
      if (voiceFiles.has(name)) break;
    }
    if (end === i) return [];
    found.push(name);
    i = end;
  }
  return found;
}

async function loadRecording(name) {
  const url = `./voice/${name}.mp3`;
  const cache = 'caches' in window ? await caches.open(VOICE_CACHE).catch(() => null) : null;
  let res = cache && await cache.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (cache) await cache.put(url, res.clone()).catch(() => {});
  }
  return res.blob();
}

// Resolves to false when the text has to be spoken some other way
async function playRecording(text, turn) {
  try {
    const names = await findRecordings(text);
    if (!names.length) return false;
    const blobs = names.map(loadRecording);
    blobs.forEach(b => b.catch(() => {}));
    for (const b of blobs) {
      const url = URL.createObjectURL(await b);
      if (turn !== voiceTurn) { URL.revokeObjectURL(url); return true; }
      const audio = new Audio(url);
      voiceAudio = audio;
      audio.playbackRate = (Number(state.voiceRate) || 0.95) / 0.95;
      setWaveMode('speaking', '소리를 잘 들어 보세요!');
      try {
        await new Promise((done, fail) => {
          audio.onended = audio.onpause = done;
          audio.onerror = () => fail(new Error('audio'));
          audio.play().catch(fail);
        });
      } finally { URL.revokeObjectURL(url); }
      if (turn !== voiceTurn) return true;
    }
    if (!isListening) setWaveMode('idle', '마이크를 누르고 읽어요');
    return true;
  } catch (_) {
    return turn !== voiceTurn;
  }
}

function canSpeak() {
  return voiceFiles.size > 0 || !!kioskVoice() || cachedKoVoices.length > 0;
}

function stopSpeaking() {
  voiceTurn++;
  if (voiceAudio) { voiceAudio.pause(); voiceAudio = null; }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  try { if (kioskVoice()) kioskVoice().stopTextToSpeech(); } catch (_) {}
}

function speak(text, opts = {}) {
  const clean = cleanTextForTts(text);
  if (!clean) return;
  stopSpeaking();
  if (!voiceFiles.size || !window.crypto || !crypto.subtle) { speakWithDevice(clean, opts); return; }
  const turn = voiceTurn;
  playRecording(clean, turn).then(ok => { if (!ok && turn === voiceTurn) speakWithDevice(clean, opts); });
}

function speakWithDevice(clean, opts) {
  if (kioskVoice()) {
    try { kioskVoice().textToSpeech(clean, 'ko_KR'); } catch (_) {}
    return;
  }
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'ko-KR';
  const voice = getSelectedKoreanVoice();
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang || 'ko-KR';
  }
  const baseRate = Number(state.voiceRate) || 0.95;
  u.rate = opts.rate || baseRate;
  u.pitch = opts.pitch || 1.04;
  u.onstart = () => {
    setWaveMode('speaking', '소리를 잘 들어 보세요!');
    setMascotState('speak', '잘 듣고 따라 해 볼까?');
  };
  u.onend = () => {
    if (!isListening) {
      setWaveMode('idle', '마이크를 누르면 파형이 움직여요');
      setMascotState('idle', '이제 천천히 도전해 보자!');
    }
  };
  u.onerror = () => {
    if (!isListening) setWaveMode('idle', '마이크를 누르면 파형이 움직여요');
  };
  // Tiny delay avoids Chrome silently cutting off utterance right after cancel()
  setTimeout(() => {
    try { window.speechSynthesis.speak(u); } catch (_) {}
  }, 40);
}

function norm(s) {
  return (s || '').replace(/[\s.,!?~"'·…]/g, '').toLowerCase();
}

// Compare by jamo (ㄱ/ㅏ/ㄴ...) edit distance: order matters, but a slightly
// mispronounced syllable only costs one jamo instead of the whole letter.
function similarity(target, heard) {
  const x = [...norm(target).normalize('NFD')];
  const y = [...norm(heard).normalize('NFD')];
  if (!x.length || !y.length) return 0;
  if (y.join('').includes(x.join(''))) return 1;
  let prev = y.map((_, j) => j + 1);
  prev.unshift(0);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}

function getCurrentDay() {
  return schedule.days[state.dayIndex % schedule.days.length];
}

function sectionTasks(day, id) {
  const all = day.sections[id];
  return state.disableHardWriting ? all.filter(t => t.writingMode !== 'normal') : all;
}

function doneIds(day) {
  return new Set(state.done[day.day] || []);
}

function sectionProgress(day, id) {
  const tasks = sectionTasks(day, id);
  const done = doneIds(day);
  const n = tasks.filter(t => done.has(t.id)).length;
  return { n, total: tasks.length, finished: n >= tasks.length };
}

function coreFinished(day) {
  return SECTIONS.filter(x => x.core).every(x => sectionProgress(day, x.id).finished);
}

function studiedToday() {
  const now = new Date();
  const date = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  if (!state.today || state.today.date !== date) state.today = { date, days: [] };
  return state.today.days;
}

// Finished days stay open for review; a further day has to wait until tomorrow
function dayLocked(day) {
  const days = studiedToday();
  return days.length >= DAYS_PER_DATE && !days.includes(day.day) && !coreFinished(day);
}

function sayTomorrow() {
  playSfx('try');
  setMascotState('encourage', '오늘은 여기까지! 내일 또 만나자 🌙');
}

function getCurrentTask() {
  const day = getCurrentDay();
  const tasks = sectionTasks(day, section);
  const safeIdx = Math.min(taskPos, tasks.length - 1);
  return { day, tasks, task: tasks[safeIdx], safeIdx };
}

function openSection(id) {
  const day = getCurrentDay();
  if (dayLocked(day)) { sayTomorrow(); return; }
  const tasks = sectionTasks(day, id);
  const done = doneIds(day);
  const first = tasks.findIndex(t => !done.has(t.id));
  section = id;
  taskPos = Math.max(0, first);
  window.scrollTo(0, 0);
  if (id === 'math' && first === 0) renderConcept(0);
  else render();
}

function goHome(message) {
  section = null;
  render();
  if (message) setMascotState('cheer', message);
  window.scrollTo(0, 0);
}

function renderTopbar() {
  const day = getCurrentDay();
  document.getElementById('dayBadge').textContent = `Day ${day.day} · ${day.title}`;
  document.getElementById('starBadge').textContent = `⭐ ${state.stars}`;
  const sfxBtn = document.getElementById('sfxToggleBtn');
  if (sfxBtn) sfxBtn.textContent = state.sfxEnabled === false ? '🔕' : '🔔';
  const sel = document.getElementById('daySelect');
  sel.innerHTML = schedule.days.map((d, i) => {
    const doneMark = state.completedDays.includes(d.day) ? '✓ ' : '';
    return `<option value="${i}" ${i === state.dayIndex ? 'selected' : ''}>${doneMark}Day ${d.day} (${d.week}주)</option>`;
  }).join('');

  const doneCount = state.completedDays.length;
  const pct = Math.min(100, Math.round((doneCount / schedule.days.length) * 100));
  const fill = document.getElementById('progressFill');
  const text = document.getElementById('progressText');
  if (fill) fill.style.width = `${pct}%`;
  if (text) text.textContent = `${doneCount} / ${schedule.days.length}일`;
}

function showDayCompleteModal(day, bonusStars) {
  playSfx('win');
  launchConfetti(48);
  document.getElementById('celebrateTitle').textContent =
    day.day === schedule.days.length ? '40일 완주! 입학을 축하해!' : `Day ${day.day} 미션 완료!`;
  document.getElementById('celebrateDesc').textContent =
    `정말 대단해요! 보너스 별 +${bonusStars}개를 받았어요. 이제 동화 극장이 열렸어요!`;
  document.getElementById('celebrateStars').textContent = '⭐'.repeat(5);
  const modal = document.getElementById('celebrateModal');
  modal.classList.add('open');
  document.getElementById('celebrateNextBtn').onclick = () => {
    modal.classList.remove('open');
    renderTheater();
  };
}

function completeDayIfReady(day) {
  if (state.completedDays.includes(day.day) || !coreFinished(day)) return false;
  const bonus = 10;
  state.completedDays.push(day.day);
  state.stars += bonus;
  saveState();
  goHome();
  showDayCompleteModal(day, bonus);
  return true;
}

let advanceTimer = null;

function nextTask(correct, reason) {
  if (isAdvancing) return;
  isAdvancing = true;

  const { day, task } = getCurrentTask();
  const fb = document.getElementById('feedback');
  document.querySelectorAll('.choice-btn, #checkCanvasBtn, #parentO, #parentX').forEach(b => { b.disabled = true; });

  let say;
  if (correct) {
    // Trivia answers come with a fun fact worth reading
    const fact = task.subject === '상식퀴즈' ? task.explain : '';
    state.stars += 1;
    playSfx('ok');
    fb.innerHTML = `<span style="color:#3d7553">정답이에요! 별 +1 ⭐${fact ? `<br>${esc(fact)}` : ''}</span>`;
    setMascotState('cheer', '우와! 정말 멋지게 해냈어!');
    launchConfetti(22);
    say = `정답이에요! ${fact}`;
  } else {
    state.wrongLog.push({ day: day.day, id: task.id, reason: reason || '재도전' });
    playSfx('try');
    fb.innerHTML = `<span style="color:#8f631f">${esc(reason || '다시 해볼까요?')}</span>`;
    setMascotState('encourage', '괜찮아! 이렇게 하나씩 배우는 거야.');
    say = reason || '다시 해볼까요?';
  }
  speak(say);
  state.failStreak = 0;
  const today = studiedToday();
  if (!coreFinished(day) && !today.includes(day.day)) today.push(day.day);
  const ids = doneIds(day).add(task.id);
  state.done[day.day] = [...ids];
  saveState();
  renderTopbar();

  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'primary';
  next.textContent = '다음 ▶';
  next.onclick = advance;
  fb.appendChild(next);
  const wait = correct && say.length < 12 ? 1800 : Math.max(3500, 2000 + say.length * 160);
  clearTimeout(advanceTimer);
  advanceTimer = setTimeout(advance, wait);
}

function advance() {
  clearTimeout(advanceTimer);
  if (!section || !isAdvancing) return;
  isAdvancing = false;
  const { day, tasks } = getCurrentTask();
  if (taskPos + 1 < tasks.length) {
    taskPos += 1;
    render();
    return;
  }
  const info = SECTIONS.find(x => x.id === section);
  if (completeDayIfReady(day)) return;
  playSfx('win');
  launchConfetti(36);
  goHome(`${info.name} 끝! 정말 잘했어. 잠깐 쉬었다가 할까?`);
}

function renderHome() {
  const day = getCurrentDay();
  const card = document.getElementById('taskCard');
  const open = coreFinished(day);
  const locked = dayLocked(day);
  const nextDay = open && schedule.days[state.dayIndex + 1];
  const nextLocked = nextDay && dayLocked(nextDay);
  card.className = 'card home-card';
  card.innerHTML = `
    ${window.KidsVisuals.renderMascot('idle', locked ? '오늘은 여기까지! 내일 또 만나자 🌙' : open ? '오늘 공부 끝! 동화 보러 갈까?' : '오늘은 무엇부터 해 볼까?')}
    <div class="section-grid">
      ${SECTIONS.map(x => {
        const p = sectionProgress(day, x.id);
        return `
          <button type="button" class="section-card sec-${x.id}${locked ? ' locked' : ''}" data-sec="${x.id}">
            <span class="section-art" aria-hidden="true">${x.art}</span>
            <span class="section-name">${x.name}${p.finished ? ' ✅' : ''}</span>
            <span class="section-desc">${x.id === 'math' ? esc(day.title) : x.desc}</span>
            <span class="section-bar"><b style="width:${(p.n / p.total) * 100}%"></b></span>
            <span class="section-count">${p.n} / ${p.total}</span>
          </button>`;
      }).join('')}
    </div>
    <button type="button" class="theater-card ${open ? '' : 'locked'}" id="theaterBtn">
      <span class="theater-ico" aria-hidden="true">${open ? '🎬' : '🔒'}</span>
      <span><b>영어 동화 극장</b><br>${open ? '보고 싶은 동화를 골라 봐요!' : '한글, 수학, 마음·학교를 마치면 열려요'}</span>
    </button>
    ${nextDay ? `<div class="row"><button type="button" class="${nextLocked ? '' : 'primary'}" id="nextDayBtn">${nextLocked ? '다음 공부는 내일 열려요 🌙' : '다음 날로 가기 ▶'}</button></div>` : ''}
  `;
  card.querySelectorAll('.section-card').forEach(b => {
    b.onclick = () => { playSfx('tap'); openSection(b.dataset.sec); };
  });
  document.getElementById('theaterBtn').onclick = () => {
    if (open) { playSfx('tap'); renderTheater(); return; }
    playSfx('try');
    setMascotState('encourage', '세 가지 공부를 마치면 동화가 열려!');
  };
  const nextBtn = document.getElementById('nextDayBtn');
  if (nextBtn) nextBtn.onclick = () => {
    if (dayLocked(nextDay)) { sayTomorrow(); return; }
    state.dayIndex += 1;
    saveState();
    goHome();
  };
}

// ===== Math concept slides =====
function renderConcept(idx, backToTask = false) {
  const day = getCurrentDay();
  const slides = day.concept;
  const cur = slides[idx];
  const last = idx === slides.length - 1;
  const card = document.getElementById('taskCard');
  isAdvancing = false;
  card.className = 'card theme-math';
  card.innerHTML = `
    <div class="card-meta">
      <button type="button" class="home-btn" id="homeBtn">🏠 처음으로</button>
      <span class="subject-tag">💡 오늘의 개념 · ${esc(day.title)}</span>
      <div class="step-dots">${slides.map((_, i) => `<span class="s-dot ${i < idx ? 'done' : i === idx ? 'now' : ''}"></span>`).join('')}</div>
    </div>
    <div class="panes">
    <div class="pane-a"><div class="scene-box concept-scene">${window.KidsVisuals.getSceneVisualHtml(cur)}</div></div>
    <div class="pane-b">
    <h2 class="prompt concept-text">${esc(cur.text)}</h2>
    <div class="row">
      ${idx ? '<button type="button" id="prevSlide">◀ 앞으로</button>' : ''}
      <button type="button" class="sky" id="saySlide">🔊 다시 듣기</button>
      <button type="button" class="primary" id="nextSlide">${last ? (backToTask ? '문제로 돌아가기' : '문제 풀러 가기!') : '다음 ▶'}</button>
    </div>
    </div>
    </div>
  `;
  document.getElementById('homeBtn').onclick = () => goHome();
  document.getElementById('saySlide').onclick = () => speak(cur.text);
  document.getElementById('nextSlide').onclick = () => {
    playSfx('tap');
    if (last) render(); else renderConcept(idx + 1, backToTask);
  };
  const prev = document.getElementById('prevSlide');
  if (prev) prev.onclick = () => { playSfx('tap'); renderConcept(idx - 1, backToTask); };
  speak(cur.text);
}

// ===== Story theater (YouTube) =====
const brokenVideos = new Set();
let theaterPage = 0;
let ytPlayer = null;

function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (!loadYouTubeApi.pending) {
    loadYouTubeApi.pending = new Promise((resolve, reject) => {
      window.onYouTubeIframeAPIReady = resolve;
      const el = document.createElement('script');
      el.src = 'https://www.youtube.com/iframe_api';
      el.onerror = () => { loadYouTubeApi.pending = null; el.remove(); reject(new Error('offline')); };
      document.head.appendChild(el);
    });
  }
  return loadYouTubeApi.pending;
}

function renderTheater(notice) {
  section = null;
  stopSpeaking();
  loadYouTubeApi().catch(() => {});
  const day = getCurrentDay();
  const list = stories.filter(x => !brokenVideos.has(x.id));
  const start = (day.day - 1 + theaterPage) * 5;
  const picks = Array.from({ length: Math.min(5, list.length) }, (_, i) => list[(start + i) % list.length]);
  const card = document.getElementById('taskCard');
  card.className = 'card theme-read';
  card.innerHTML = `
    <div class="card-meta">
      <button type="button" class="home-btn" id="homeBtn">🏠 처음으로</button>
      <span class="subject-tag">🎬 영어 동화 극장</span>
    </div>
    ${window.KidsVisuals.renderMascot('cheer', notice || '보고 싶은 동화를 하나 골라 봐!')}
    <div class="story-list">
      ${picks.map(x => `
        <button type="button" class="story-item" data-id="${esc(x.id)}">
          <img src="https://i.ytimg.com/vi/${esc(x.id)}/mqdefault.jpg" alt="" loading="lazy" />
          <span><b>${esc(x.ko)}</b><br><small>${esc(x.en)} · ${esc(x.len)}</small></span>
        </button>`).join('')}
    </div>
    <div class="row"><button type="button" id="moreStories">다른 동화 보기 🔄</button></div>
  `;
  document.getElementById('homeBtn').onclick = () => goHome();
  document.getElementById('moreStories').onclick = () => { playSfx('tap'); theaterPage += 1; renderTheater(); };
  card.querySelectorAll('.story-item').forEach(b => {
    b.onclick = () => playStory(stories.find(x => x.id === b.dataset.id));
  });
  window.scrollTo(0, 0);
}

function playStory(story) {
  const overlay = document.getElementById('playerOverlay');
  document.getElementById('playerTitle').textContent = `${story.ko} · ${story.en}`;
  overlay.classList.add('open');
  // Must be requested inside the tap itself; the overlay still fills the page if refused
  const fs = overlay.requestFullscreen || overlay.webkitRequestFullscreen;
  try { const r = fs && fs.call(overlay); if (r && r.catch) r.catch(() => {}); } catch (_) {}
  loadYouTubeApi().then(() => {
    if (!overlay.classList.contains('open')) return;
    ytPlayer = new window.YT.Player('ytPlayer', {
      width: '100%', height: '100%', videoId: story.id, host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, rel: 0, playsinline: 1, fs: 0, cc_load_policy: 0 },
      events: {
        onReady: e => e.target.playVideo(),
        onStateChange: e => { if (e.data === window.YT.PlayerState.ENDED) closePlayer('재미있었지? 내일 또 보자!'); },
        onError: () => { brokenVideos.add(story.id); closePlayer('그 동화는 지금 볼 수 없어. 다른 동화를 골라 볼까?'); }
      }
    });
  }).catch(() => closePlayer('인터넷이 연결되어야 동화를 볼 수 있어요.'));
}

function closePlayer(notice) {
  const overlay = document.getElementById('playerOverlay');
  if (!overlay.classList.contains('open')) return;
  overlay.classList.remove('open');
  try { if (ytPlayer) ytPlayer.destroy(); } catch (_) {}
  ytPlayer = null;
  overlay.querySelector('.player-frame').innerHTML = '<div id="ytPlayer"></div>';
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  renderTheater(notice);
}
document.getElementById('playerCloseBtn').onclick = () => closePlayer();

// ===== Reading aloud: speech recognition where it exists, record-and-listen everywhere else =====
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let speechBroken = !SpeechRec;
let recorder = null;
let recordUrl = null;
let playback = null;

function canRecord() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
}

function dropRecording() {
  if (recorder) { recorder.cancelled = true; recorder.stop(); recorder = null; }
  if (playback) { playback.pause(); playback = null; }
  if (recordUrl) { URL.revokeObjectURL(recordUrl); recordUrl = null; }
}

// Resolves to { stop, cancelled }. onDone(url, heardVoice) runs after stop().
async function startRecording(onDone) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mr = new MediaRecorder(stream);
  const chunks = [];
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const analyser = ctx.createAnalyser();
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  let loud = 0;
  const meter = setInterval(() => {
    analyser.getByteTimeDomainData(buf);
    if (buf.some(v => Math.abs(v - 128) > 8)) loud++;
  }, 100);
  const session = { cancelled: false, stop() { if (mr.state !== 'inactive') mr.stop(); } };
  mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  mr.onstop = () => {
    clearInterval(meter);
    stream.getTracks().forEach(t => t.stop());
    ctx.close().catch(() => {});
    if (!session.cancelled) onDone(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType })), loud >= 5);
  };
  mr.start();
  return session;
}

function listenForLine(targetSentence, onDone, onBroken) {
  stopSpeaking();
  const tr = document.getElementById('transcript');
  recognition = new SpeechRec();
  recognition.lang = 'ko-KR';
  recognition.interimResults = false;
  recognition.maxAlternatives = 5;
  isListening = true;
  tr.textContent = '듣고 있어요... 또박또박 읽어 보세요!';
  setWaveMode('listening', '듣고 있어요!');
  setMascotState('listen', '우와, 잘 들을게! 천천히 읽어 줘!');
  recognition.onresult = (ev) => {
    // Use whichever recognition candidate is closest to the sentence
    const { heard, score } = Array.from(ev.results[0])
      .map(alt => ({ heard: alt.transcript, score: similarity(targetSentence, alt.transcript) }))
      .reduce((best, cur) => (cur.score > best.score ? cur : best));
    tr.textContent = `들린 소리: "${heard}" (${Math.round(score * 100)}%)`;
    onDone(score >= 0.65, heard);
  };
  recognition.onerror = (ev) => {
    if (ev.error === 'no-speech' || ev.error === 'aborted') {
      tr.textContent = '소리가 안 들렸어요. 다시 눌러 볼까요?';
      return;
    }
    speechBroken = true;
    onBroken();
  };
  // Some tablets expose the API but never answer: switch to recording
  const active = recognition;
  const silence = setTimeout(() => {
    active.onresult = active.onerror = active.onend = null;
    try { active.abort(); } catch (_) {}
    isListening = false;
    speechBroken = true;
    if (tr.isConnected) { setWaveMode('idle', '마이크를 누르고 읽어요'); tr.textContent = ''; onBroken(); }
  }, 15000);
  recognition.onend = () => {
    clearTimeout(silence);
    isListening = false;
    if (tr.isConnected && !isAdvancing) setWaveMode('idle', '마이크를 누르고 읽어요');
  };
  try { recognition.start(); } catch (_) { isListening = false; speechBroken = true; onBroken(); }
}

function setupReading(task) {
  const $ = id => document.getElementById(id);
  const lines = () => document.querySelectorAll('.line-chip');
  const refresh = () => lines().forEach((el, i) => {
    el.classList.toggle('done', passedLines.has(i));
    el.classList.toggle('active', !passedLines.has(i) && (speechBroken || i === currentLineIdx));
  });
  lines().forEach((chip, i) => { chip.onclick = () => speak(task.sentences[i]); });
  const needed = Math.ceil(task.sentences.length * 0.7);
  const showParentCheck = () => { $('fallbackBox').style.display = 'flex'; };
  const showRecordMode = () => {
    refresh();
    $('micBtn').textContent = '🎤 녹음하며 읽기';
    $('playBtn').style.display = '';
    if (!canRecord()) {
      $('micBtn').style.display = 'none';
      $('playBtn').style.display = 'none';
      $('transcript').textContent = '큰 소리로 읽고, 부모님께 확인받아요.';
      showParentCheck();
    }
  };
  const reset = () => {
    dropRecording();
    if (isListening && recognition) { try { recognition.abort(); } catch (_) {} }
    currentLineIdx = 0;
    passedLines = new Set();
    state.failStreak = 0;
    $('playBtn').disabled = true;
    $('transcript').textContent = '';
    $('feedback').textContent = '';
    $('fallbackBox').style.display = 'none';
    setWaveMode('idle', '마이크를 누르고 읽어요');
    refresh();
    if (speechBroken) showRecordMode();
  };

  const record = async () => {
    if (recorder) { recorder.stop(); recorder = null; return; }
    stopSpeaking();
    dropRecording();
    $('playBtn').disabled = true;
    try {
      const session = await startRecording((url, heardVoice) => {
        recorder = null;
        if (!$('micBtn')) return;
        recordUrl = url;
        $('micBtn').textContent = '🎤 녹음하며 읽기';
        setWaveMode('idle', '내 목소리를 들어 봐요');
        $('playBtn').disabled = false;
        if (!heardVoice) {
          setMascotState('encourage', '소리가 작았어. 조금 더 크게 읽어 볼까?');
          return;
        }
        setMascotState('cheer', '내 목소리를 듣고, 잘 읽었는지 확인해 봐!');
        showParentCheck();
      });
      if (!$('micBtn')) { session.cancelled = true; session.stop(); return; }
      recorder = session;
      $('micBtn').textContent = '⏹ 다 읽었어요';
      setWaveMode('listening', '녹음하고 있어요!');
      setMascotState('listen', '처음부터 끝까지 천천히 읽어 줘!');
    } catch (_) {
      $('transcript').textContent = '마이크를 쓸 수 없어요. 큰 소리로 읽고 부모님께 확인받아요.';
      showParentCheck();
    }
  };

  const recognize = () => {
    if (isListening && recognition) { recognition.stop(); return; }
    listenForLine(task.sentences[currentLineIdx], (ok) => {
      if (ok) {
        passedLines.add(currentLineIdx);
        state.failStreak = 0;
        if (passedLines.size >= needed) { refresh(); nextTask(true); return; }
        do { currentLineIdx = (currentLineIdx + 1) % task.sentences.length; } while (passedLines.has(currentLineIdx));
        refresh();
        setMascotState('cheer', '잘 읽었어! 다음 줄도 읽어 보자.');
        return;
      }
      state.failStreak += 1;
      if (state.failStreak >= 2) {
        showParentCheck();
        setMascotState('encourage', '파란 줄을 눌러 들어 보고 같이 읽어 볼까?');
      } else setMascotState('encourage', '한 번 더 또박또박 읽어 볼까?');
    }, showRecordMode);
  };

  $('micBtn').onclick = () => (speechBroken ? record() : recognize());
  $('playBtn').onclick = () => {
    if (!recordUrl) return;
    stopSpeaking();
    if (playback) playback.pause();
    playback = new Audio(recordUrl);
    playback.play().catch(() => {});
  };
  $('redoBtn').onclick = () => { playSfx('tap'); reset(); };
  $('parentO').onclick = () => nextTask(true);
  if (!speechBroken) $('playBtn').style.display = 'none';
  reset();
}

let guideTimer = null;

function replayStrokeGuide(targetChar) {
  const holder = document.getElementById('strokeGuideLayer');
  if (!holder || !window.KidsVisuals) return;
  holder.innerHTML = window.KidsVisuals.renderStrokeGuideSvg(targetChar);
  const svg = holder.querySelector('.stroke-guide-svg');
  if (svg && !showStrokeGuide) svg.classList.add('hidden');
}

function setupCanvas(targetChar, { memory = false, onPass = () => nextTask(true) } = {}) {
  const canvas = document.getElementById('traceCanvas');
  traceCtx = canvas.getContext('2d');
  // Offscreen ink layer tracks ONLY user strokes regardless of chosen crayon color
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = canvas.width;
  inkCanvas.height = canvas.height;
  const inkCtx = inkCanvas.getContext('2d');
  strokes = 0;
  let traceFails = 0;
  const guideStrokes = window.KidsVisuals.getCharStrokes(targetChar);
  const drawGuide = (ctx, width, color) => {
    ctx.save();
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    guideStrokes.forEach(pts => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    });
    ctx.restore();
  };

  const paintCanvas = () => {
    traceCtx.clearRect(0, 0, canvas.width, canvas.height);
    // Same strokes as the numbered guide, so the letter and the guide always line up
    if (!memory) drawGuide(traceCtx, 24, '#e5e7eb');
    traceCtx.drawImage(inkCanvas, 0, 0);
  };

  const resetInk = () => {
    inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
    inkCtx.lineWidth = 20;
    inkCtx.lineCap = 'round';
    inkCtx.lineJoin = 'round';
    inkCtx.strokeStyle = currentCrayon;
    strokes = 0;
    paintCanvas();
  };
  resetInk();
  document.getElementById('strokeGuideLayer').innerHTML = '';
  let locked = false;
  // Show how to write first; the canvas opens when the finger has finished
  const demonstrate = () => {
    locked = true;
    canvas.classList.add('locked');
    showStrokeGuide = true;
    replayStrokeGuide(targetChar);
    setMascotState('speak', '손가락이 가는 길을 잘 봐!');
    clearTimeout(guideTimer);
    guideTimer = setTimeout(() => {
      locked = false;
      canvas.classList.remove('locked');
      setMascotState('idle', '이제 네 차례야! 1번부터 따라 써 보자.');
    }, window.KidsVisuals.guideSeconds(targetChar) * 1000 + 200);
  };
  canvas.classList.remove('locked');
  if (!memory) demonstrate();

  document.querySelectorAll('.crayon-dot').forEach(dot => {
    dot.onclick = () => {
      playSfx('tap');
      currentCrayon = dot.dataset.color;
      inkCtx.strokeStyle = currentCrayon;
      document.querySelectorAll('.crayon-dot').forEach(d => d.classList.remove('selected'));
      dot.classList.add('selected');
      setMascotState('cheer', `${dot.dataset.name} 크레파스로 예쁘게 써 보자!`);
    };
  });

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    return {
      x: (p.clientX - r.left) * (canvas.width / r.width),
      y: (p.clientY - r.top) * (canvas.height / r.height)
    };
  };
  const down = (e) => {
    e.preventDefault();
    if (locked) return;
    drawing = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const pt = pos(e);
    inkCtx.strokeStyle = currentCrayon;
    inkCtx.beginPath();
    inkCtx.moveTo(pt.x, pt.y);
    inkCtx.lineTo(pt.x + 0.1, pt.y + 0.1);
    inkCtx.stroke();
    paintCanvas();
    strokes++;
    setMascotState('cheer', '좋아좋아! 천천히 따라 써 보자.');
  };
  const move = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const pt = pos(e);
    inkCtx.lineTo(pt.x, pt.y);
    inkCtx.stroke();
    paintCanvas();
  };
  const up = () => { drawing = false; };

  canvas.onpointerdown = down;
  canvas.onpointermove = move;
  canvas.onpointerup = up;
  canvas.onpointercancel = up;

  document.getElementById('clearCanvasBtn').onclick = () => {
    playSfx('tap');
    resetInk();
    setMascotState('idle', '깨끗이 지웠어! 다시 따라 써 보자.');
  };
  if (!memory) {
    document.getElementById('replayStrokeBtn').onclick = () => { playSfx('tap'); resetInk(); demonstrate(); };
    document.getElementById('toggleGuideBtn').onclick = (e) => {
      playSfx('tap');
      showStrokeGuide = !showStrokeGuide;
      const svg = document.getElementById('strokeGuideSvg');
      if (svg) svg.classList.toggle('hidden', !showStrokeGuide);
      e.target.textContent = showStrokeGuide ? '획순 숨기기' : '획순 보이기';
    };
  }
  document.getElementById('checkCanvasBtn').onclick = () => {
    if (memory) {
      // Free handwriting can't be graded fairly, so the child compares with the answer
      if (strokes < 1) { setMascotState('encourage', '기억나는 대로 써 볼까?'); return; }
      canvas.onpointerdown = null;
      drawGuide(traceCtx, 7, 'rgba(85, 142, 172, 0.75)');
      const fb = document.getElementById('feedback');
      fb.innerHTML = '<span>파란 글자와 모양이 같은가요?</span><button type="button" class="ok" id="sameBtn">같아요! ⭐</button><button type="button" id="againBtn">다시 쓸래요</button>';
      document.getElementById('checkCanvasBtn').disabled = true;
      document.getElementById('sameBtn').onclick = () => { fb.innerHTML = ''; onPass(); };
      document.getElementById('againBtn').onclick = () => { fb.innerHTML = ''; setupCanvas(targetChar, { memory, onPass }); document.getElementById('checkCanvasBtn').disabled = false; };
      return;
    }
    const w = inkCanvas.width;
    const h = inkCanvas.height;
    const ink = inkCtx.getImageData(0, 0, w, h).data;
    const hasInk = (x, y) => {
      const px = Math.round(x), py = Math.round(y);
      return px >= 0 && py >= 0 && px < w && py < h && ink[(py * w + px) * 4 + 3] > 40;
    };
    // Is there ink within a finger's width of this point on the guide?
    const nearInk = (x, y) => {
      if (hasInk(x, y)) return true;
      for (let a = 0; a < 8; a++) {
        const dx = Math.cos(a * Math.PI / 4), dy = Math.sin(a * Math.PI / 4);
        if (hasInk(x + dx * 7, y + dy * 7) || hasInk(x + dx * 14, y + dy * 14)) return true;
      }
      return false;
    };
    const coverage = guideStrokes.map(pts => {
      let hit = 0, total = 0;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5));
        for (let k = 0; k <= steps; k++) {
          total++;
          if (nearInk(x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps)) hit++;
        }
      }
      return total ? hit / total : 1;
    });
    // Share of ink far away from the letter (scribbling over the whole page)
    const zone = document.createElement('canvas');
    zone.width = w;
    zone.height = h;
    const zoneCtx = zone.getContext('2d');
    drawGuide(zoneCtx, 72, '#000');
    const near = zoneCtx.getImageData(0, 0, w, h).data;
    let painted = 0, stray = 0;
    for (let i = 3; i < ink.length; i += 4) {
      if (ink[i] > 40) {
        painted++;
        if (near[i] < 40) stray++;
      }
    }
    // Ease off after repeated tries so the child never gets stuck
    const needed = traceFails >= 2 ? 0.35 : 0.6;
    const missing = coverage.findIndex(c => c < needed);
    const tooMessy = painted > 0 && stray / painted > (traceFails >= 2 ? 0.55 : 0.35);
    if (strokes >= 1 && missing === -1 && !tooMessy) {
      onPass();
      return;
    }
    traceFails++;
    playSfx('try');
    const msg = strokes < 1 ? '손가락으로 회색 글자를 따라 써 볼까?'
      : missing !== -1 ? `${missing + 1}번 선을 한 번 더 따라 써 볼까?`
      : '지우고 회색 글자 위에만 써 볼까?';
    setMascotState('encourage', msg);
    document.getElementById('feedback').innerHTML = `<span style="color:#8f631f">${msg}</span>`;
  };
}

function getDefaultMascotMessage(task) {
  if (task.type === 'read_text') return '줄을 누르면 소리를 들을 수 있어!';
  if (task.type === 'trace_word') return task.memory ? '잘 듣고, 들리는 낱말을 써 보자!' : '파란 숫자 순서대로 따라 써 보자!';
  if (task.passage) return '글을 다시 읽으면 답을 찾을 수 있어!';
  if (task.subject === '상식퀴즈') return '알고 있니? 몰라도 괜찮아, 찍어 봐!';
  if (task.subject === '한글') return '천천히 읽어 보면 알 수 있어!';
  if (task.visualCard === 'clock') return '짧은바늘은 시, 긴바늘은 분이에요!';
  if (task.subject === '마음·학교') return '그림을 보며 멋진 선택을 해 보자!';
  return '그림을 하나씩 세어 보면 쉬워요!';
}

function render() {
  clearTimeout(advanceTimer);
  clearTimeout(guideTimer);
  renderTopbar();
  stopSpeaking();
  dropRecording();
  if (isListening && recognition) {
    try { recognition.stop(); } catch (_) {}
  }
  isListening = false;
  isAdvancing = false;

  if (!section) { renderHome(); return; }
  const { tasks, task, safeIdx } = getCurrentTask();
  const card = document.getElementById('taskCard');
  currentLineIdx = 0;
  passedLines = new Set();

  const themeCls = task.type === 'trace_word' ? 'theme-trace'
    : { hangul: 'theme-read', math: 'theme-math', mind: 'theme-emotion', quiz: 'theme-quiz' }[section];
  const subjectIcon = task.type === 'trace_word' ? '🖍️' : SECTIONS.find(x => x.id === section).icon;
  card.className = `card ${themeCls}`;

  const stepDots = `<div class="step-dots" aria-label="오늘 미션 진행">${tasks.map((_, i) =>
    `<span class="s-dot ${i < safeIdx ? 'done' : i === safeIdx ? 'now' : ''}"></span>`
  ).join('')}</div>`;

  const buddy = window.KidsVisuals.renderMascot('idle', getDefaultMascotMessage(task));
  let paneA = `<div class="scene-box">${window.KidsVisuals.getSceneVisualHtml(task)}</div>`;
  let paneB = '';

  if (task.type === 'choice') {
    paneB = `
      <h2 class="prompt">${esc(task.prompt)}</h2>
      <div class="row tools">
        <button id="ttsBtn" class="sky" type="button">🔊 문제 듣기</button>
        ${section === 'math' ? '<button id="conceptBtn" type="button">💡 개념 보기</button>' : ''}
      </div>
      <div class="choices ${task.choices.some(c => c.length > 9) ? 'wide' : ''}">
        ${task.choices.map((c, idx) => `
          <button class="choice-btn" type="button" data-ans="${esc(c)}">
            <span class="choice-num">${idx + 1}</span>
            <span>${esc(c)}</span>
          </button>
        `).join('')}
      </div>
    `;
  } else if (task.type === 'read_text') {
    paneA = `
      <div class="read-box" id="linesBox">
        ${task.sentences.map((s, i) => `
          <div class="line-chip" data-i="${i}" role="button" tabindex="0" aria-label="문장 듣기: ${esc(s)}">
            <span>${esc(s)}</span>
            <span class="line-chip-icon">🔊</span>
          </div>
        `).join('')}
      </div>
    `;
    paneB = `
      <h2 class="prompt">소리 내어 읽어 보세요</h2>
      <div class="button-grid">
        <button class="sky" id="ttsBtn" type="button">🔊 먼저 들어 보기</button>
        <button class="primary" id="micBtn" type="button">🎤 발음하기</button>
        <button id="playBtn" type="button" disabled>🎧 내 목소리 듣기</button>
        <button id="redoBtn" type="button">🔁 다시 하기</button>
      </div>
      ${window.KidsVisuals.renderWaveform('idle')}
      <div class="transcript" id="transcript"></div>
      <div class="row" id="fallbackBox" style="display:none;">
        <button class="ok" id="parentO" type="button">잘 읽었어요! ⭐</button>
      </div>
    `;
  } else if (task.type === 'trace_word') {
    const palette = CRAYON_COLORS.map(c => `
      <button type="button" class="crayon-dot ${currentCrayon === c.hex ? 'selected' : ''}"
              data-color="${c.hex}" data-name="${c.name}" style="background:${c.hex}"
              aria-label="${c.name} 크레파스" title="${c.name}"></button>
    `).join('');
    paneA = `
      <div class="trace-stage">
        <div class="trace-grid" aria-hidden="true"></div>
        <canvas id="traceCanvas" width="300" height="300"></canvas>
        <div id="strokeGuideLayer"></div>
      </div>
    `;
    paneB = `
      <h2 class="prompt">${task.memory ? '받아쓰기! 잘 듣고 써 보세요' : `'${esc(task.target)}' 따라 써 보세요`}</h2>
      <div class="word-row">
        ${[...task.target].map((ch, i) => `<span class="word-cell" data-i="${i}">${esc(ch)}</span>`).join('')}
      </div>
      <div class="crayon-palette" aria-label="크레파스 색상 선택">${palette}</div>
      <div class="button-grid">
        <button class="sky" id="ttsBtn" type="button">${task.memory ? '🔊 다시 듣기' : '🔊 듣기'}</button>
        <button id="clearCanvasBtn" type="button">🔁 다시 쓰기</button>
        ${task.memory ? '' : `<button id="replayStrokeBtn" type="button">👆 쓰는 법 보기</button>
        <button id="toggleGuideBtn" type="button">획순 숨기기</button>`}
        <button class="primary full" id="checkCanvasBtn" type="button">다 썼어요! ⭐</button>
      </div>
    `;
  }

  card.innerHTML = `
    <div class="card-meta">
      <button type="button" class="home-btn" id="homeBtn">🏠 처음으로</button>
      <span class="subject-tag">${subjectIcon} ${esc(task.subject)} · ${safeIdx + 1}/${tasks.length}</span>
      ${stepDots}
    </div>
    <div class="panes task-${task.type}">
      <div class="pane-a">${paneA}</div>
      <div class="pane-b">${buddy}${paneB}<div class="feedback" id="feedback"></div></div>
    </div>`;
  delete card.dataset.missed;

  document.getElementById('homeBtn').onclick = () => { playSfx('tap'); goHome(); };
  const conceptBtn = document.getElementById('conceptBtn');
  if (conceptBtn) conceptBtn.onclick = () => { if (!isAdvancing) renderConcept(0, true); };
  const ttsBtn = document.getElementById('ttsBtn');
  if (ttsBtn) {
    ttsBtn.onclick = () => speak(task.type === 'read_text' ? task.sentences.join(' ') : task.type === 'trace_word' ? task.target : task.prompt);
  }

  if (task.type === 'choice') {
    card.querySelectorAll('.choice-btn').forEach(btn => {
      btn.onclick = () => {
        if (isAdvancing) return;
        const picked = btn.dataset.ans;
        if (picked === task.answer) {
          btn.classList.add('picked-ok');
          nextTask(true);
        } else {
          btn.classList.add('picked-bad');
          btn.disabled = true;
          // One more try when there are still at least two answers left
          if (!card.dataset.missed && task.choices.length > 2) {
            card.dataset.missed = '1';
            playSfx('try');
            setMascotState('encourage', section === 'math' ? '한 번 더 생각해 볼까? 개념을 다시 봐도 좋아!' : '한 번 더 생각해 볼까?');
            document.getElementById('feedback').innerHTML = '<span style="color:#8f631f">아쉬워요! 다시 골라 볼까요?</span>';
            return;
          }
          card.querySelectorAll('.choice-btn').forEach(b => {
            if (b.dataset.ans === task.answer) b.classList.add('picked-ok');
          });
          nextTask(false, task.explain || `정답은 ${task.answer}예요.`);
        }
      };
    });
  } else if (task.type === 'read_text') {
    setupReading(task);
  } else if (task.type === 'trace_word') {
    const chars = [...task.target];
    const startChar = (i) => {
      card.querySelectorAll('.word-cell').forEach((el, k) => {
        el.classList.toggle('now', k === i);
        el.classList.toggle('done', k < i);
        // From memory: letters stay hidden until each one is written
        el.textContent = task.memory && k >= i ? '?' : chars[k];
      });
      setupCanvas(chars[i], {
        memory: task.memory,
        onPass: () => {
          if (i + 1 >= chars.length) {
            card.querySelectorAll('.word-cell').forEach((el, k) => { el.textContent = chars[k]; el.classList.add('done'); });
            nextTask(true);
            return;
          }
          playSfx('ok');
          document.getElementById('feedback').innerHTML = '';
          startChar(i + 1);
          document.getElementById('checkCanvasBtn').disabled = false;
          setMascotState('cheer', '잘 썼어! 다음 글자도 써 보자.');
        }
      });
    };
    startChar(0);
    if (task.memory) {
      const cells = card.querySelectorAll('.word-cell');
      const dictate = () => {
        if (canSpeak()) { speak(task.target); return; }
        // No Korean voice on this device: flash the word instead of saying it
        cells.forEach((el, k) => { el.dataset.was = el.textContent; el.textContent = chars[k]; });
        setTimeout(() => cells.forEach(el => { if (el.textContent !== el.dataset.was) el.textContent = el.dataset.was; }), 2500);
      };
      if (!canSpeak()) {
        ttsBtn.textContent = '👀 다시 보기';
        card.querySelector('.prompt').textContent = '잘 보고 외워서 써 보세요';
      }
      ttsBtn.onclick = dictate;
      dictate();
    }
  }
}

async function init() {
  try {
    const load = async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    };
    let names;
    [schedule, stories, names] = await Promise.all([
      load('./data/curriculum.json'), load('./data/stories.json'), load('./data/voice.json').catch(() => [])
    ]);
    voiceFiles = new Set(names);
  } catch (err) {
    document.getElementById('taskCard').innerHTML =
      `<p style="color:#b91c1c;font-weight:700;">학습 데이터를 불러오지 못했어요. 새로고침해 주세요.</p>`;
    return;
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  render();
}

function populateVoiceSelect() {
  const sel = document.getElementById('voiceSelect');
  if (!sel) return;
  const voices = loadKoreanVoices();
  if (!voices.length) {
    sel.innerHTML = `<option value="">기기 기본 한국어 음성</option>`;
    return;
  }
  const active = getSelectedKoreanVoice();
  sel.innerHTML = voices.map(v => {
    const tag = v.localService ? '기기' : '고음질';
    const selected = active && active.name === v.name ? 'selected' : '';
    return `<option value="${esc(v.name)}" ${selected}>${esc(v.name)} (${tag})</option>`;
  }).join('');
}

document.getElementById('sfxToggleBtn').onclick = () => {
  state.sfxEnabled = state.sfxEnabled === false ? true : false;
  saveState();
  renderTopbar();
  if (state.sfxEnabled) playSfx('tap');
};
const pinModal = document.getElementById('pinModal');
const pinInput = document.getElementById('pinInput');
// Own number keys: the kiosk app may never show the tablet's keyboard
pinInput.inputMode = 'none';
const pinPad = document.createElement('div');
pinPad.className = 'pin-pad';
pinPad.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']
  .map(k => k ? `<button type="button" data-key="${k}"${k === '⌫' ? ' aria-label="한 글자 지우기"' : ''}>${k}</button>` : '<span></span>').join('');
pinInput.after(pinPad);
pinPad.onclick = (e) => {
  const key = e.target.dataset.key;
  if (!key) return;
  document.getElementById('pinMsg').textContent = '';
  pinInput.value = key === '⌫' ? pinInput.value.slice(0, -1) : (pinInput.value + key).slice(0, 8);
};
document.getElementById('parentBtn').onclick = () => {
  pinInput.value = '';
  document.getElementById('pinMsg').textContent = '';
  pinModal.classList.add('open');
  pinInput.focus();
};
document.getElementById('pinCancel').onclick = () => pinModal.classList.remove('open');
document.getElementById('pinForm').onsubmit = (e) => {
  e.preventDefault();
  if (pinInput.value !== PARENT_PIN) {
    document.getElementById('pinMsg').textContent = '비밀번호가 달라요.';
    pinInput.value = '';
    return;
  }
  pinModal.classList.remove('open');
  openParentModal();
};
// Second tap within a few seconds confirms (kiosk browsers may block confirm())
function confirmTap(btn, question, action) {
  const label = btn.textContent;
  let timer = null;
  const disarm = () => { clearTimeout(timer); timer = null; btn.textContent = label; };
  btn.onclick = () => {
    if (timer) { disarm(); action(); return; }
    btn.textContent = question;
    timer = setTimeout(disarm, 4000);
  };
  return disarm;
}

function daysWithRecord() {
  return schedule.days.filter(d => (state.done[d.day] || []).length || state.completedDays.includes(d.day));
}

function clearDay(n) {
  delete state.done[n];
  state.completedDays = state.completedDays.filter(d => d !== n);
  state.wrongLog = state.wrongLog.filter(x => x.day !== n);
  if (state.today) state.today.days = state.today.days.filter(d => d !== n);
  // Go back so the cleared day is studied again
  state.dayIndex = Math.min(state.dayIndex, schedule.days.findIndex(d => d.day === n));
  saveState();
  goHome();
}

function renderParentRecords() {
  const days = daysWithRecord();
  const sel = document.getElementById('clearDaySelect');
  sel.innerHTML = days.map(d => {
    const n = SECTIONS.reduce((sum, x) => sum + sectionProgress(d, x.id).n, 0);
    return `<option value="${d.day}">Day ${d.day} · ${state.completedDays.includes(d.day) ? '완료' : '하는 중'} (${n}문제)</option>`;
  }).reverse().join('') || '<option value="">아직 기록이 없어요</option>';
  document.getElementById('clearDayBtn').disabled = !days.length;
  document.getElementById('statsText').textContent =
    `완료 일차: ${state.completedDays.length}일 / ${schedule.days.length}일 · 누적 별: ${state.stars}개 · 오답 기록: ${state.wrongLog.length}건`;
}

function openParentModal() {
  document.getElementById('hardWriteToggle').checked = !!state.disableHardWriting;
  populateVoiceSelect();
  const rateInput = document.getElementById('voiceRateInput');
  const rateVal = document.getElementById('voiceRateValue');
  if (rateInput) rateInput.value = String(state.voiceRate || 0.95);
  if (rateVal) rateVal.textContent = `${(Number(state.voiceRate) || 0.95).toFixed(2)}x`;
  renderParentRecords();
  document.getElementById('parentModal').classList.add('open');
}
document.getElementById('voiceSelect').onchange = (e) => {
  state.voiceName = e.target.value;
  saveState();
};
document.getElementById('voiceRateInput').oninput = (e) => {
  state.voiceRate = Number(e.target.value);
  document.getElementById('voiceRateValue').textContent = `${state.voiceRate.toFixed(2)}x`;
  saveState();
};
document.getElementById('testVoiceBtn').onclick = () => {
  speak('안녕하세요! 오늘도 신나게 입학 준비 미션을 시작해 볼까요?');
};
document.getElementById('closeModalBtn').onclick = () => document.getElementById('parentModal').classList.remove('open');
document.getElementById('hardWriteToggle').onchange = (e) => {
  state.disableHardWriting = e.target.checked;
  saveState();
  goHome();
};
// The tablet stays on overnight: refresh the home screen when it is looked at again
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && schedule && document.querySelector('.home-card')) render();
});
document.getElementById('daySelect').onchange = (e) => {
  state.dayIndex = Number(e.target.value);
  saveState();
  goHome();
};
document.getElementById('exportBtn').onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kids-study-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
confirmTap(document.getElementById('resetBtn'), '정말 모두 지울까요? 한 번 더 누르기', () => {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
});
const keepDay = confirmTap(document.getElementById('clearDayBtn'), '정말 지울까요? 한 번 더', () => {
  const n = Number(document.getElementById('clearDaySelect').value);
  if (n) { clearDay(n); renderParentRecords(); }
});
document.getElementById('clearDaySelect').onchange = keepDay; // another day needs its own confirmation

// ===== Fit every screen to the tablet: no scrolling, any size or orientation =====
const stage = document.getElementById('stage');
const taskCard = document.getElementById('taskCard');

function fitCard(full = true) {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  if (!W || !H) return;
  const fits = (scale) => {
    taskCard.style.width = `${W / scale}px`;
    taskCard.style.minHeight = '0';
    return taskCard.offsetHeight * scale <= H + 0.5 && taskCard.scrollWidth <= taskCard.clientWidth + 1;
  };
  let scale = full ? 1.5 : Number(taskCard.dataset.scale) || 1.5;
  while (scale > 0.4 && !fits(scale)) scale = Math.round((scale - 0.05) * 100) / 100;
  taskCard.dataset.scale = scale;
  taskCard.style.minHeight = `${H / scale}px`;
  taskCard.style.transform = `scale(${scale})`;
}

let fitQueued = 0; // 1 = shrink only if needed, 2 = measure from scratch
function queueFit(level) {
  if (!fitQueued) requestAnimationFrame(() => { const full = fitQueued === 2; fitQueued = 0; fitCard(full); });
  fitQueued = Math.max(fitQueued, level);
}
new MutationObserver((records) => {
  const inner = records.filter(r => !(r.type === 'attributes' && r.target === taskCard));
  if (inner.length) queueFit(inner.some(r => r.type === 'childList' && r.target === taskCard) ? 2 : 1);
}).observe(taskCard, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style'] });
window.addEventListener('resize', () => queueFit(2));
if (document.fonts) {
  document.fonts.ready.then(() => queueFit(2));
  if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => queueFit(2));
}
document.addEventListener('contextmenu', e => e.preventDefault());

init();
