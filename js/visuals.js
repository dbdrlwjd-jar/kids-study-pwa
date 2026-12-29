/* Visual components: Mascot (bear/bunny), Voice Waveform, Emotion/School/Math/Clock SVG cards, and Hangul Stroke-Order Guide */

window.KidsVisuals = (() => {
  // ===== 1. Study Buddy Mascot (Watercolor Bear & Bunny!) =====
  function renderMascot(mood = 'idle', speech = '') {
    let imgSrc = './images/mascot-bear.png';
    let altText = '응원하는 곰돌이';
    if (mood === 'cheer') {
      imgSrc = './images/mascot-cheer.png';
      altText = '별을 받으며 기뻐하는 곰돌이';
    } else if (mood === 'listen') {
      imgSrc = './images/mascot-bunny.png';
      altText = '귀 기울여 듣는 토끼';
    }
    return `
      <div class="mascot-bar mood-${mood}" id="mascotBar">
        <div class="mascot-avatar">
          <img src="${imgSrc}" alt="${altText}" />
        </div>
        <div class="mascot-bubble" id="mascotBubble">${speech || '오늘도 신나게 시작해 볼까?'}</div>
      </div>
    `;
  }

  // ===== 2. Voice Waveform Component =====
  function renderWaveform(mode = 'idle') {
    const label = mode === 'listen'
      ? '듣고 있어요! 또박또박 말해 보세요'
      : mode === 'speak'
        ? '소리를 들려주고 있어요'
        : '마이크를 누르면 파형이 움직여요';
    return `
      <div class="voice-wave ${mode}" id="voiceWave" aria-live="polite">
        <div class="wave-bars" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
        </div>
        <span class="wave-label" id="waveLabel">${label}</span>
      </div>
    `;
  }

  // ===== 3. Clock SVG (exact hour & 30-min) =====
  function renderClockSvg(hour, minute) {
    const hAngle = ((hour % 12) + minute / 60) * 30;
    const mAngle = minute * 6;
    const ticks = Array.from({ length: 12 }, (_, i) => {
      const a = (i * 30 - 90) * Math.PI / 180;
      const x1 = 70 + Math.cos(a) * 51;
      const y1 = 70 + Math.sin(a) * 51;
      const x2 = 70 + Math.cos(a) * 57;
      const y2 = 70 + Math.sin(a) * 57;
      const nx = 70 + Math.cos(a) * 41;
      const ny = 70 + Math.sin(a) * 41 + 4;
      const num = i === 0 ? 12 : i;
      const isMajor = i % 3 === 0;
      return `
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
              stroke="${isMajor ? '#ea580c' : '#94a3b8'}" stroke-width="${isMajor ? 2.6 : 1.6}" stroke-linecap="round"/>
        <text x="${nx.toFixed(1)}" y="${ny.toFixed(1)}" text-anchor="middle"
              font-size="${isMajor ? 12 : 9.5}" font-weight="${isMajor ? 800 : 700}" fill="${isMajor ? '#9a3412' : '#475569'}">${num}</text>
      `;
    }).join('');

    return `
      <div class="svg-card clock-card">
        <svg viewBox="0 0 140 140" width="142" height="142" role="img" aria-label="시계 그림">
          <circle cx="70" cy="70" r="64" fill="#ffedd5" stroke="#fb923c" stroke-width="5"/>
          <circle cx="70" cy="70" r="58" fill="#fff"/>
          ${ticks}
          <!-- Minute hand (blue, long) -->
          <g transform="rotate(${mAngle} 70 70)">
            <line x1="70" y1="74" x2="70" y2="23" stroke="#0284c7" stroke-width="4.2" stroke-linecap="round"/>
          </g>
          <!-- Hour hand (orange, short) -->
          <g transform="rotate(${hAngle} 70 70)">
            <line x1="70" y1="73" x2="70" y2="39" stroke="#ea580c" stroke-width="6.2" stroke-linecap="round"/>
          </g>
          <circle cx="70" cy="70" r="5" fill="#1e293b"/>
          <circle cx="70" cy="70" r="2" fill="#facc15"/>
        </svg>
        <div class="clock-legend">
          <span class="leg-short">짧은바늘: 시</span>
          <span class="leg-long">긴바늘: 분</span>
        </div>
      </div>
    `;
  }

  // ===== 4. Math Visual Aids =====
  function renderMathAdd(a, b, icon = '🍎') {
    const group = (n, cls) =>
      `<div class="math-group ${cls}">${Array.from({ length: n }, () => `<span class="m-dot">${icon}</span>`).join('')}</div>`;
    return `
      <div class="math-visual">
        ${group(a, 'g-a')}
        <span class="math-op">+</span>
        ${group(b, 'g-b')}
      </div>
    `;
  }

  function renderMathSub(a, b, icon = '🍎') {
    const items = Array.from({ length: a }, (_, i) => {
      const removed = i >= a - b;
      return `<span class="m-dot ${removed ? 'removed' : ''}">${icon}</span>`;
    }).join('');
    return `
      <div class="math-visual sub-visual">
        <div class="math-group g-sub">${items}</div>
        <div class="math-caption">흐리게 표시된 ${b}개를 빼고 남은 개수를 세어 보세요!</div>
      </div>
    `;
  }

  function renderMathSplit(whole, left, right) {
    return `
      <svg viewBox="0 0 240 130" width="230" height="124" class="split-svg" role="img" aria-label="수 가르기 그림">
        <line x1="120" y1="36" x2="66" y2="92" stroke="#fb923c" stroke-width="5" stroke-linecap="round"/>
        <line x1="120" y1="36" x2="174" y2="92" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/>
        <circle cx="120" cy="30" r="24" fill="#fff7ed" stroke="#ea580c" stroke-width="3.5"/>
        <text x="120" y="37" text-anchor="middle" font-size="22" font-weight="800" fill="#9a3412">${whole}</text>
        <circle cx="64" cy="96" r="23" fill="#ffedd5" stroke="#fb923c" stroke-width="3.5"/>
        <text x="64" y="103" text-anchor="middle" font-size="22" font-weight="800" fill="#c2410c">${left}</text>
        <circle cx="176" cy="96" r="23" fill="#e0f2fe" stroke="#0284c7" stroke-width="3.5" stroke-dasharray="5 3"/>
        <text x="176" y="103" text-anchor="middle" font-size="22" font-weight="800" fill="#0369a1">${right}</text>
      </svg>
    `;
  }

  function renderTenFrame(filled) {
    const cells = Array.from({ length: 10 }, (_, i) => {
      const on = i < filled;
      return `<div class="tf-cell ${on ? 'on' : 'empty'}">${on ? '●' : '?'}</div>`;
    }).join('');
    return `
      <div class="ten-frame-wrap">
        <div class="ten-frame">${cells}</div>
        <div class="math-caption">빈칸(?)이 몇 개면 10이 될까요?</div>
      </div>
    `;
  }

  // ===== 5. Emotion / Friendship / School Situation SVG Cards =====
  const kid = (x, y, shirt, hair, mood = 'smile', flip = 1) => `
    <g transform="translate(${x} ${y}) scale(${flip} 1)">
      <path d="M-16 32 Q0 20 16 32 L18 54 L-18 54 Z" fill="${shirt}" stroke="#334155" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="0" cy="10" r="16" fill="#fde6c4" stroke="#334155" stroke-width="1.8"/>
      <path d="M-16 9 Q-14 -10 0 -10 Q15 -10 16 9 Q10 -1 0 1 Q-10 -1 -16 9 Z" fill="${hair}"/>
      <circle cx="-5.5" cy="11" r="2" fill="#1e293b"/>
      <circle cx="5.5" cy="11" r="2" fill="#1e293b"/>
      <circle cx="-9" cy="16" r="2.6" fill="#fda4af" opacity="0.65"/>
      <circle cx="9" cy="16" r="2.6" fill="#fda4af" opacity="0.65"/>
      ${mood === 'smile'
        ? `<path d="M-5 17 Q0 22 5 17" fill="none" stroke="#9a3412" stroke-width="2" stroke-linecap="round"/>`
        : mood === 'calm'
          ? `<path d="M-4 18 Q0 20 4 18" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round"/>`
          : `<path d="M-4 20 Q0 16 4 20" fill="none" stroke="#9a3412" stroke-width="2" stroke-linecap="round"/>`}
    </g>
  `;

  const SITUATION_SVGS = {
    play_together: {
      bg: 'linear-gradient(135deg,#fff7ed,#e0f2fe)',
      label: '같이 놀기',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="96" width="280" height="34" fill="#dcfce7"/>
        <circle cx="46" cy="28" r="14" fill="#fde047" opacity="0.8"/>
        ${kid(96, 52, '#fb923c', '#5c3a21', 'smile')}
        ${kid(186, 52, '#38bdf8', '#292524', 'smile', -1)}
        <rect x="128" y="84" width="24" height="20" rx="4" fill="#f43f5e" stroke="#881337" stroke-width="1.5"/>
        <rect x="132" y="70" width="16" height="15" rx="3" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
        <path d="M132 34 C132 28 140 28 140 34 C140 28 148 28 148 34 C148 41 140 46 140 46 C140 46 132 41 132 34 Z" fill="#fb7185" class="svg-float"/>
      </svg>`
    },
    deep_breath: {
      bg: 'linear-gradient(135deg,#eff6ff,#f0fdf4)',
      label: '후~ 심호흡',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="98" width="280" height="32" fill="#e0f2fe"/>
        <g class="svg-drift">
          <path d="M180 42 Q200 32 216 42 Q232 42 232 54 Q200 62 174 54 Q170 46 180 42 Z" fill="#bae6fd"/>
          <path d="M158 64 Q188 58 214 64" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
          <path d="M164 76 Q192 72 222 76" fill="none" stroke="#7dd3fc" stroke-width="2.6" stroke-linecap="round"/>
        </g>
        ${kid(108, 50, '#4ade80', '#44403c', 'calm')}
        <text x="164" y="34" font-size="16" font-weight="800" fill="#0369a1">후~ 1, 2, 3</text>
      </svg>`
    },
    wait_line: {
      bg: 'linear-gradient(135deg,#fef9c3,#e0f2fe)',
      label: '차례 지키기',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="98" width="280" height="32" fill="#f1f5f9"/>
        <path d="M220 26 L260 26 L260 98 L220 98 Z" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
        <text x="240" y="64" text-anchor="middle" font-size="12" font-weight="800" fill="#9a3412">차례</text>
        ${kid(60, 52, '#f472b6', '#3f3f46', 'smile')}
        ${kid(120, 52, '#38bdf8', '#5c3a21', 'smile')}
        ${kid(180, 52, '#fb923c', '#292524', 'smile')}
        <path d="M36 108 L206 108" stroke="#0284c7" stroke-width="3" stroke-dasharray="6 5"/>
      </svg>`
    },
    apologize: {
      bg: 'linear-gradient(135deg,#fff1f2,#fff7ed)',
      label: '미안해, 괜찮아',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="96" width="280" height="34" fill="#ffedd5"/>
        ${kid(96, 52, '#fb923c', '#5c3a21', 'calm')}
        ${kid(184, 52, '#a78bfa', '#292524', 'smile', -1)}
        <rect x="74" y="18" width="76" height="24" rx="10" fill="#fff" stroke="#fb7185" stroke-width="2"/>
        <text x="112" y="34" text-anchor="middle" font-size="12" font-weight="800" fill="#e11d48">미안해!</text>
        <path d="M132 82 Q140 72 148 82" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
        <circle cx="140" cy="88" r="7" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/>
      </svg>`
    },
    share_toy: {
      bg: 'linear-gradient(135deg,#fef3c7,#dcfce7)',
      label: '나누고 고마워',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="96" width="280" height="34" fill="#fef08a" opacity="0.5"/>
        ${kid(88, 52, '#34d399', '#292524', 'smile')}
        ${kid(192, 52, '#fbbf24', '#5c3a21', 'smile', -1)}
        <rect x="122" y="64" width="36" height="10" rx="3" fill="#38bdf8" transform="rotate(-12 140 69)"/>
        <polygon points="154,60 166,62 156,69" fill="#fde68a"/>
        <text x="140" y="32" text-anchor="middle" font-size="14" font-weight="800" fill="#15803d">고마워!</text>
        <circle cx="106" cy="24" r="4" fill="#facc15" class="svg-float"/>
        <circle cx="174" cy="26" r="4" fill="#fb7185" class="svg-float"/>
      </svg>`
    },
    greeting: {
      bg: 'linear-gradient(135deg,#fff7ed,#fef9c3)',
      label: '반갑게 인사해요',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="26" y="28" width="90" height="68" rx="6" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
        <polygon points="20,30 71,6 122,30" fill="#fb923c"/>
        <rect x="58" y="64" width="26" height="32" rx="3" fill="#fff7ed"/>
        <text x="71" y="50" text-anchor="middle" font-size="11" font-weight="800" fill="#9a3412">학교</text>
        ${kid(172, 52, '#38bdf8', '#292524', 'smile')}
        <rect x="196" y="16" width="70" height="24" rx="10" fill="#fff" stroke="#fb923c" stroke-width="2"/>
        <text x="231" y="32" text-anchor="middle" font-size="11" font-weight="800" fill="#c2410c">안녕!</text>
        <path d="M190 66 Q204 56 202 44" fill="none" stroke="#fde6c4" stroke-width="6" stroke-linecap="round"/>
      </svg>`
    },
    raise_hand: {
      bg: 'linear-gradient(135deg,#e0f2fe,#ede9fe)',
      label: '조용히 손 들기',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="20" y="16" width="120" height="58" rx="6" fill="#15803d" stroke="#78350f" stroke-width="4"/>
        <text x="80" y="50" text-anchor="middle" font-size="14" font-weight="800" fill="#f0fdf4">수업 시간</text>
        ${kid(186, 52, '#fb923c', '#3f3f46', 'smile')}
        <path d="M204 72 L212 32" stroke="#fde6c4" stroke-width="7" stroke-linecap="round"/>
        <circle cx="212" cy="30" r="6" fill="#fde6c4"/>
        <path d="M224 26 L234 22" stroke="#facc15" stroke-width="3" stroke-linecap="round" class="svg-float"/>
        <path d="M226 36 L238 36" stroke="#facc15" stroke-width="3" stroke-linecap="round" class="svg-float"/>
      </svg>`
    },
    listen_friend: {
      bg: 'linear-gradient(135deg,#fce7f3,#e0f2fe)',
      label: '잘 들어주기',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="96" width="280" height="34" fill="#f1f5f9"/>
        ${kid(88, 52, '#f472b6', '#292524', 'smile')}
        ${kid(190, 52, '#38bdf8', '#5c3a21', 'smile', -1)}
        <rect x="114" y="16" width="52" height="24" rx="10" fill="#fff" stroke="#38bdf8" stroke-width="2"/>
        <circle cx="129" cy="28" r="2.6" fill="#0284c7"/>
        <circle cx="140" cy="28" r="2.6" fill="#0284c7"/>
        <circle cx="151" cy="28" r="2.6" fill="#0284c7"/>
        <path d="M120 46 Q140 58 160 46" fill="none" stroke="#f472b6" stroke-width="2.5" stroke-dasharray="4 3"/>
      </svg>`
    },
    conflict_rps: {
      bg: 'linear-gradient(135deg,#fef3c7,#ede9fe)',
      label: '가위·바위·보 약속',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <circle cx="64" cy="64" r="34" fill="#fff" stroke="#fb923c" stroke-width="3"/>
        <text x="64" y="74" text-anchor="middle" font-size="30">✌️</text>
        <circle cx="140" cy="64" r="34" fill="#fff" stroke="#38bdf8" stroke-width="3"/>
        <text x="140" y="74" text-anchor="middle" font-size="30">✊</text>
        <circle cx="216" cy="64" r="34" fill="#fff" stroke="#4ade80" stroke-width="3"/>
        <text x="216" y="74" text-anchor="middle" font-size="30">🖐️</text>
        <text x="140" y="118" text-anchor="middle" font-size="13" font-weight="800" fill="#5b21b6">공정하게 약속해요!</text>
      </svg>`
    },
    help_friend: {
      bg: 'linear-gradient(135deg,#ecfdf5,#fff7ed)',
      label: '서로 도와주기',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="96" width="280" height="34" fill="#bbf7d0"/>
        ${kid(102, 50, '#22c55e', '#292524', 'smile')}
        ${kid(178, 56, '#fb923c', '#5c3a21', 'calm', -1)}
        <path d="M120 74 L158 76" stroke="#fde6c4" stroke-width="7" stroke-linecap="round"/>
        <path d="M132 30 C132 24 140 24 140 30 C140 24 148 24 148 30 C148 37 140 42 140 42 C140 42 132 37 132 30 Z" fill="#f43f5e" class="svg-float"/>
      </svg>`
    },
    tidy_up: {
      bg: 'linear-gradient(135deg,#f0f9ff,#fef9c3)',
      label: '제자리에 정리',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="44" y="28" width="90" height="74" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="3"/>
        <rect x="58" y="42" width="16" height="50" rx="2" fill="#38bdf8"/>
        <rect x="78" y="46" width="16" height="46" rx="2" fill="#fb7185"/>
        <rect x="98" y="40" width="16" height="52" rx="2" fill="#4ade80"/>
        ${kid(196, 52, '#a78bfa', '#292524', 'smile', -1)}
        <text x="196" y="26" text-anchor="middle" font-size="13" font-weight="800" fill="#0369a1">반짝반짝!</text>
      </svg>`
    },
    ask_teacher: {
      bg: 'linear-gradient(135deg,#eff6ff,#fff7ed)',
      label: '선생님께 여쭤보기',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="0" y="96" width="280" height="34" fill="#dbeafe"/>
        ${kid(92, 46, '#0ea5e9', '#1e293b', 'smile')}
        ${kid(186, 54, '#fb923c', '#5c3a21', 'smile', -1)}
        <rect x="132" y="14" width="108" height="24" rx="10" fill="#fff" stroke="#0284c7" stroke-width="2"/>
        <text x="186" y="30" text-anchor="middle" font-size="11" font-weight="800" fill="#0369a1">선생님, 궁금해요!</text>
      </svg>`
    },
    school_ready: {
      bg: 'linear-gradient(135deg,#fef3c7,#ffedd5,#e0f2fe)',
      label: '입학 준비 완료!',
      svg: `<svg viewBox="0 0 280 130" width="260" height="120">
        <rect x="98" y="36" width="84" height="72" rx="18" fill="#fb923c" stroke="#9a3412" stroke-width="3"/>
        <path d="M118 36 Q140 12 162 36" fill="none" stroke="#9a3412" stroke-width="5"/>
        <rect x="114" y="64" width="52" height="32" rx="8" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
        <circle cx="140" cy="80" r="6" fill="#facc15"/>
        <path d="M52 34 L56 22 L60 34 L72 38 L60 42 L56 54 L52 42 L40 38 Z" fill="#facc15" class="svg-float"/>
        <path d="M224 28 L228 16 L232 28 L244 32 L232 36 L228 48 L224 36 L212 32 Z" fill="#38bdf8" class="svg-float"/>
        <circle cx="64" cy="90" r="6" fill="#4ade80"/>
        <circle cx="220" cy="88" r="6" fill="#fb7185"/>
      </svg>`
    }
  };

  // ===== 5b. 1st-grade math cards (concept slides and problems) =====
  const dots = (n, icon) => Array.from({ length: n }, (_, i) => `<span class="m-dot pop" style="--i:${i}">${icon}</span>`).join('');
  const tenRods = (t, o) => `
    <div class="tens-set">
      ${Array.from({ length: t }, () => `<div class="rod">${'<i></i>'.repeat(10)}</div>`).join('')}
      ${o ? `<div class="ones">${'<i></i>'.repeat(o)}</div>` : ''}
      ${!t && !o ? '<span class="math-op">0</span>' : ''}
    </div>`;
  const frames = (total, cls) => {
    const n = Math.max(1, Math.ceil(total / 10));
    return `<div class="frames">${Array.from({ length: n }, (_, f) => `<div class="mini-frame">${
      Array.from({ length: 10 }, (_, i) => `<i class="${cls(f * 10 + i)}" style="--i:${f * 10 + i}"></i>`).join('')}</div>`).join('')}</div>`;
  };
  const SOLID_SVG = {
    box: '<polygon points="20,38 62,38 62,86 20,86" fill="#f3c48f"/><polygon points="20,38 38,20 80,20 62,38" fill="#fbe0bd"/><polygon points="62,38 80,20 80,68 62,86" fill="#dda263"/>',
    cyl: '<path d="M22 28 V76 A28 10 0 0 0 78 76 V28 Z" fill="#a9cfe2"/><ellipse cx="50" cy="28" rx="28" ry="10" fill="#d8ebf4"/>',
    ball: '<circle cx="50" cy="52" r="33" fill="#e9a9af"/><ellipse cx="39" cy="38" rx="10" ry="7" fill="#fbe3e5"/>'
  };
  const FLAT_SVG = {
    sq: '<rect x="18" y="20" width="64" height="64" rx="3" fill="#f3c48f"/>',
    tri: '<polygon points="50,14 88,84 12,84" fill="#a5d3b8"/>',
    cir: '<circle cx="50" cy="52" r="34" fill="#a9cfe2"/>'
  };
  const shapeRow = (items, set) => `<div class="shape-row">${items.map(k =>
    `<svg viewBox="0 0 100 100" class="shape-svg" aria-hidden="true"><g stroke="#8a7768" stroke-width="2.5" stroke-linejoin="round">${set[k]}</g></svg>`).join('')}</div>`;

  const MATH_CARDS = {
    count: v => `<div class="math-group count-group">${dots(v.n, v.icon)}</div>`,
    groups: v => `<div class="match-rows">${[v.a, v.b].map(([ic, n]) => `<div class="match-row">${dots(n, ic)}</div>`).join('')}</div>`,
    nums: v => `<div class="num-row">${v.items.map(n => `<span class="num-card">${n}</span>`).join('')}</div>`,
    row: v => `<div class="num-row">${v.cells.map((n, i) => `<span class="num-cell pop ${n === '?' ? 'ask' : ''}" style="--i:${i}">${n}</span>`).join('')}</div>`,
    pattern: v => `<div class="num-row pattern-row">${v.items.map((n, i) => `<span class="pat-cell pop ${n === '?' ? 'ask' : ''}" style="--i:${i}">${n}</span>`).join('')}</div>`,
    eq: v => `<div class="big-eq ${String(v.text).length > 14 ? 'long' : ''}">${v.text}</div>`,
    money: v => `<div class="money-row">${v.items.map(([won, n]) => Array.from({ length: n }, (_, i) =>
      `<span class="${won >= 1000 ? 'bill' : 'coin'} w${won} pop" style="--i:${i}">${won.toLocaleString('en-US')}<small>원</small></span>`).join('')).join('')}</div>`,
    shop: v => `<div class="money-row">${v.items.map(([ic, tag]) => `<span class="shop-item"><b>${ic}</b><em>${tag}</em></span>`).join('')}</div>`,
    solid: v => shapeRow(v.items, SOLID_SVG),
    flat: v => shapeRow(v.items, FLAT_SVG),
    tens: v => `<div class="tens-wrap">${tenRods(v.t, v.o)}${v.op ? `<span class="math-op">${v.op}</span>${tenRods(v.t2, v.o2)}` : ''}</div>`,
    tenadd: v => frames(v.a + v.b, i => (i < v.a ? 'a pop' : i < v.a + v.b ? 'b pop' : '')),
    tensub: v => frames(v.a, i => (i < v.a - v.b ? 'a' : i < v.a ? 'x' : '')),
    bars: v => `<div class="bars">${v.items.map(([n, l, c]) => `<div class="bar-row"><span>${n}</span><b style="width:${l * 9}%;background:${c}"></b></div>`).join('')}</div>`,
    cups: v => `<div class="cups">${v.levels.map((l, i) => `<div><div class="cup"><b style="height:${l * 10}%"></b></div><span>${'가나다'[i]}</span></div>`).join('')}</div>`,
    pairs: v => `<div class="pairs">${Array.from({ length: Math.ceil(v.n / 2) }, (_, i) => `<div class="pair ${i * 2 + 1 === v.n ? 'solo' : ''}">🐥${i * 2 + 1 < v.n ? '🐥' : ''}</div>`).join('')}</div>`,
    scale: v => `
      <svg viewBox="0 0 260 130" width="260" height="130" aria-hidden="true">
        <polygon points="130,72 112,120 148,120" fill="#dda263"/>
        <g transform="rotate(${v.heavy === 'l' ? -11 : 11} 130 72)">
          <rect x="20" y="68" width="220" height="9" rx="4" fill="#8a7768"/>
          <text x="52" y="62" font-size="40" text-anchor="middle">${v.l}</text>
          <text x="208" y="62" font-size="40" text-anchor="middle">${v.r}</text>
        </g>
      </svg>`
  };

  function getSceneVisualHtml(task) {
    if (task.passage) {
      return `<div class="passage">${task.passage.map(s => `<p>${s}</p>`).join('')}</div>`;
    }
    if (task.visual && MATH_CARDS[task.visualCard]) return MATH_CARDS[task.visualCard](task.visual);
    if (task.visualCard === 'clock' && task.visual) {
      return renderClockSvg(task.visual.hour, task.visual.minute);
    }
    if (task.visualCard === 'math_add' && task.visual) {
      return renderMathAdd(task.visual.a, task.visual.b, task.visual.icon || task.scene);
    }
    if (task.visualCard === 'math_sub' && task.visual) {
      return renderMathSub(task.visual.a, task.visual.b, task.visual.icon || task.scene);
    }
    if (task.visualCard === 'math_split' && task.visual) {
      return renderMathSplit(task.visual.whole, task.visual.left, task.visual.right);
    }
    if (task.visualCard === 'math_ten' && task.visual) {
      return renderTenFrame(task.visual.filled);
    }
    if (task.visualCard && SITUATION_SVGS[task.visualCard]) {
      const card = SITUATION_SVGS[task.visualCard];
      return `
        <div class="situation-card" style="background:${card.bg}">
          ${card.svg}
          <span class="situation-badge">${card.label}</span>
        </div>
      `;
    }
    // Decorative emoji fallback stage
    return `
      <div class="scene-stage">
        <span class="stage-spark s1">✦</span>
        <span class="stage-spark s2">●</span>
        <span class="stage-spark s3">✦</span>
        <div class="scene-emoji">${task.scene || (task.type === 'trace_canvas' ? '✍️' : '📖')}</div>
      </div>
    `;
  }

  // ===== 6. Hangul Stroke-Order Data Generator (All Hangul Syllables!) =====
  // Standard KS X 1001 Unicode Hangul decomposition
  const CHO_LIST = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JUNG_LIST = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  const JONG_LIST = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

  // Normalized stroke polylines in [0..1] x [0..1], in standard Korean stroke order
  // Counter-clockwise circle starting at the top, the way ㅇ is written
  const ring = (cx, cy, rx, ry) => Array.from({ length: 25 }, (_, i) => {
    const t = (i / 24) * Math.PI * 2;
    return [cx - Math.sin(t) * rx, cy - Math.cos(t) * ry];
  });
  const JAMO_STROKES = {
    'ㄱ': [ [[0.14,0.16],[0.86,0.16],[0.84,0.88]] ],
    'ㄴ': [ [[0.18,0.14],[0.18,0.84],[0.88,0.84]] ],
    'ㄷ': [ [[0.18,0.16],[0.86,0.16]], [[0.18,0.16],[0.18,0.84],[0.88,0.84]] ],
    'ㄹ': [ [[0.16,0.14],[0.84,0.14],[0.84,0.48]], [[0.16,0.49],[0.84,0.49]], [[0.16,0.49],[0.16,0.86],[0.86,0.86]] ],
    'ㅁ': [ [[0.18,0.16],[0.18,0.84]], [[0.18,0.16],[0.84,0.16],[0.84,0.84]], [[0.18,0.84],[0.84,0.84]] ],
    'ㅂ': [ [[0.18,0.12],[0.18,0.86]], [[0.82,0.12],[0.82,0.86]], [[0.18,0.48],[0.82,0.48]], [[0.18,0.84],[0.82,0.84]] ],
    'ㅅ': [ [[0.50,0.14],[0.16,0.84]], [[0.48,0.40],[0.86,0.84]] ],
    'ㅇ': [ ring(0.50, 0.50, 0.36, 0.36) ],
    'ㅈ': [ [[0.16,0.18],[0.84,0.18],[0.18,0.86]], [[0.52,0.48],[0.86,0.86]] ],
    'ㅊ': [ [[0.50,0.06],[0.50,0.22]], [[0.16,0.28],[0.84,0.28],[0.18,0.88]], [[0.52,0.52],[0.86,0.88]] ],
    'ㅋ': [ [[0.16,0.16],[0.86,0.16],[0.82,0.88]], [[0.18,0.50],[0.82,0.50]] ],
    'ㅌ': [ [[0.18,0.16],[0.84,0.16]], [[0.18,0.50],[0.82,0.50]], [[0.18,0.16],[0.18,0.84],[0.86,0.84]] ],
    'ㅍ': [ [[0.14,0.18],[0.86,0.18]], [[0.34,0.18],[0.34,0.82]], [[0.66,0.18],[0.66,0.82]], [[0.14,0.82],[0.86,0.82]] ],
    'ㅎ': [ [[0.50,0.04],[0.50,0.20]], [[0.14,0.28],[0.86,0.28]], ring(0.50, 0.65, 0.30, 0.27) ],
    // Vowels
    'ㅏ': [ [[0.34,0.08],[0.34,0.92]], [[0.34,0.48],[0.84,0.48]] ],
    'ㅐ': [ [[0.24,0.08],[0.24,0.92]], [[0.24,0.48],[0.68,0.48]], [[0.72,0.08],[0.72,0.92]] ],
    'ㅓ': [ [[0.12,0.48],[0.64,0.48]], [[0.66,0.08],[0.66,0.92]] ],
    'ㅗ': [ [[0.50,0.12],[0.50,0.72]], [[0.08,0.74],[0.92,0.74]] ],
    'ㅜ': [ [[0.08,0.26],[0.92,0.26]], [[0.50,0.26],[0.50,0.88]] ],
    'ㅡ': [ [[0.08,0.50],[0.92,0.50]] ],
    'ㅣ': [ [[0.50,0.08],[0.50,0.92]] ],
    'ㅑ': [ [[0.30,0.08],[0.30,0.92]], [[0.30,0.34],[0.82,0.34]], [[0.30,0.62],[0.82,0.62]] ],
    'ㅕ': [ [[0.14,0.34],[0.66,0.34]], [[0.14,0.62],[0.66,0.62]], [[0.68,0.08],[0.68,0.92]] ],
    'ㅛ': [ [[0.34,0.12],[0.34,0.72]], [[0.66,0.12],[0.66,0.72]], [[0.08,0.74],[0.92,0.74]] ],
    'ㅠ': [ [[0.08,0.26],[0.92,0.26]], [[0.34,0.26],[0.34,0.88]], [[0.66,0.26],[0.66,0.88]] ]
  };

  Object.assign(JAMO_STROKES, {
    'ㅔ': [ [[0.04,0.48],[0.42,0.48]], [[0.44,0.08],[0.44,0.92]], [[0.82,0.04],[0.82,0.96]] ],
    'ㅖ': [ [[0.04,0.36],[0.42,0.36]], [[0.04,0.60],[0.42,0.60]], [[0.44,0.08],[0.44,0.92]], [[0.82,0.04],[0.82,0.96]] ],
    'ㅒ': [ [[0.24,0.08],[0.24,0.92]], [[0.24,0.36],[0.68,0.36]], [[0.24,0.60],[0.68,0.60]], [[0.72,0.08],[0.72,0.92]] ]
  });
  // Doubled / combined consonants are two letters side by side
  const PAIR_JAMO = {
    'ㄲ': 'ㄱㄱ', 'ㄸ': 'ㄷㄷ', 'ㅃ': 'ㅂㅂ', 'ㅆ': 'ㅅㅅ', 'ㅉ': 'ㅈㅈ', 'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ',
    'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ'
  };
  // Vowels with a part below and a part to the right
  const MIXED_VOWEL = { 'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ' };

  function mapJamoToBox(jamo, box) {
    if (PAIR_JAMO[jamo]) {
      const [x, y, w, h] = box;
      const half = w * 0.56;
      return [
        ...mapJamoToBox(PAIR_JAMO[jamo][0], [x - w * 0.08, y, half, h]),
        ...mapJamoToBox(PAIR_JAMO[jamo][1], [x + w * 0.52, y, half, h])
      ];
    }
    const strokes = JAMO_STROKES[jamo] || [];
    const [bx, by, bw, bh] = box;
    return strokes.map(pts =>
      pts.map(([px, py]) => [bx + px * bw, by + py * bh])
    );
  }

  function getCharStrokes(ch) {
    if (!ch || ch.length !== 1) return [];
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return [];
    const cho = CHO_LIST[Math.floor(code / 588)];
    const jung = JUNG_LIST[Math.floor((code % 588) / 28)];
    const jong = JONG_LIST[code % 28];

    const isHorizVowel = ['ㅗ','ㅛ','ㅜ','ㅠ','ㅡ'].includes(jung);
    const hasBatchim = jong !== '';
    const isWideVowel = ['ㅐ','ㅒ','ㅔ','ㅖ'].includes(jung);

    if (MIXED_VOWEL[jung]) {
      const [low, right] = MIXED_VOWEL[jung];
      return [
        ...mapJamoToBox(cho, hasBatchim ? [62, 42, 92, 66] : [58, 56, 100, 90]),
        ...mapJamoToBox(low, hasBatchim ? [46, 108, 124, 50] : [42, 152, 134, 72]),
        ...mapJamoToBox(right, hasBatchim ? [182, 40, 66, 122] : [182, 50, 70, 196]),
        ...(hasBatchim ? mapJamoToBox(jong, [94, 180, 112, 74]) : [])
      ];
    }

    let choBox, jungBox, jongBox;
    if (!hasBatchim && !isHorizVowel) {
      choBox = isWideVowel ? [56, 76, 86, 138] : [64, 72, 92, 146];
      jungBox = isWideVowel ? [154, 58, 92, 184] : [168, 58, 76, 184];
    } else if (!hasBatchim && isHorizVowel) {
      choBox = [96, 56, 108, 96];
      jungBox = [62, 160, 176, 76];
    } else if (hasBatchim && !isHorizVowel) {
      choBox = [68, 52, 86, 98];
      jungBox = [168, 46, 68, 114];
      jongBox = [94, 176, 112, 74];
    } else {
      choBox = [98, 44, 104, 74];
      jungBox = [64, 124, 172, 48];
      jongBox = [98, 178, 104, 74];
    }

    const result = [
      ...mapJamoToBox(cho, choBox),
      ...mapJamoToBox(jung, jungBox)
    ];
    if (hasBatchim) result.push(...mapJamoToBox(jong, jongBox));
    return result;
  }

  function ptsToPath(pts) {
    return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  }

  function renderStrokeGuideSvg(ch) {
    const strokes = getCharStrokes(ch);
    if (!strokes.length) return '';
    const durPerStroke = 0.95; // slow enough to watch the finger
    const badges = [];
    const strokeEls = strokes.map((pts, i) => {
      const d = ptsToPath(pts);
      // Slide the number along its stroke when an earlier number already sits there
      const [x0, y0] = pts[0];
      const [x1, y1] = pts[1];
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      let sx = x0, sy = y0;
      for (let d = 0; d <= len && badges.some(([bx, by]) => Math.hypot(bx - sx, by - sy) < 21); d += 3) {
        sx = x0 + ((x1 - x0) * d) / len;
        sy = y0 + ((y1 - y0) * d) / len;
      }
      badges.push([sx, sy]);
      const delay = (i * durPerStroke).toFixed(2);
      return `
        <g class="sg-stroke" style="--d:${delay}s; --dur:${durPerStroke}s;">
          <path d="${d}" pathLength="100" class="sg-path" />
        </g>
      `;
    }).join('');
    // Numbers go in a second pass so later strokes never cover them
    const badgeEls = badges.map(([sx, sy], i) => {
      const delay = (i * durPerStroke).toFixed(2);
      return `
        <g style="--d:${delay}s;">
          <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="10.5" class="sg-badge" />
          <text x="${sx.toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="middle" class="sg-num">${i + 1}</text>
        </g>
      `;
    }).join('');

    // A finger shows how each stroke is written, one after another
    const fingerEls = strokes.map((pts, i) => {
      const at = `${(i * durPerStroke).toFixed(2)}s`;
      return `<text class="sg-finger" x="-9" y="26" visibility="hidden">👆
        <set attributeName="visibility" to="visible" begin="${at}" dur="${durPerStroke}s"/>
        <animateMotion begin="${at}" dur="${durPerStroke}s" fill="freeze" path="${ptsToPath(pts)}"/></text>`;
    }).join('');

    return `
      <svg class="stroke-guide-svg" id="strokeGuideSvg" viewBox="0 0 300 300" aria-hidden="true">
        <defs>
          <marker id="sgDot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6">
            <circle cx="5" cy="5" r="4" fill="#0284c7"/>
          </marker>
        </defs>
        ${strokeEls}
        ${badgeEls}
        ${fingerEls}
      </svg>
    `;
  }

  return {
    renderMascot,
    renderWaveform,
    getSceneVisualHtml,
    renderStrokeGuideSvg,
    getCharStrokes,
    guideSeconds: ch => getCharStrokes(ch).length * 0.95
  };
})();
