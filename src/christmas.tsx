import { CSSProperties, useEffect, useRef, useState } from 'react';

/* Christmas theme. Turns itself on from 1 December to 6 January, so nothing needs
   changing next year. Set FORCE to true or false to override the dates. */
const FORCE: boolean | null = null;

export function isChristmasSeason(d = new Date()) {
  if (FORCE !== null) return FORCE;
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}

export const XMAS = isChristmasSeason();

const SNOW_KEY = 'ttbSnow';

export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(() => {
    try { return localStorage.getItem(SNOW_KEY) !== 'off'; } catch { return true; }
  });

  useEffect(() => {
    try { localStorage.setItem(SNOW_KEY, on ? 'on' : 'off'); } catch { /* storage blocked */ }
    const canvas = ref.current;
    if (!on || !canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const count = Math.round(Math.min(110, Math.max(40, w / 14)));
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.4,
      s: 0.35 + Math.random() * 0.9, d: Math.random() * Math.PI * 2, o: 0.35 + Math.random() * 0.55,
    }));
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.o})`; ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis); ctx.clearRect(0, 0, w, h); };
  }, [on]);

  return <>
    <canvas ref={ref} className="xmas-snow" aria-hidden="true" />
    <button className="xmas-snow-toggle" onClick={() => setOn(!on)} aria-pressed={on} title={on ? 'Turn snow off' : 'Turn snow on'}>
      <span aria-hidden="true">❄</span>{on ? 'Snow off' : 'Snow on'}
    </button>
  </>;
}

const BULBS = ['#e5383b', '#f2c160', '#2fbf71', '#4aa8ff', '#f2c160'];

export function Lights() {
  return <div className="xmas-lights" aria-hidden="true">
    <svg viewBox="0 0 1600 34" preserveAspectRatio="none" className="xmas-wire"><path d="M0 4 Q 50 22 100 4 T 200 4 T 300 4 T 400 4 T 500 4 T 600 4 T 700 4 T 800 4 T 900 4 T 1000 4 T 1100 4 T 1200 4 T 1300 4 T 1400 4 T 1500 4 T 1600 4" fill="none" stroke="#2a2b2e" strokeWidth="2" /></svg>
    <div className="xmas-bulbs">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ ['--c' as string]: BULBS[i % BULBS.length], ['--i' as string]: i % 5 } as CSSProperties} />)}</div>
  </div>;
}

export function SantaHat({ className = '' }: { className?: string }) {
  return <svg className={`xmas-hat ${className}`} viewBox="0 0 64 52" aria-hidden="true">
    <path d="M8 40 C 14 18, 30 4, 46 8 C 54 10, 58 18, 60 28 L 54 30 C 50 22, 46 18, 42 18 C 40 26, 40 34, 42 40 Z" fill="#d62f35" />
    <path d="M42 18 C 46 18, 50 22, 54 30" fill="none" stroke="#a51f25" strokeWidth="2" />
    <circle cx="58" cy="32" r="6" fill="#f7f7f5" />
    <rect x="4" y="37" width="44" height="12" rx="6" fill="#f7f7f5" />
  </svg>;
}

export function Holly() {
  return <svg className="xmas-holly" viewBox="0 0 40 24" aria-hidden="true">
    <path d="M20 14 C 14 4, 6 6, 2 4 C 5 8, 3 11, 6 13 C 4 16, 8 18, 9 20 C 12 16, 17 17, 20 14 Z" fill="#2f8f4e" />
    <path d="M20 14 C 26 4, 34 6, 38 4 C 35 8, 37 11, 34 13 C 36 16, 32 18, 31 20 C 28 16, 23 17, 20 14 Z" fill="#267a42" />
    <circle cx="17" cy="16" r="3.2" fill="#d62f35" /><circle cx="23" cy="16" r="3.2" fill="#e5383b" /><circle cx="20" cy="11.5" r="3.2" fill="#c42a30" />
  </svg>;
}

export function Tree() {
  return <svg className="xmas-tree" viewBox="0 0 120 170" aria-hidden="true">
    <defs><linearGradient id="xt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2c8a4f" /><stop offset="1" stopColor="#14532d" /></linearGradient></defs>
    <rect x="52" y="146" width="16" height="20" rx="2" fill="#5b3a22" />
    <path d="M60 18 L 92 70 L 76 70 L 104 112 L 84 112 L 114 150 L 6 150 L 36 112 L 16 112 L 44 70 L 28 70 Z" fill="url(#xt)" />
    <path d="M36 66 Q 60 80 86 64 M 26 108 Q 60 126 96 106 M 18 146 Q 60 160 104 144" fill="none" stroke="#f2c160" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
    {[[48, 58, '#e5383b'], [72, 76, '#f2c160'], [40, 94, '#4aa8ff'], [80, 100, '#e5383b'], [58, 120, '#f2c160'], [30, 136, '#e5383b'], [92, 134, '#4aa8ff'], [64, 92, '#2fbf71']].map(([x, y, c], i) =>
      <circle key={i} cx={x as number} cy={y as number} r="4.5" fill={c as string} className="xmas-bauble" style={{ ['--i' as string]: i } as CSSProperties} />)}
    <path d="M60 2 L 64 13 L 76 13 L 66 20 L 70 31 L 60 24 L 50 31 L 54 20 L 44 13 L 56 13 Z" fill="#f2c160" className="xmas-star" />
  </svg>;
}

export function SnowDrift() {
  return <svg className="xmas-drift" viewBox="0 0 1600 40" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 40 L0 22 Q 60 6 140 18 T 300 14 T 460 20 T 640 10 T 820 20 T 980 12 T 1160 20 T 1340 10 T 1500 18 L 1600 14 L 1600 40 Z" fill="#f3f5f8" />
  </svg>;
}
