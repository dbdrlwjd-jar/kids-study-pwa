const STORAGE_KEY = 'kids_study_pwa_state_v1';
const PARENT_PIN = '1234';

let schedule = null;
let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || {
  dayIndex: 0,
  taskIndex: 0,
  stars: 0,
  completedDays: [],
  wrongLog: [],
  failStreak: 0,
  disableHardWriting: false,
  voiceName: '',
  voiceRate: 0.95,
  sfxEnabled: true
};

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

function speak(text, opts = {}) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const clean = cleanTextForTts(text);
  if (!clean) return;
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

function getCurrentTask() {
  const day = getCurrentDay();
  let tasks = day.tasks;
  if (state.disableHardWriting) {
    tasks = tasks.filter(t => !(t.type === 'trace_canvas' && t.writingMode !== 'light'));
  }
  if (!tasks.length) tasks = day.tasks;
  const safeIdx = state.taskIndex % tasks.length;
  return { day, tasks, task: tasks[safeIdx], safeIdx };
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

function showDayCompleteModal(day, bonusStars, isNewComplete) {
  playSfx('win');
  launchConfetti(48);
  document.getElementById('celebrateTitle').textContent =
    day.day === schedule.days.length ? '40일 완주! 입학을 축하해!' : `Day ${day.day} 미션 완료!`;
  document.getElementById('celebrateDesc').textContent = isNewComplete
    ? `정말 대단해요! 보너스 별 +${bonusStars}개를 받았어요.`
    : `복습까지 멋지게 끝냈어요! 계속 잘하고 있어요.`;
  document.getElementById('celebrateStars').textContent = '⭐'.repeat(Math.min(5, Math.ceil(bonusStars / 2)));
  const modal = document.getElementById('celebrateModal');
  modal.classList.add('open');
  document.getElementById('celebrateNextBtn').onclick = () => {
    modal.classList.remove('open');
    state.taskIndex = 0;
    state.dayIndex = (state.dayIndex + 1) % schedule.days.length;
    state.failStreak = 0;
    isAdvancing = false;
    saveState();
    render();
  };
}

function nextTask(correct, reason) {
  if (isAdvancing) return;
  isAdvancing = true;

  const { day, tasks, task } = getCurrentTask();
  const fb = document.getElementById('feedback');
  document.querySelectorAll('.choice-btn, #checkCanvasBtn, #parentO, #parentX').forEach(b => b.disabled = true);

  if (correct) {
    state.stars += 1;
    state.failStreak = 0;
    playSfx('ok');
    fb.innerHTML = `<span style="color:#059669">정답이에요! 별 +1 ⭐</span>`;
    setMascotState('cheer', '우와! 정말 멋지게 해냈어!');
    launchConfetti(22);
    speak('정답이에요!');
  } else {
    state.failStreak += 1;
    state.wrongLog.push({ day: day.day, id: task.id, reason: reason || '재도전' });
    playSfx('try');
    fb.innerHTML = `<span style="color:#d97706">${esc(reason || '다시 해볼까요?')}</span>`;
    setMascotState('encourage', '괜찮아! 다음에 꼭 맞힐 수 있어.');
    speak(reason || '다시 해볼까요?');
  }
  saveState();
  renderTopbar();

  setTimeout(() => {
    const nextIdx = state.taskIndex + 1;
    if (nextIdx >= tasks.length) {
      const isNew = !state.completedDays.includes(day.day);
      const bonus = day.rewardStars || 3;
      if (isNew) {
        state.completedDays.push(day.day);
        state.stars += bonus;
      }
      saveState();
      renderTopbar();
      showDayCompleteModal(day, bonus, isNew);
      return;
    }
    state.taskIndex = nextIdx;
    state.failStreak = 0;
    isAdvancing = false;
    saveState();
    render();
  }, correct ? 1600 : Math.max(3000, 1500 + (reason || '').length * 150)); // leave time to hear the explanation
}

function startSpeechForLine(targetSentence, onDone) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const tr = document.getElementById('transcript');
  if (!SR) {
    tr.textContent = '이 브라우저는 음성 인식을 지원하지 않아요. 아래 [부모님 확인 O/X]를 눌러주세요.';
    document.getElementById('fallbackBox').style.display = 'flex';
    setWaveMode('idle', '부모님 확인으로 완료할 수 있어요');
    return;
  }
  if (isListening && recognition) {
    recognition.stop();
    return;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  recognition = new SR();
  recognition.lang = 'ko-KR';
  recognition.interimResults = false;
  recognition.maxAlternatives = 5;
  isListening = true;
  tr.textContent = '듣고 있어요... 크게 또박또박 읽어보세요!';
  setWaveMode('listening', '듣고 있어요! 큰 목소리로 읽어 봐요');
  setMascotState('listen', '우와, 잘 들을게! 천천히 읽어 줘!');

  recognition.onresult = (ev) => {
    // Use whichever recognition candidate is closest to the sentence
    const { heard, score } = Array.from(ev.results[0])
      .map(alt => ({ heard: alt.transcript, score: similarity(targetSentence, alt.transcript) }))
      .reduce((best, cur) => (cur.score > best.score ? cur : best));
    tr.textContent = `들린 소리: "${heard}" (일치도 ${Math.round(score * 100)}%)`;
    onDone(score >= 0.65, heard);
  };
  recognition.onerror = () => {
    tr.textContent = '음성 인식에 문제가 생겼어요. 다시 누르거나 [부모님 확인 O/X]를 써주세요.';
    document.getElementById('fallbackBox').style.display = 'flex';
    setWaveMode('idle', '다시 누르거나 부모님 확인을 써주세요');
    setMascotState('encourage', '괜찮아! 다시 한 번 눌러 보자.');
  };
  recognition.onend = () => {
    isListening = false;
    if (!isAdvancing) setWaveMode('idle', '마이크를 누르면 파형이 움직여요');
  };
  recognition.start();
}

function replayStrokeGuide(targetChar) {
  const holder = document.getElementById('strokeGuideLayer');
  if (!holder || !window.KidsVisuals) return;
  holder.innerHTML = window.KidsVisuals.renderStrokeGuideSvg(targetChar);
  const svg = holder.querySelector('.stroke-guide-svg');
  if (svg && !showStrokeGuide) svg.classList.add('hidden');
}

function setupCanvas(targetChar) {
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
    drawGuide(traceCtx, 24, '#e5e7eb');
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
  replayStrokeGuide(targetChar);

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
  document.getElementById('replayStrokeBtn').onclick = () => {
    playSfx('tap');
    showStrokeGuide = true;
    document.getElementById('toggleGuideBtn').textContent = '획순 숨기기';
    replayStrokeGuide(targetChar);
    setMascotState('speak', '파란 번호 순서대로 써 보면 쉬워요!');
  };
  document.getElementById('toggleGuideBtn').onclick = (e) => {
    playSfx('tap');
    showStrokeGuide = !showStrokeGuide;
    const svg = document.getElementById('strokeGuideSvg');
    if (svg) svg.classList.toggle('hidden', !showStrokeGuide);
    e.target.textContent = showStrokeGuide ? '획순 숨기기' : '획순 보이기';
  };
  document.getElementById('checkCanvasBtn').onclick = () => {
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
      nextTask(true);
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
  if (task.type === 'read_text') return '파란 줄을 눌러 먼저 들어봐도 좋아!';
  if (task.type === 'trace_canvas') return '파란 숫자 순서대로 따라 써 보자!';
  if (task.visualCard === 'clock') return '짧은바늘은 시, 긴바늘은 분이에요!';
  if (task.subject === '감정·교우' || task.subject === '학교생활') return '그림을 보며 멋진 선택을 해 보자!';
  return '그림을 하나씩 세어 보면 쉬워요!';
}

function render() {
  renderTopbar();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (isListening && recognition) {
    try { recognition.stop(); } catch (_) {}
  }
  isListening = false;
  isAdvancing = false;

  const { tasks, task, safeIdx } = getCurrentTask();
  const card = document.getElementById('taskCard');
  currentLineIdx = 0;
  passedLines = new Set();

  // Highlight matching watercolor guide card above
  const gRead = document.getElementById('guideCardRead');
  const gTrace = document.getElementById('guideCardTrace');
  const gStar = document.getElementById('guideCardStar');
  if (gRead && gTrace && gStar) {
    gRead.classList.toggle('active', task.type === 'read_text');
    gTrace.classList.toggle('active', task.type === 'trace_canvas');
    gStar.classList.toggle('active', task.type === 'choice');
  }

  let themeCls = 'theme-math';
  let subjectIcon = '🔢';
  if (task.type === 'read_text') { themeCls = 'theme-read'; subjectIcon = '📖'; }
  else if (task.type === 'trace_canvas') { themeCls = 'theme-trace'; subjectIcon = '🖍️'; }
  else if (task.subject === '감정·교우' || task.subject === '학교생활') { themeCls = 'theme-emotion'; subjectIcon = '💕'; }
  card.className = `card ${themeCls}`;

  const writingPill = task.type === 'trace_canvas'
    ? `<span class="mode-pill ${task.writingMode === 'light' ? 'light' : 'normal'}">${task.writingMode === 'light' ? '쉬운 쓰기' : '받침 도전'}</span>`
    : '';

  const stepDots = `<div class="step-dots" aria-label="오늘 미션 진행">${tasks.map((_, i) =>
    `<span class="s-dot ${i < safeIdx ? 'done' : i === safeIdx ? 'now' : ''}"></span>`
  ).join('')}</div>`;

  let bodyHtml = `
    <div class="card-meta">
      <span class="subject-tag">${subjectIcon} ${esc(task.subject)} · ${safeIdx + 1}/${tasks.length}</span>
      ${stepDots}
      ${writingPill}
    </div>
    ${window.KidsVisuals.renderMascot('idle', getDefaultMascotMessage(task))}
    ${task.type === 'trace_canvas' ? '' : `<div class="scene-box">
      ${window.KidsVisuals.getSceneVisualHtml(task)}
    </div>`}
  `;

  if (task.type === 'choice') {
    bodyHtml += `
      <h2 class="prompt">${esc(task.prompt)}</h2>
      <div class="row" style="margin-top:0;justify-content:flex-start;">
        <button id="ttsBtn" class="sky" type="button">🔊 문제 읽어주기</button>
      </div>
      <div class="choices">
        ${task.choices.map((c, idx) => `
          <button class="choice-btn" type="button" data-ans="${esc(c)}">
            <span class="choice-num">${idx + 1}</span>
            <span>${esc(c)}</span>
          </button>
        `).join('')}
      </div>
    `;
  } else if (task.type === 'read_text') {
    bodyHtml += `
      <h2 class="prompt">소리 내어 읽어보세요 (${task.mode === 'paragraph' ? '문단 읽기' : '문장 읽기'})</h2>
      <div class="read-box" id="linesBox">
        ${task.sentences.map((s, i) => `
          <div class="line-chip ${i === 0 ? 'active' : ''}" data-i="${i}" role="button" tabindex="0" aria-label="문장 듣기: ${esc(s)}">
            <span>${esc(s)}</span>
            <span class="line-chip-icon">🔊</span>
          </div>
        `).join('')}
      </div>
      <div class="row">
        <button class="primary" id="micBtn" type="button">🎤 마이크 누르고 읽기</button>
        <button class="sky" id="ttsBtn" type="button">🔊 전체 들어보기</button>
      </div>
      ${window.KidsVisuals.renderWaveform('idle')}
      <div class="transcript" id="transcript"></div>
      <div class="row" id="fallbackBox" style="display:none;">
        <button class="ok" id="parentO" type="button">부모님 확인: 잘 읽었어요 (O)</button>
        <button id="parentX" type="button">다시 도전 (X)</button>
      </div>
    `;
  } else if (task.type === 'trace_canvas') {
    const dots = CRAYON_COLORS.map(c => `
      <button type="button" class="crayon-dot ${currentCrayon === c.hex ? 'selected' : ''}"
              data-color="${c.hex}" data-name="${c.name}" style="background:${c.hex}"
              aria-label="${c.name} 크레파스" title="${c.name}"></button>
    `).join('');
    bodyHtml += `
      <h2 class="prompt">'${esc(task.target)}' 글자를 손가락으로 따라 써보세요</h2>
      ${task.hintWord ? `<p class="hint-word">연관 낱말 · ${esc(task.hintWord)}</p>` : ''}
      <div class="canvas-wrap">
        <div class="crayon-palette" aria-label="크레파스 색상 선택">${dots}</div>
        <div class="trace-stage">
          <div class="trace-grid" aria-hidden="true"></div>
          <canvas id="traceCanvas" width="300" height="300"></canvas>
          <div id="strokeGuideLayer"></div>
        </div>
        <div class="row">
          <button class="sky" id="replayStrokeBtn" type="button">▶ 획순 보기</button>
          <button id="toggleGuideBtn" type="button">${showStrokeGuide ? '획순 숨기기' : '획순 보이기'}</button>
          <button id="clearCanvasBtn" type="button">지우기</button>
          <button class="primary" id="checkCanvasBtn" type="button">다 썼어요! ⭐</button>
        </div>
      </div>
    `;
  }

  bodyHtml += `<div class="feedback" id="feedback"></div>`;
  card.innerHTML = bodyHtml;

  const ttsBtn = document.getElementById('ttsBtn');
  if (ttsBtn) {
    ttsBtn.onclick = () => speak(task.type === 'read_text' ? task.sentences.join(' ') : task.prompt);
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
          card.querySelectorAll('.choice-btn').forEach(b => {
            if (b.dataset.ans === task.answer) b.classList.add('picked-ok');
          });
          nextTask(false, task.explain || `정답은 ${task.answer}예요.`);
        }
      };
    });
  } else if (task.type === 'read_text') {
    const refreshLines = () => {
      document.querySelectorAll('.line-chip').forEach((el, i) => {
        el.classList.remove('active', 'done');
        if (passedLines.has(i)) el.classList.add('done');
        else if (i === currentLineIdx) el.classList.add('active');
      });
    };
    document.querySelectorAll('.line-chip').forEach((chip, i) => {
      chip.onclick = () => speak(task.sentences[i]);
    });
    const ratioNeeded = task.mode === 'paragraph' ? Math.max(0.7, task.passRatio || 0.7) : (task.threshold || 0.65);
    document.getElementById('micBtn').onclick = () => {
      const target = task.sentences[currentLineIdx];
      startSpeechForLine(target, (ok) => {
        if (ok) {
          passedLines.add(currentLineIdx);
          state.failStreak = 0;
          document.querySelectorAll('.line-chip').forEach(el => el.classList.remove('hint-pulse'));
          if (passedLines.size >= Math.ceil(task.sentences.length * ratioNeeded)) {
            nextTask(true);
          } else {
            currentLineIdx = (currentLineIdx + 1) % task.sentences.length;
            refreshLines();
            setMascotState('cheer', '잘 읽었어! 다음 줄도 읽어 보자.');
            document.getElementById('feedback').innerHTML = `<span style="color:#3d7553">좋아요! 다음 줄도 읽어볼까요?</span>`;
          }
        } else {
          state.failStreak += 1;
          if (state.failStreak >= 2) {
            const activeChip = document.querySelector(`.line-chip[data-i="${currentLineIdx}"]`);
            if (activeChip) activeChip.classList.add('hint-pulse');
            document.getElementById('fallbackBox').style.display = 'flex';
            setMascotState('encourage', '아빠·엄마랑 같이 읽어 볼까요? 파란 줄을 눌러 들어봐도 좋아요!');
          } else {
            setMascotState('encourage', '한 번 더 또박또박 읽어 볼까?');
          }
          document.getElementById('feedback').innerHTML = `<span style="color:#8f631f">한 번 더 또박또박 읽어볼까요?</span>`;
        }
      });
    };
    document.getElementById('parentO').onclick = () => nextTask(true);
    document.getElementById('parentX').onclick = () => {
      state.failStreak = 0;
      document.getElementById('fallbackBox').style.display = 'none';
      document.getElementById('transcript').textContent = '';
      document.getElementById('feedback').textContent = '';
      setMascotState('encourage', '좋아, 마이크를 누르고 다시 읽어 보자!');
    };
  } else if (task.type === 'trace_canvas') {
    setupCanvas(task.target);
  }
}

async function init() {
  try {
    const res = await fetch('./data/schedule-40d.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    schedule = await res.json();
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
document.getElementById('parentBtn').onclick = () => {
  const pin = prompt('학부모 PIN을 입력하세요 (기본 1234)');
  if (pin !== PARENT_PIN) return;
  document.getElementById('hardWriteToggle').checked = !!state.disableHardWriting;
  populateVoiceSelect();
  const rateInput = document.getElementById('voiceRateInput');
  const rateVal = document.getElementById('voiceRateValue');
  if (rateInput) rateInput.value = String(state.voiceRate || 0.95);
  if (rateVal) rateVal.textContent = `${(Number(state.voiceRate) || 0.95).toFixed(2)}x`;
  document.getElementById('statsText').textContent =
    `완료 일차: ${state.completedDays.length}일 / ${schedule.days.length}일 · 누적 별: ${state.stars}개 · 오답 기록: ${state.wrongLog.length}건`;
  document.getElementById('parentModal').classList.add('open');
};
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
  state.taskIndex = 0;
  saveState();
  render();
};
document.getElementById('daySelect').onchange = (e) => {
  state.dayIndex = Number(e.target.value);
  state.taskIndex = 0;
  saveState();
  render();
};
document.getElementById('exportBtn').onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kids-study-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
document.getElementById('resetBtn').onclick = () => {
  if (!confirm('진도와 별 기록을 초기화할까요?')) return;
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
};

init();
