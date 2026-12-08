import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

// An illustration of 360 Space at dusk, drawn in SVG layers in the brand colors: arched windows onto the
// Benghazi skyline, a shelf of colorful books, the red 360 sign, pendant lamps, maroon-draped tables
// with glowing laptops, and people seated and listening, as in the workshops.
// Far layers move a little with the mouse and near layers move more, so the room has depth.
// Clouds and light motes drift by themselves. With reduced motion everything stays still.

const W = 1600
const H = 900

// How far each layer slides (in px) when the mouse goes from the center to an edge. Bigger = nearer to you.
const DEPTH = { wall: 3, windows: 8, beams: 12, shelf: 14, lamps: 22, tables: 34, front: 56, motes: 80 }

function Layer({ depth, children }: { depth: number; children: ReactNode }) {
  // A little bigger than the screen so no edge shows when the layer slides
  return (
    <div
      className="absolute -inset-[6%] will-change-transform"
      style={{ transform: `translate3d(calc(var(--mx, 0) * ${-depth}px), calc(var(--my, 0) * ${-depth * 0.5}px), 0)` }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="size-full" aria-hidden="true">
        {children}
      </svg>
    </div>
  )
}

// A soft cloud seen through a window: shaded underside, lit body, bright top edge
const PUFFS: [number, number, number][] = [
  [0, 0, 26],
  [32, -13, 34],
  [70, -5, 29],
  [100, 5, 21],
]
function Cloud({ x, y, s = 1, drift = 40, delay = 0 }: { x: number; y: number; s?: number; drift?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="ghibli-drift" style={{ animationDuration: `${drift}s`, animationDelay: `${-delay}s` }}>
        <g fill="#b23d30">{PUFFS.map(([cx, cy, r]) => <circle key={`s${cx}`} cx={cx} cy={cy + 8} r={r} />)}</g>
        <g fill="#ff9d6e">{PUFFS.map(([cx, cy, r]) => <circle key={`b${cx}`} cx={cx} cy={cy} r={r} />)}</g>
        <g fill="#ffd8ae">{PUFFS.map(([cx, cy, r]) => <circle key={`h${cx}`} cx={cx - 5} cy={cy - 7} r={r * 0.58} />)}</g>
      </g>
    </g>
  )
}

// Rooftops outside the window: flat-roofed blocks, one dome, one palm
function Skyline({ x, base, w }: { x: number; base: number; w: number }) {
  const blocks: [number, number, number][] = [
    [0.02, 0.2, 46], [0.2, 0.16, 70], [0.34, 0.22, 52], [0.55, 0.14, 84], [0.68, 0.2, 58], [0.86, 0.14, 44],
  ]
  return (
    <g>
      {blocks.map(([dx, bw, bh]) => (
        <g key={dx}>
          <rect x={x + dx * w} y={base - bh} width={bw * w} height={bh} fill="#3a1213" />
          <rect x={x + dx * w + bw * w * 0.3} y={base - bh + 10} width="6" height="9" fill="#ffcf7a" opacity="0.9" />
        </g>
      ))}
      <path d={`M${x + w * 0.34} ${base - 52} a${w * 0.11} ${w * 0.11} 0 0 1 ${w * 0.22} 0 z`} fill="#3a1213" />
      <g transform={`translate(${x + w * 0.9} ${base - 44})`} fill="#2a0c0d">
        <path d="M-2 0 Q 0 -22 -1 -42 L2 -42 Q 3 -22 3 0 Z" />
        {[-60, -20, 25, 65].map((a) => (
          <path key={a} d="M0 -42 Q 12 -56 32 -44 Q 14 -50 0 -42 Z" transform={`rotate(${a} 0 -42)`} />
        ))}
      </g>
    </g>
  )
}

function ArchWindow({ id, x, y, w, h }: { id: string; x: number; y: number; w: number; h: number }) {
  const r = w / 2
  const arch = `M${x} ${y + h} V${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h} Z`
  return (
    <g>
      <clipPath id={`gh-clip-${id}`}>
        <path d={arch} />
      </clipPath>
      <g clipPath={`url(#gh-clip-${id})`}>
        <rect x={x} y={y} width={w} height={h} fill="url(#gh-win-sky)" />
        <circle cx={x + w * 0.62} cy={y + h * 0.7} r="60" fill="url(#gh-win-glow)" />
        <circle cx={x + w * 0.62} cy={y + h * 0.7} r="17" fill="#ffeacc" />
        <Cloud x={x + w * 0.12} y={y + h * 0.3} s={0.8} drift={48} delay={6} />
        <Cloud x={x + w * 0.5} y={y + h * 0.5} s={0.6} drift={58} delay={18} />
        <Skyline x={x} base={y + h} w={w} />
      </g>
      <path d={arch} fill="none" stroke="#190908" strokeWidth="12" />
      <path d={`M${x + r} ${y} V${y + h}`} stroke="#190908" strokeWidth="6" />
      <path d={`M${x} ${y + h * 0.55} H${x + w}`} stroke="#190908" strokeWidth="6" />
      <rect x={x - 16} y={y + h} width={w + 32} height="14" rx="3" fill="#2a0f0d" />
    </g>
  )
}

const BOOK_COLORS = ["#d92b2b", "#f0743f", "#e8b04a", "#5c8a3a", "#f3e2c9", "#b52a24", "#ff9a58", "#8a2230", "#e8b04a", "#6f9a47"]

function Lamp({ x, len }: { x: number; len: number }) {
  return (
    <g>
      <circle cx={x} cy={len + 44} r="150" fill="url(#gh-lamp-glow)" />
      <line x1={x} y1="0" x2={x} y2={len} stroke="#160707" strokeWidth="3" />
      <path d={`M${x - 36} ${len + 36} Q ${x} ${len - 16} ${x + 36} ${len + 36} Z`} fill="#ff9a58" />
      <path d={`M${x - 36} ${len + 36} Q ${x - 10} ${len - 6} ${x + 14} ${len + 4} Q ${x - 8} ${len + 14} ${x - 36} ${len + 36} Z`} fill="#ffc080" opacity="0.7" />
      <ellipse cx={x} cy={len + 37} rx="36" ry="6" fill="#ffe3b0" />
    </g>
  )
}

// A person seen from behind, with a warm rim light from the lamps. `hijab` swaps the hair for a draped scarf.
function Person({ x, y, s = 1, hijab = false, fill = "#1b0809" }: { x: number; y: number; s?: number; hijab?: boolean; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-54 0 Q -54 -54 0 -60 Q 54 -54 54 0 Z" fill={fill} />
      {hijab ? (
        <path d="M-32 -58 Q -36 -108 0 -112 Q 36 -108 32 -58 Q 40 -40 0 -34 Q -40 -40 -32 -58 Z" fill={fill} />
      ) : (
        <>
          <rect x="-10" y="-72" width="20" height="16" fill={fill} />
          <circle cx="0" cy="-88" r="25" fill={fill} />
        </>
      )}
      <path d="M-54 0 Q -54 -54 0 -60 Q 54 -54 54 0" fill="none" stroke="#ff9a58" strokeOpacity="0.4" strokeWidth="2.5" />
      <path d={hijab ? "M-32 -58 Q -36 -108 0 -112 Q 36 -108 32 -58" : "M-25 -88 A25 25 0 0 1 25 -88"} fill="none" stroke="#ffb878" strokeOpacity="0.45" strokeWidth="2.5" />
    </g>
  )
}

function Laptop({ x, y, w = 78 }: { x: number; y: number; w?: number }) {
  const h = w * 0.62
  return (
    <g>
      <rect x={x - w / 2 - 6} y={y - h - 6} width={w + 12} height={h + 6} rx="5" fill="#180909" />
      <rect x={x - w / 2} y={y - h} width={w} height={h - 2} rx="2" fill="url(#gh-screen)" />
      {[0.22, 0.4, 0.58, 0.76].map((t) => (
        <rect key={t} x={x - w / 2 + 8} y={y - h + h * t * 0.9} width={w * (0.3 + ((t * 10) % 3) * 0.14)} height="3" rx="1.5" fill="#7a3a2a" opacity="0.45" />
      ))}
      <rect x={x - w / 2 - 12} y={y - 2} width={w + 24} height="5" rx="2.5" fill="#241010" />
    </g>
  )
}

const MOTES: [number, number][] = [
  [150, 300], [300, 520], [470, 640], [620, 330], [770, 700], [900, 280], [1040, 560], [1180, 660],
  [1300, 340], [1430, 500], [1500, 700], [240, 760], [700, 450], [1100, 760], [1350, 260], [90, 480],
]

export function GhibliSceneBackground({ className }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null)

  // Mouse position, from -1 (left/top) to 1 (right/bottom), eased so the scene glides instead of jumping
  useEffect(() => {
    const root = rootRef.current
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    let frame = 0
    let x = 0
    let y = 0
    let targetX = 0
    let targetY = 0

    const onMove = (event: PointerEvent) => {
      targetX = (event.clientX / window.innerWidth) * 2 - 1
      targetY = (event.clientY / window.innerHeight) * 2 - 1
    }
    const tick = () => {
      x += (targetX - x) * 0.06
      y += (targetY - y) * 0.06
      root.style.setProperty("--mx", x.toFixed(4))
      root.style.setProperty("--my", y.toFixed(4))
      frame = requestAnimationFrame(tick)
    }

    window.addEventListener("pointermove", onMove)
    frame = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener("pointermove", onMove)
      cancelAnimationFrame(frame)
    }
  }, [])

  const BACK_ROW = [
    { x: 170, hijab: false },
    { x: 420, hijab: true },
    { x: 700, hijab: false },
    { x: 960, hijab: false },
    { x: 1220, hijab: true },
    { x: 1450, hijab: false },
  ]

  return (
    <div ref={rootRef} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {/* Back wall: deep maroon, a little lighter toward the floor */}
      <Layer depth={DEPTH.wall}>
        <defs>
          <linearGradient id="gh-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1f0a0a" />
            <stop offset="0.5" stopColor="#3f1213" />
            <stop offset="1" stopColor="#5a1a1a" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill="url(#gh-wall)" />
        <rect y="470" width={W} height="6" fill="#2a0e0e" opacity="0.6" />
      </Layer>

      {/* Two arched windows with Benghazi at dusk outside */}
      <Layer depth={DEPTH.windows}>
        <defs>
          <linearGradient id="gh-win-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a0d12" />
            <stop offset="0.35" stopColor="#b52a24" />
            <stop offset="0.7" stopColor="#f0743f" />
            <stop offset="1" stopColor="#ffc589" />
          </linearGradient>
          <radialGradient id="gh-win-glow">
            <stop offset="0" stopColor="#ffc27a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ff8a4c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ArchWindow id="l" x={36} y={300} w={196} h={330} />
        <ArchWindow id="r" x={1372} y={300} w={196} h={330} />
      </Layer>

      {/* Soft light falling from the windows into the room */}
      <Layer depth={DEPTH.beams}>
        <defs>
          <linearGradient id="gh-beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffb878" stopOpacity="0.2" />
            <stop offset="1" stopColor="#ffb878" stopOpacity="0" />
          </linearGradient>
        </defs>
        <filter id="gh-beam-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
        <g filter="url(#gh-beam-soft)">
          <path d="M232 340 L760 520 L760 900 L232 640 Z" fill="url(#gh-beam)" />
          <path d="M1372 340 L840 520 L840 900 L1372 640 Z" fill="url(#gh-beam)" opacity="0.8" />
        </g>
      </Layer>

      {/* Wall: bunting, the red 360 sign, and a shelf of colorful books */}
      <Layer depth={DEPTH.shelf}>
        <defs>
          <radialGradient id="gh-sign-glow">
            <stop offset="0" stopColor="#ee2130" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ee2130" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Bunting along the top */}
        <path d="M-20 50 Q 800 170 1620 50" fill="none" stroke="#160707" strokeWidth="2" opacity="0.6" />
        {Array.from({ length: 12 }, (_, i) => {
          // Start and end away from the corners, where the header buttons are
          const t = 0.13 + i * 0.065
          const px = (1 - t) * (1 - t) * -20 + 2 * (1 - t) * t * 800 + t * t * 1620
          const py = (1 - t) * (1 - t) * 50 + 2 * (1 - t) * t * 170 + t * t * 50
          return <path key={i} d={`M${px - 14} ${py} L${px + 14} ${py} L${px} ${py + 34} Z`} fill={["#ee2130", "#ff8a4c", "#ffd8ae", "#b52a24"][i % 4]} opacity="0.9" />
        })}
        {/* The sign */}
        <circle cx="800" cy="168" r="150" fill="url(#gh-sign-glow)" />
        <rect x="738" y="134" width="124" height="68" rx="14" fill="#ee2130" />
        <rect x="744" y="140" width="112" height="56" rx="10" fill="none" stroke="#ffd8ae" strokeOpacity="0.5" strokeWidth="2" />
        <text x="800" y="186" textAnchor="middle" fontFamily="Tajawal, sans-serif" fontWeight="800" fontSize="44" fill="#fff4e4">
          360
        </text>
        {/* Shelf */}
        <rect x="190" y="236" width="1220" height="10" rx="2" fill="#2a0f0d" />
        <rect x="190" y="246" width="1220" height="4" fill="#160707" opacity="0.5" />
        {Array.from({ length: 52 }, (_, i) => {
          const bx = 204 + i * 23
          if (bx > 690 && bx < 900) return null
          const bh = 38 + ((i * 17) % 34)
          const bw = 14 + ((i * 7) % 9)
          return (
            <g key={i} transform={i % 11 === 5 ? `rotate(8 ${bx} 236)` : undefined}>
              <rect x={bx} y={236 - bh} width={bw} height={bh} rx="2" fill={BOOK_COLORS[(i * 3) % BOOK_COLORS.length]} />
              <rect x={bx + 2} y={236 - bh + 8} width={bw - 4} height="3" fill="#fff4e4" opacity="0.5" />
            </g>
          )
        })}
      </Layer>

      {/* Pendant lamps */}
      <Layer depth={DEPTH.lamps}>
        <defs>
          <radialGradient id="gh-lamp-glow">
            <stop offset="0" stopColor="#ffc27a" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ff8a4c" stopOpacity="0" />
          </radialGradient>
        </defs>
        {[[300, 70], [560, 110], [1040, 110], [1300, 70]].map(([lx, len]) => (
          <Lamp key={lx} x={lx} len={len} />
        ))}
      </Layer>

      {/* The room: maroon-draped tables with glowing laptops, and people seated in rows, seen from behind */}
      <Layer depth={DEPTH.tables}>
        <defs>
          <linearGradient id="gh-screen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff0d6" />
            <stop offset="1" stopColor="#ffc58a" />
          </linearGradient>
          <radialGradient id="gh-screen-glow">
            <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.4" />
            <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect y="748" width={W} height="160" fill="#6a1822" />
        <rect y="742" width={W} height="10" fill="#9b2a36" />
        {BACK_ROW.map((p) => (
          <circle key={`g${p.x}`} cx={p.x + 78} cy={718} r="80" fill="url(#gh-screen-glow)" />
        ))}
        {BACK_ROW.map((p) => (
          <Laptop key={`l${p.x}`} x={p.x + 78} y={744} />
        ))}
        {BACK_ROW.map((p) => (
          <Person key={p.x} x={p.x} y={840} s={1.1} hijab={p.hijab} fill="#1a0809" />
        ))}
      </Layer>

      {/* Nearest: the front table's cloth, and large blurred figures in the corners like in the photos */}
      <Layer depth={DEPTH.front}>
        <defs>
          <filter id="gh-soft" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
          <linearGradient id="gh-cloth" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7a1b26" />
            <stop offset="1" stopColor="#4a0f17" />
          </linearGradient>
        </defs>
        <rect y="838" width={W} height="80" fill="url(#gh-cloth)" />
        <rect y="832" width={W} height="9" fill="#a5303c" />
        {Array.from({ length: 26 }, (_, i) => (
          <path key={i} d={`M${i * 64 + 20} 841 q 6 30 -2 60`} stroke="#3a0b12" strokeWidth="5" fill="none" opacity="0.5" />
        ))}
        <g filter="url(#gh-soft)">
          <Person x={92} y={930} s={2.3} fill="#0d0405" />
          <Person x={1500} y={930} s={2.3} hijab fill="#0d0405" />
        </g>
      </Layer>

      {/* Light motes floating in the warm air, closest to you */}
      <Layer depth={DEPTH.motes}>
        {MOTES.map(([cx, cy], i) => (
          <g key={i} className="ghibli-firefly" style={{ animationDuration: `${5 + (i % 5)}s`, animationDelay: `${-i * 0.9}s` }}>
            <circle cx={cx} cy={cy} r="9" fill="#ffc977" opacity="0.16" />
            <circle cx={cx} cy={cy} r="2.4" fill="#ffe2a3" />
          </g>
        ))}
      </Layer>
    </div>
  )
}

export default GhibliSceneBackground
