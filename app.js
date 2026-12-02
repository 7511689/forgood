'use strict';

/* ========================================
   LIYU: FOR GOOD — Application Logic
   ======================================== */

// ─── Configuration ───
const BGM_VIDEO_ID = '8dCnK_vZLZA';     // For Good (Instrumental)
const BGM_START_SECONDS = 82;           // 1분 22초 (둥당당 시작 지점)
const CELEBRATION_VIDEO_ID = 'qCWhW3yXZSU'; // 하단 축하 영상

// ─── Page Image List ───
// 표지를 넘기면 가사지 → 내지 순서로 나옴. 장수가 바뀌면 아래 숫자만 수정
// (가사지 + 내지 합계는 짝수여야 양면이 맞음)
const LYRICS_COUNT = 4;   // assets/lyrics/1.png ~ 4.png
const PAGE_COUNT = 48;    // assets/pages/page-01.webp ~ page-48.webp
const COVER_PATH = 'assets/pages/cover.webp';

// 내지 순서 목록 (1번부터 사용, 왼쪽 = 홀수, 오른쪽 = 짝수)
const INNER_PAGES = [
    ...Array.from({ length: LYRICS_COUNT }, (_, i) => ({
        src: `assets/lyrics/${i + 1}.png`,
        alt: `가사 ${i + 1}`
    })),
    ...Array.from({ length: PAGE_COUNT }, (_, i) => ({
        src: `assets/pages/page-${String(i + 1).padStart(2, '0')}.webp`,
        alt: `${i + 1}페이지`
    }))
];
const TOTAL_INNER_PAGES = INNER_PAGES.length; // 52
const pagePath = (n) => INNER_PAGES[n - 1].src;
const pageAlt = (n) => INNER_PAGES[n - 1].alt;

// Total states (spreads):
// 0     = Closed cover
// 1..26 = Open spreads (1: 가사 1|2, 2: 가사 3|4, 3: page 01|02, ..., 26: page 47|48)
const TOTAL_INNER_SPREADS = Math.ceil(TOTAL_INNER_PAGES / 2); // 26
// 27 = 뒤표지로 닫힌 상태 (end.png)
const END_PATH = 'assets/pages/end.png';
const BACK_CLOSED_SPREAD = TOTAL_INNER_SPREADS + 1; // 27
const MAX_SPREAD = BACK_CLOSED_SPREAD;

// ─── State ───
let currentSpread = 0; // 0 = 앞표지, 1..26 = 내지 펼침, 27 = 뒤표지
let busy = false;
let flipTimer = null;
let sliderDebounce = null;
let navSeq = 0; // 페이지 이동 순번 (비동기 로딩 중 경합 방지)
const leaves = [];
const pageImages = new Map(); // key: 'cover' | 1..42 -> HTMLImageElement
const loadedPromises = new Map();

// ─── DOM References ───
const introEl = document.getElementById('intro');
const appEl = document.getElementById('app');
const startBtn = document.getElementById('start-btn');
const bookEl = document.getElementById('book');
const leavesContainer = document.getElementById('leaves');
const baseRight = document.getElementById('base-right');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');
const pageSlider = document.getElementById('page-slider');
const counter = document.getElementById('counter');
const viewerEl = document.getElementById('viewer');
const bgmToggle = document.getElementById('bgm-toggle');
const videoPlaceholder = document.getElementById('video-placeholder');

// ═══════════════════════════════════════════
//  1. GIANT MAGIC BUBBLE INTRO & POP EFFECT
// ═══════════════════════════════════════════

function initBubbleCanvas() {
    const canvas = document.getElementById('bubble-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let time = 0;
    let active = true;
    let popped = false;

    const ripples = [];
    const burstDrops = [];

    function resize() {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    let lastRippleAt = 0;
    function addPointerRipple(x, y) {
        const now = performance.now();
        if (now - lastRippleAt < 90 || popped) return;
        lastRippleAt = now;
        const hue = [310, 195, 275, 48][Math.floor((time * 0.25) % 4)];
        ripples.push({
            x,
            y,
            r: 6,
            maxR: Math.min(w, h) * 0.34,
            alpha: 0.48,
            speed: 2.6,
            lineWidth: 2,
            hue
        });
    }

    introEl.addEventListener('pointermove', (e) => {
        addPointerRipple(e.clientX, e.clientY);
    }, { passive: true });

    function drawMembraneWaves() {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        // Bold undulating iridescent soap-film interference ribbons
        const ribbons = [
            { yFrac: 0.16, amp: 46, freq: 0.0034, speed: 0.026, stops: ['rgba(255, 145, 225, 0.26)', 'rgba(135, 240, 255, 0.14)', 'rgba(255, 145, 225, 0)'] },
            { yFrac: 0.36, amp: 54, freq: 0.0026, speed: -0.022, stops: ['rgba(120, 240, 255, 0.22)', 'rgba(195, 130, 255, 0.15)', 'rgba(120, 240, 255, 0)'] },
            { yFrac: 0.56, amp: 58, freq: 0.0031, speed: 0.024, stops: ['rgba(255, 210, 155, 0.20)', 'rgba(255, 130, 210, 0.16)', 'rgba(255, 210, 155, 0)'] },
            { yFrac: 0.78, amp: 48, freq: 0.0038, speed: -0.028, stops: ['rgba(205, 145, 255, 0.26)', 'rgba(145, 255, 225, 0.14)', 'rgba(205, 145, 255, 0)'] }
        ];

        ribbons.forEach((b, idx) => {
            ctx.beginPath();
            const baseY = h * b.yFrac;
            ctx.moveTo(0, baseY);
            for (let x = 0; x <= w; x += 20) {
                const y = baseY +
                    Math.sin(x * b.freq + time * b.speed + idx * 1.4) * b.amp +
                    Math.cos(x * b.freq * 0.55 - time * b.speed * 1.4) * (b.amp * 0.6);
                ctx.lineTo(x, y);
            }
            ctx.lineTo(w, h);
            ctx.lineTo(0, h);
            ctx.closePath();

            const grad = ctx.createLinearGradient(0, baseY - b.amp, 0, baseY + 220);
            grad.addColorStop(0, b.stops[0]);
            grad.addColorStop(0.45, b.stops[1]);
            grad.addColorStop(1, b.stops[2]);
            ctx.fillStyle = grad;
            ctx.fill();
        });

        // Curved Glinda-style spherical membrane rim arcs & top flare
        const cx = w * 0.5;
        const cy = h * 0.5;
        const rx = w * 0.48;
        const ry = h * 0.48;
        const swayX = Math.sin(time * 0.022) * 14;
        const swayY = Math.cos(time * 0.018) * 12;

        // Top-left luminous curved film reflection
        ctx.beginPath();
        ctx.ellipse(cx + swayX, cy + swayY, rx * 0.94, ry * 0.92, -0.08, Math.PI * 1.08, Math.PI * 1.62);
        ctx.lineWidth = Math.max(10, Math.min(w, h) * 0.024);
        const topArcGrad = ctx.createLinearGradient(0, 0, w * 0.7, h * 0.35);
        topArcGrad.addColorStop(0, 'rgba(130, 242, 255, 0.24)');
        topArcGrad.addColorStop(0.5, 'rgba(255, 245, 255, 0.36)');
        topArcGrad.addColorStop(1, 'rgba(255, 145, 225, 0.22)');
        ctx.strokeStyle = topArcGrad;
        ctx.stroke();

        // Bottom-right rose/gold curved refraction arc
        ctx.beginPath();
        ctx.ellipse(cx - swayX, cy - swayY, rx * 0.94, ry * 0.92, 0.06, Math.PI * 0.08, Math.PI * 0.62);
        ctx.lineWidth = Math.max(10, Math.min(w, h) * 0.022);
        const botArcGrad = ctx.createLinearGradient(w * 0.3, h * 0.65, w, h);
        botArcGrad.addColorStop(0, 'rgba(255, 130, 215, 0.24)');
        botArcGrad.addColorStop(0.5, 'rgba(255, 222, 165, 0.26)');
        botArcGrad.addColorStop(1, 'rgba(150, 238, 255, 0.24)');
        ctx.strokeStyle = botArcGrad;
        ctx.stroke();

        ctx.restore();
    }

    function animate() {
        if (!active) return;
        time += 1;
        ctx.clearRect(0, 0, w, h);

        if (!popped) {
            drawMembraneWaves();
        }

        // Update and draw expanding pointer ripples / pop shockwaves
        for (let i = ripples.length - 1; i >= 0; i--) {
            const rp = ripples[i];
            rp.r += rp.speed;
            const progress = rp.r / rp.maxR;
            const curAlpha = rp.alpha * (1 - progress);
            if (progress >= 1 || curAlpha <= 0.005) {
                ripples.splice(i, 1);
                continue;
            }
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
            ctx.lineWidth = rp.lineWidth * (1 - progress * 0.45);
            ctx.strokeStyle = rp.hue !== undefined
                ? `hsla(${rp.hue}, 92%, 86%, ${curAlpha.toFixed(3)})`
                : `rgba(255, 240, 255, ${curAlpha.toFixed(3)})`;
            ctx.stroke();
        }

        // Update and draw burst droplets on pop
        for (let i = burstDrops.length - 1; i >= 0; i--) {
            const d = burstDrops[i];
            d.x += d.vx;
            d.y += d.vy;
            d.vx *= 0.965;
            d.vy = d.vy * 0.965 + 0.08;
            d.life += 1;
            const t = d.life / d.maxLife;
            if (t >= 1) {
                burstDrops.splice(i, 1);
                continue;
            }
            const a = d.alpha * (1 - t);
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r * (1 - t * 0.35), 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${d.hue}, 90%, 84%, ${a.toFixed(3)})`;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r * 2.2, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${d.hue}, 90%, 88%, ${(a * 0.25).toFixed(3)})`;
            ctx.fill();
        }

        requestAnimationFrame(animate);
    }
    animate();

    window._triggerBubblePop = (popX, popY) => {
        popped = true;
        const maxRadius = Math.hypot(Math.max(popX, w - popX), Math.max(popY, h - popY)) * 1.15;

        ripples.push(
            { x: popX, y: popY, r: 12, maxR: maxRadius, alpha: 0.92, speed: Math.max(22, maxRadius / 24), lineWidth: 5, hue: 310 },
            { x: popX, y: popY, r: 4, maxR: maxRadius * 0.85, alpha: 0.72, speed: Math.max(16, maxRadius / 30), lineWidth: 2.5, hue: 195 }
        );

        for (let i = 0; i < 72; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 11 + 3.5;
            burstDrops.push({
                x: popX + Math.cos(angle) * (Math.random() * 24),
                y: popY + Math.sin(angle) * (Math.random() * 24),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.5,
                r: Math.random() * 4.2 + 1.5,
                hue: [275, 315, 190, 48][i % 4],
                alpha: Math.random() * 0.65 + 0.35,
                life: 0,
                maxLife: Math.random() * 28 + 26
            });
        }
    };

    window._stopIntroParticles = () => { active = false; };
}

// ═══════════════════════════════════════════
//  2. SPARKLE EFFECTS (Main view)
// ═══════════════════════════════════════════

function initSparkles() {
    const canvas = document.getElementById('sparkles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w, h;
    const sparkles = [];
    const SPARKLE_COUNT = 32;

    function resize() {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    class Sparkle {
        constructor() { this.reset(); }
        reset() {
            this.x = Math.random() * w;
            this.y = Math.random() * h;
            this.size = Math.random() * 2 + 0.5;
            this.life = 0;
            this.maxLife = Math.random() * 180 + 70;
            this.speedX = (Math.random() - 0.5) * 0.2;
            this.speedY = (Math.random() - 0.5) * 0.2 - 0.08;
            const isGold = Math.random() > 0.45;
            this.r = isGold ? 225 : 255;
            this.g = isGold ? 185 : 245;
            this.b = isGold ? 95 : 255;
        }
        update() {
            this.life++;
            this.x += this.speedX;
            this.y += this.speedY;
            if (this.life >= this.maxLife) this.reset();
        }
        draw() {
            const progress = this.life / this.maxLife;
            const alpha = progress < 0.3
                ? progress / 0.3
                : progress > 0.7
                    ? (1 - progress) / 0.3
                    : 1;
            const finalAlpha = alpha * 0.65;
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.life * 0.01);
            ctx.beginPath();
            for (let i = 0; i < 4; i++) {
                const angle = (i / 4) * Math.PI * 2 - Math.PI / 2;
                const outerR = this.size * 2.2;
                const innerR = this.size * 0.5;
                ctx.lineTo(Math.cos(angle) * outerR, Math.sin(angle) * outerR);
                const midAngle = angle + Math.PI / 4;
                ctx.lineTo(Math.cos(midAngle) * innerR, Math.sin(midAngle) * innerR);
            }
            ctx.closePath();
            ctx.fillStyle = `rgba(${this.r},${this.g},${this.b},${finalAlpha.toFixed(3)})`;
            ctx.fill();
            ctx.restore();
        }
    }

    for (let i = 0; i < SPARKLE_COUNT; i++) {
        const s = new Sparkle();
        s.life = Math.floor(Math.random() * s.maxLife);
        sparkles.push(s);
    }

    function animate() {
        ctx.clearRect(0, 0, w, h);
        sparkles.forEach((s) => { s.update(); s.draw(); });
        requestAnimationFrame(animate);
    }
    animate();
}

// ═══════════════════════════════════════════
//  3. MAGIC CHIME SOUND & YOUTUBE PLAYERS
// ═══════════════════════════════════════════

let audioCtx = null;
function playBubblePopAndChime() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        if (!audioCtx) audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;

        // 1) Crisp "톡!" bubble pop sound
        const popOsc = audioCtx.createOscillator();
        const popGain = audioCtx.createGain();
        popOsc.type = 'sine';
        popOsc.frequency.setValueAtTime(440, now);
        popOsc.frequency.exponentialRampToValueAtTime(1020, now + 0.025);
        popOsc.frequency.exponentialRampToValueAtTime(190, now + 0.085);

        popGain.gain.setValueAtTime(0.001, now);
        popGain.gain.linearRampToValueAtTime(0.32, now + 0.008);
        popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

        popOsc.connect(popGain);
        popGain.connect(audioCtx.destination);
        popOsc.start(now);
        popOsc.stop(now + 0.1);

        // 2) Soft shimmering sparkle chime following the pop
        const notes = [1318.51, 1760.00, 2093.00, 2637.02];
        notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            const t = now + 0.045 + idx * 0.07;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0, t);
            gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(t);
            osc.stop(t + 1.05);
        });
    } catch (e) {
        console.warn('Audio effect error:', e);
    }
}

let bgmPlayer = null;
let bgmReady = false;
let bgmMuted = false;
let bgmStarted = false;
let bgmFirstSeekDone = false;
let bgmPausedByVideo = false;
let bgmLoopWatcher = null;
let bgmWanted = false;
let bgmResumeTimer = null;
let celebrationPlayer = null;

function isCelebrationPlaying() {
    if (!celebrationPlayer || typeof celebrationPlayer.getPlayerState !== 'function') return false;
    const s = celebrationPlayer.getPlayerState();
    return s === YT.PlayerState.PLAYING || s === YT.PlayerState.BUFFERING;
}

function initYouTubePlayers() {
    if (!window.YT || !window.YT.Player) return;
    initBgmPlayer();
    initCelebrationPlayer();
}

window.onYouTubeIframeAPIReady = function () {
    window._ytApiReady = true;
    initYouTubePlayers();
};

if (window.YT && window.YT.Player) {
    window._ytApiReady = true;
    initYouTubePlayers();
}

function startBgmLoopWatcher() {
    stopBgmLoopWatcher();
    bgmLoopWatcher = setInterval(() => {
        if (!bgmPlayer || !bgmReady || typeof bgmPlayer.getDuration !== 'function') return;
        const duration = bgmPlayer.getDuration();
        const current = bgmPlayer.getCurrentTime();
        // Seek seamlessly slightly before video end to avoid buffer/end-screen pause
        if (duration > BGM_START_SECONDS + 2 && current >= duration - 0.5) {
            bgmPlayer.seekTo(BGM_START_SECONDS, true);
        }
    }, 300);
}

function stopBgmLoopWatcher() {
    if (bgmLoopWatcher) {
        clearInterval(bgmLoopWatcher);
        bgmLoopWatcher = null;
    }
}

function initBgmPlayer() {
    if (bgmPlayer || !window.YT || !window.YT.Player) return;
    const playerContainer = document.getElementById('bgm-player');
    if (!playerContainer) return;

    try {
        bgmPlayer = new YT.Player('bgm-player', {
            height: '200',
            width: '200',
            videoId: BGM_VIDEO_ID,
            playerVars: {
                autoplay: 0,
                start: BGM_START_SECONDS,
                controls: 0,
                disablekb: 1,
                fs: 0,
                modestbranding: 1,
                playsinline: 1
            },
            events: {
                onReady: (e) => {
                    bgmReady = true;
                    e.target.setVolume(50);
                    if (bgmWanted) playBgmFromStartOffset();
                },
                onStateChange: (e) => {
                    if (e.data === YT.PlayerState.PLAYING) {
                        if (!bgmFirstSeekDone) {
                            bgmFirstSeekDone = true;
                            if (typeof e.target.getCurrentTime === 'function' && e.target.getCurrentTime() < BGM_START_SECONDS - 1) {
                                e.target.seekTo(BGM_START_SECONDS, true);
                            }
                        }
                        startBgmLoopWatcher();
                    } else if (e.data === YT.PlayerState.ENDED) {
                        e.target.seekTo(BGM_START_SECONDS, true);
                        e.target.playVideo();
                    } else if (e.data === YT.PlayerState.PAUSED) {
                        stopBgmLoopWatcher();
                    }
                },
                onError: (err) => {
                    // 101/150: 영상 소유자가 외부 삽입을 막음, 153: 페이지 주소(Referer) 없음 (file://로 열었을 때 등)
                    console.warn('BGM Player Error code:', err && err.data);
                }
            }
        });
    } catch (err) {
        console.warn('YT BGM creation failed:', err);
    }
}

function initCelebrationPlayer() {
    if (!CELEBRATION_VIDEO_ID || celebrationPlayer || !window.YT || !window.YT.Player) return;
    const container = document.getElementById('celebration-player');
    if (!container) return;

    if (videoPlaceholder) videoPlaceholder.classList.add('hidden');

    try {
        celebrationPlayer = new YT.Player('celebration-player', {
            width: '100%',
            height: '100%',
            videoId: CELEBRATION_VIDEO_ID,
            playerVars: {
                rel: 0,
                modestbranding: 1,
                playsinline: 1
            },
            events: {
                onStateChange: (e) => {
                    if (!bgmPlayer || !bgmReady) return;
                    const S = YT.PlayerState;
                    if (e.data === S.PLAYING || e.data === S.BUFFERING) {
                        clearTimeout(bgmResumeTimer);
                        if (bgmStarted && !bgmMuted && !bgmPausedByVideo) {
                            bgmPausedByVideo = true;
                            bgmPlayer.pauseVideo();
                        }
                    } else if (e.data === S.PAUSED || e.data === S.ENDED) {
                        clearTimeout(bgmResumeTimer);
                        // 탐색(seek) 중 순간적인 PAUSED로 BGM이 깜빡이지 않도록 지연 후 재개
                        bgmResumeTimer = setTimeout(() => {
                            if (!bgmPausedByVideo || isCelebrationPlaying()) return;
                            bgmPausedByVideo = false;
                            if (!bgmMuted) bgmPlayer.playVideo();
                        }, 400);
                    }
                }
            }
        });
    } catch (err) {
        console.warn('YT Celebration player creation failed:', err);
    }
}

function playBgmFromStartOffset() {
    if (!bgmPlayer || typeof bgmPlayer.playVideo !== 'function') return false;
    bgmPlayer.unMute();
    bgmPlayer.setVolume(50);
    if (!bgmStarted) {
        bgmStarted = true;
        bgmPlayer.seekTo(BGM_START_SECONDS, true);
    }
    // BGM 로딩이 늦는 사이 영상이 재생 중이면 겹치지 않도록 대기
    if (isCelebrationPlaying()) {
        bgmPausedByVideo = true;
        bgmPlayer.pauseVideo();
        return true;
    }
    bgmPlayer.playVideo();
    verifyBgmPlaying();
    return true;
}

// 브라우저 자동재생 정책으로 재생이 막혔는지 확인하고,
// 막혔으면 다음 터치/클릭/키 입력 때 다시 재생 시도
let bgmVerifyTimer = null;
let bgmGestureArmed = false;
function verifyBgmPlaying() {
    clearTimeout(bgmVerifyTimer);
    bgmVerifyTimer = setTimeout(() => {
        if (!bgmPlayer || typeof bgmPlayer.getPlayerState !== 'function') return;
        if (bgmMuted || bgmPausedByVideo) return;
        const s = bgmPlayer.getPlayerState();
        if (s === YT.PlayerState.PLAYING || s === YT.PlayerState.BUFFERING) return;
        console.warn('BGM 자동재생이 막힘 (state:', s, ') → 다음 사용자 입력 때 재시도');
        armBgmGestureRetry();
    }, 1500);
}

function armBgmGestureRetry() {
    if (bgmGestureArmed) return;
    bgmGestureArmed = true;
    const retry = (e) => {
        // ♫ 버튼 클릭은 toggleBGM이 처리하므로 제외
        if (e && e.target && e.target.closest && e.target.closest('#bgm-toggle')) return;
        bgmGestureArmed = false;
        ['pointerdown', 'touchend', 'keydown'].forEach((t) => document.removeEventListener(t, retry, true));
        if (!bgmMuted && !bgmPausedByVideo) playBgmFromStartOffset();
    };
    ['pointerdown', 'touchend', 'keydown'].forEach((t) => document.addEventListener(t, retry, true));
}

function startBGM() {
    bgmToggle.classList.add('visible');
    bgmWanted = true;
    // 아직 준비 전이면 onReady에서 재생
    if (bgmReady) playBgmFromStartOffset();
}

function toggleBGM() {
    if (!bgmPlayer || typeof bgmPlayer.isMuted !== 'function') return;
    // 켜진 상태인데 자동재생이 막혀 소리가 안 나는 경우: 끄지 말고 바로 재생
    if (!bgmMuted && !bgmPausedByVideo) {
        const s = bgmPlayer.getPlayerState();
        if (s !== YT.PlayerState.PLAYING && s !== YT.PlayerState.BUFFERING) {
            playBgmFromStartOffset();
            return;
        }
    }
    bgmMuted = !bgmMuted;
    bgmToggle.classList.toggle('muted', bgmMuted);
    bgmToggle.setAttribute('aria-pressed', String(!bgmMuted));
    if (bgmMuted) {
        bgmPlayer.mute();
        return;
    }
    bgmPlayer.unMute();
    if (!bgmStarted) {
        playBgmFromStartOffset();
    } else if (isCelebrationPlaying()) {
        bgmPausedByVideo = true; // 영상이 끝나면 그때 재개
    } else {
        bgmPausedByVideo = false;
        bgmPlayer.playVideo();
    }
}

bgmToggle.addEventListener('click', toggleBGM);

// ═══════════════════════════════════════════
//  4. IMAGE LOADING & BOOK BUILDING
// ═══════════════════════════════════════════

function createPageImg(key, alt) {
    const img = document.createElement('img');
    img.className = 'page-img';
    img.decoding = 'async';
    img.draggable = false;
    img.alt = alt;
    img.dataset.pageKey = String(key);
    if (key === 'cover') {
        img.fetchPriority = 'high';
        img.src = COVER_PATH;
    }
    pageImages.set(key, img);
    return img;
}

function loadPage(key) {
    if (loadedPromises.has(key)) return loadedPromises.get(key);
    const img = pageImages.get(key);
    if (!img) return Promise.resolve();

    const url = key === 'cover' ? COVER_PATH : key === 'end' ? END_PATH : pagePath(key);
    const p = new Promise((resolve) => {
        if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
        }
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
        if (!img.getAttribute('src')) img.src = url;
    });

    loadedPromises.set(key, p);
    return p;
}

function loadSpread(spread) {
    if (spread < 0 || spread > MAX_SPREAD) return Promise.resolve();
    if (spread === 0) return loadPage('cover');
    if (spread === BACK_CLOSED_SPREAD) return loadPage('end');
    const leftPage = spread * 2 - 1;
    const rightPage = spread * 2;
    return Promise.all([loadPage(leftPage), loadPage(rightPage)]);
}

function preloadNeighbors() {
    for (const offset of [1, 2, -1, 3]) {
        loadSpread(currentSpread + offset).catch(() => {});
    }
}

let backgroundPreloadStarted = false;
async function preloadEverything() {
    if (backgroundPreloadStarted) return;
    // 데이터 절약 모드이거나 느린 회선이면 전체 미리 불러오기 생략 (주변 페이지만 로드)
    const conn = navigator.connection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) return;
    backgroundPreloadStarted = true;
    for (let s = 1; s <= MAX_SPREAD; s += 2) {
        await Promise.all([loadSpread(s), loadSpread(s + 1)]);
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
}

function buildBook() {
    // Leaf 0: front = 앞표지, back = 내지 1번(가사 1)
    // Leaf i: front = 내지 2i번, back = 내지 2i+1번
    // Leaf 26 (마지막): front = 마지막 내지(page-48), back = 뒤표지(end.png)
    const totalLeaves = TOTAL_INNER_SPREADS + 1; // 27 leaves (0..26)
    const lastLeaf = totalLeaves - 1;

    for (let i = 0; i < totalLeaves; i++) {
        const leaf = document.createElement('div');
        leaf.className = 'leaf';

        const front = document.createElement('div');
        front.className = 'face front';
        const frontKey = i === 0 ? 'cover' : i * 2;
        const frontAlt = i === 0 ? '그리머리 표지' : pageAlt(frontKey);
        front.appendChild(createPageImg(frontKey, frontAlt));

        const back = document.createElement('div');
        back.className = 'face back';
        const backKey = i === lastLeaf ? 'end' : i * 2 + 1;
        const backAlt = i === lastLeaf ? '그리머리 뒤표지' : pageAlt(backKey);
        back.appendChild(createPageImg(backKey, backAlt));

        leaf.appendChild(front);
        leaf.appendChild(back);
        leavesContainer.appendChild(leaf);
        leaves.push(leaf);
    }

    // 마지막 내지는 마지막 장 앞면으로 옮겼으므로 base-right는 사용하지 않음
    baseRight.style.visibility = 'hidden';

    updateDisplay();

    // Preload cover & spread 1 immediately, then neighbor/background pages
    Promise.all([loadPage('cover'), loadSpread(1)]).then(() => {
        requestAnimationFrame(() => {
            setTimeout(() => {
                preloadNeighbors();
                preloadEverything().catch(() => {});
            }, 80);
        });
    });
}

// ═══════════════════════════════════════════
//  5. PAGE FLIP ENGINE
// ═══════════════════════════════════════════

function updateNavUI(spreadValue, syncSlider = true) {
    counter.textContent = spreadValue === 0
        ? 'COVER'
        : spreadValue === BACK_CLOSED_SPREAD
            ? 'END'
            : `${spreadValue} / ${TOTAL_INNER_SPREADS}`;
    if (syncSlider && pageSlider) {
        pageSlider.value = String(spreadValue);
    }
    prevBtn.disabled = spreadValue === 0;
    nextBtn.disabled = spreadValue === MAX_SPREAD;
}

function updateDisplay() {
    const totalLeaves = leaves.length;
    const isClosed = currentSpread === 0;

    setBookClosedState();

    leaves.forEach((leaf, i) => {
        leaf.classList.toggle('flipped', i < currentSpread);
        leaf.style.zIndex = String(i < currentSpread ? i + 1 : totalLeaves - i + 1);

        // Keep only visible top layers rendered so transparent PNG drop-shadows never stack
        const visible = isClosed
            ? i === 0
            : (i >= currentSpread - 1 && i <= currentSpread);
        leaf.style.visibility = visible ? 'visible' : 'hidden';
    });

    updateNavUI(currentSpread);
}

// 앞표지로 닫힘(is-closed) / 뒤표지로 닫힘(is-closed-back) 클래스 반영
function setBookClosedState() {
    bookEl.classList.toggle('is-closed', currentSpread === 0);
    bookEl.classList.toggle('is-closed-back', currentSpread === BACK_CLOSED_SPREAD);
}

async function turnPage(delta) {
    if (busy) return;
    const totalLeaves = leaves.length;
    const target = Math.max(0, Math.min(totalLeaves, currentSpread + delta));
    if (target === currentSpread) return;

    busy = true;
    const seq = ++navSeq;
    await loadSpread(target);
    // 로딩 대기 중 슬라이더 등으로 다른 이동이 일어났으면 중단
    if (seq !== navSeq) return;

    const leaf = leaves[delta > 0 ? currentSpread : currentSpread - 1];
    const prevSpread = currentSpread;
    currentSpread = target;

    // Ensure underlying page & moving leaf are visible during flip
    setBookClosedState();
    leaves.forEach((lf, i) => {
        const keepVisible =
            lf === leaf ||
            i === prevSpread - 1 ||
            i === prevSpread ||
            i === currentSpread - 1 ||
            i === currentSpread;
        lf.style.visibility = keepVisible ? 'visible' : 'hidden';
    });

    leaf.style.zIndex = String(totalLeaves + 40);
    leaf.classList.add('in-motion');
    updateNavUI(currentSpread);

    void leaf.offsetWidth;
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            leaf.classList.toggle('flipped', delta > 0);
        });
    });

    clearTimeout(flipTimer);
    const finish = () => {
        if (!busy) return;
        busy = false;
        leaf.classList.remove('in-motion');
        updateDisplay();
        preloadNeighbors();
    };

    leaf.addEventListener('transitionend', (e) => {
        if (e.target === leaf && e.propertyName === 'transform') finish();
    }, { once: true });

    flipTimer = setTimeout(finish, 760);
}

async function goToSpread(targetSpread) {
    const target = Math.max(0, Math.min(MAX_SPREAD, Number(targetSpread)));
    if (target === currentSpread) return;

    if (!busy && Math.abs(target - currentSpread) === 1) {
        turnPage(target - currentSpread);
        return;
    }

    // Cancel any in-flight single-leaf animation and jump directly
    clearTimeout(flipTimer);
    const seq = ++navSeq;
    busy = false;
    leaves.forEach((lf) => {
        lf.classList.remove('in-motion');
        lf.style.transition = 'none';
    });

    await loadSpread(target);
    if (seq !== navSeq) return;
    currentSpread = target;
    updateDisplay();

    void bookEl.offsetWidth;
    requestAnimationFrame(() => {
        leaves.forEach((lf) => { lf.style.transition = ''; });
    });

    preloadNeighbors();
}

// ═══════════════════════════════════════════
//  6. INTRO BUBBLE POP → BOOK TRANSITION
// ═══════════════════════════════════════════

let introPopped = false;
function handleStart(e) {
    if (introPopped) return;
    introPopped = true;

    let popX = window.innerWidth / 2;
    let popY = window.innerHeight / 2;
    if (e && typeof e.clientX === 'number' && (e.clientX !== 0 || e.clientY !== 0)) {
        popX = e.clientX;
        popY = e.clientY;
    } else if (startBtn) {
        const rect = startBtn.getBoundingClientRect();
        popX = rect.left + rect.width / 2;
        popY = rect.top + rect.height / 2;
    }

    playBubblePopAndChime();
    startBGM();
    window._triggerBubblePop?.(popX, popY);

    setTimeout(() => {
        introEl.classList.add('hiding');
        document.body.classList.add('entered');
        appEl.classList.add('visible');
        initSparkles();
    }, 90);

    setTimeout(() => {
        introEl.classList.add('hidden');
        window._stopIntroParticles?.();
    }, 920);
}

startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleStart(e);
});

introEl.addEventListener('click', (e) => {
    handleStart(e);
});

// ═══════════════════════════════════════════
//  7. EVENT HANDLERS
// ═══════════════════════════════════════════

prevBtn.addEventListener('click', () => turnPage(-1));
nextBtn.addEventListener('click', () => turnPage(1));

if (pageSlider) {
    pageSlider.max = String(MAX_SPREAD);

    pageSlider.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        updateNavUI(val, false);
        clearTimeout(sliderDebounce);
        sliderDebounce = setTimeout(() => {
            goToSpread(val);
        }, 70);
    });

    pageSlider.addEventListener('change', (e) => {
        clearTimeout(sliderDebounce);
        goToSpread(Number(e.target.value));
    });
}

document.getElementById('click-prev').addEventListener('click', () => turnPage(-1));
document.getElementById('click-next').addEventListener('click', () => turnPage(1));

window.addEventListener('keydown', (e) => {
    // 인트로 중이거나 슬라이더/입력창에 포커스가 있으면 무시 (이중 이동 방지)
    if (!introPopped || (e.target.closest && e.target.closest('input, textarea, select'))) return;
    if (e.key === 'ArrowRight') turnPage(1);
    if (e.key === 'ArrowLeft') turnPage(-1);
});

let touchX = null;
let touchY = null;
viewerEl.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) {
        touchX = touchY = null;
        return;
    }
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
}, { passive: true });

viewerEl.addEventListener('touchend', (e) => {
    if (touchX === null || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    touchX = touchY = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (e.cancelable) e.preventDefault();
        turnPage(dx < 0 ? 1 : -1);
    }
}, { passive: false });

viewerEl.addEventListener('touchcancel', () => {
    touchX = touchY = null;
});

let dragX = null;
let dragY = null;
viewerEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    dragX = e.clientX;
    dragY = e.clientY;
});

viewerEl.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch' || dragX === null) return;
    const dx = e.clientX - dragX;
    const dy = e.clientY - dragY;
    dragX = dragY = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        turnPage(dx < 0 ? 1 : -1);
    }
});

// ═══════════════════════════════════════════
//  8. INITIALIZATION
// ═══════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
    initBubbleCanvas();
    buildBook();
    if (window.YT && window.YT.Player) {
        initYouTubePlayers();
    }
});
