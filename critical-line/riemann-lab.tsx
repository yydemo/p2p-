import { useEffect, useRef, useState } from "react"
import { CircuitBoard, Cpu, Microchip, Pause, Play, Smartphone } from "lucide-react"
import {
  PEERS,
  SLICE_COUNT,
  SPAN_END,
  T_START,
  WINDOW,
  findZero,
  hardyZ,
  matchKnown,
  quotaOf,
  sliceOwners,
  spanOf,
  windowOf,
} from "@/lib/critical"

const OWNERS = sliceOwners()
const QUOTA = quotaOf(OWNERS)

type Phase = "idle" | "run" | "done"

const CHIP_ICON = {
  phone: Smartphone,
  cpu: Cpu,
  gpu: CircuitBoard,
  tpu: Microchip,
} as const

export function RiemannLab() {
  const stripRef = useRef<HTMLCanvasElement>(null)
  const zeros = useRef<Float64Array>(new Float64Array(SLICE_COUNT))
  const wave = useRef<Float64Array>(new Float64Array(SLICE_COUNT))
  const cursor = useRef(0)
  const loop = useRef(0)
  const [phase, setPhase] = useState<Phase>("idle")
  const [done, setDone] = useState(0)
  const [counts, setCounts] = useState<number[]>(() => PEERS.map(() => 0))
  const [hits, setHits] = useState(0)
  const [matched, setMatched] = useState(0)
  const [last, setLast] = useState<number | null>(null)
  const [lastKnown, setLastKnown] = useState<number | null>(null)

  const paint = (progress: number) => {
    paintStrip(stripRef.current, zeros.current, wave.current, progress)
  }

  useEffect(() => {
    zeros.current.fill(Number.NaN)
    wave.current.fill(0)
    const ro = new ResizeObserver(() => paint(cursor.current))
    if (stripRef.current?.parentElement) ro.observe(stripRef.current.parentElement)
    paint(0)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (phase !== "run") return
    const token = ++loop.current
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const batch = reduce ? SLICE_COUNT : 4
    let raf = 0

    const step = () => {
      if (loop.current !== token) return
      const start = cursor.current
      const end = Math.min(SLICE_COUNT, start + batch)
      let latest: number | null = null
      let known: number | null = null
      for (let i = start; i < end; i++) {
        const { t0, t1 } = windowOf(i)
        const z = findZero(t0, t1)
        zeros.current[i] = z ?? Number.NaN
        wave.current[i] = hardyZ((t0 + t1) / 2, 24)
        if (z != null) {
          latest = z
          const k = matchKnown(z)
          if (k != null) known = k
        }
      }
      cursor.current = end
      const next = PEERS.map(() => 0)
      let hit = 0
      let match = 0
      for (let i = 0; i < end; i++) {
        next[OWNERS[i]] += 1
        const z = zeros.current[i]
        if (!Number.isFinite(z)) continue
        hit += 1
        if (matchKnown(z) != null) match += 1
      }
      setDone(end)
      setCounts(next)
      setHits(hit)
      setMatched(match)
      if (latest != null) {
        setLast(latest)
        setLastKnown(known)
      }
      paint(end)
      if (end < SLICE_COUNT) raf = requestAnimationFrame(step)
      else setPhase("done")
    }

    raf = requestAnimationFrame(step)
    return () => {
      if (loop.current === token) loop.current += 1
      cancelAnimationFrame(raf)
    }
  }, [phase])

  const join = () => {
    if (phase === "run") {
      setPhase("idle")
      return
    }
    if (phase === "done" || cursor.current >= SLICE_COUNT) {
      zeros.current.fill(Number.NaN)
      wave.current.fill(0)
      cursor.current = 0
      setDone(0)
      setCounts(PEERS.map(() => 0))
      setHits(0)
      setMatched(0)
      setLast(null)
      setLastKnown(null)
      paint(0)
    }
    setPhase("run")
  }

  const chips = new Set(PEERS.map((peer) => peer.chip)).size

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4">
        <p className="text-sm font-medium tracking-widest text-critical">p2p- · 昇腾 960 的分法</p>
        <h1 className="font-display text-4xl leading-tight text-ink sm:text-6xl">临界线</h1>
        <p className="max-w-2xl text-lg text-ink">
          不按台数切。找到的手机 CPU、普通 CPU、GPU、TPU 收成一台超节点，按算力切黎曼临界线。
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <Card
          kicker="猜想"
          title="零点必须站在一条线上"
          body="1859 年黎曼说：ζ(s) 在临界带里的零点，实部全都是 1/2。这些点排成一条竖线。素数台阶多出来的振荡，就是这些零点叠出来的。"
        />
        <Card
          kicker="超节点"
          title="很多芯片，一台机器"
          body="昇腾 960 超节点用一套总线把很多卡收成一台逻辑计算机，内存统一编址，单节点可以扩到 4096 卡。这里借的是这个分法，不是那台机器本身。"
        />
        <Card
          kicker="散点"
          title="找到什么就编进来"
          body="不预先生成固定份数。这部手机的 CPU、旁边待机的手机、空闲的 CPU、桌面 GPU、边缘 TPU，谁应答谁进同一台超节点，活按算力分，结果写回同一处。"
        />
      </section>

      <section className="rounded-card border border-line bg-surface p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl">现场核对</h2>
            <p className="mt-1 max-w-xl text-sm text-muted">
              高度 t 从 {T_START} 到 {SPAN_END.toFixed(0)}，每段宽 {WINDOW}。算的是 Hardy 函数 Z(t) 的变号，数值核对，不是那份形式化证明。
            </p>
          </div>
          <button
            type="button"
            onClick={join}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-critical px-5 text-sm font-medium text-paper"
          >
            {phase === "run" ? <Pause size={18} /> : <Play size={18} />}
            {phase === "run" ? "暂停超节点" : phase === "done" ? "再收一次" : "把找到的算力收进来"}
          </button>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="芯片种类" value={String(chips)} hint="手机 / CPU / GPU / TPU" />
          <Stat label="已写回" value={`${done} / ${SLICE_COUNT}`} />
          <Stat label="线上零点" value={String(hits)} />
          <Stat
            label="对上公认表"
            value={`${matched} / 8`}
            hint={
              last == null ? "还没变号" : lastKnown == null ? `最近 ${last.toFixed(3)}，表外` : `最近对上 ${lastKnown.toFixed(3)}`
            }
          />
        </dl>

        <ul className="mt-5 flex flex-col gap-3">
          {PEERS.map((peer, index) => {
            const span = spanOf(OWNERS, index)
            const Icon = CHIP_ICON[peer.chip]
            const width = QUOTA[index] === 0 ? 0 : Math.round((counts[index] / QUOTA[index]) * 100)
            return (
              <li key={peer.id} className="grid grid-cols-[auto_1fr] items-center gap-3">
                <Icon size={18} aria-hidden />
                <div>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span>
                      {peer.label}
                      {peer.local ? " · 本机" : ""}
                    </span>
                    <span className="text-muted">
                      {counts[index]} / {QUOTA[index]}
                      {span ? ` · t ${span.t0.toFixed(1)}–${span.t1.toFixed(1)}` : ""}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                    <div className="h-full bg-critical" style={{ width: `${width}%` }} />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="mt-5">
          <p className="mb-2 text-sm text-muted">临界线 Re = 1/2 · 波是各段中点的 Z(t)，红点是变号</p>
          <div className="h-48 w-full">
            <canvas ref={stripRef} className="h-full w-full" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-xl">和素数怎么接上</h2>
          <p className="mt-2 text-sm text-ink">
            ζ(s) = Σ n^(−s)。零点的高度 t 决定素数计数比光滑曲线多出来的振荡。线外如果真有零点，误差会换一个量级。所以散点算力不扫整条带，只排在 Re = 1/2 上。
          </p>
        </article>
        <article className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-xl">和 p2p- 是同一套</h2>
          <p className="mt-2 text-sm text-ink">
            仓库要的是个人电脑、手机和任何能跑计算的设备，用余额算力做拆分。超节点只负责把这些散点编成一台机器：算力大的多领一段临界线，算完写回同一处。再找到新的 CPU、GPU 或 TPU，就再编进来。
          </p>
        </article>
      </section>
    </main>
  )
}

function Card({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <article className="rounded-card border border-line bg-surface p-5">
      <p className="text-xs font-medium tracking-widest text-critical">{kicker}</p>
      <h2 className="mt-2 font-display text-xl leading-snug">{title}</h2>
      <p className="mt-2 text-sm text-ink">{body}</p>
    </article>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-paper px-3 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-display text-2xl leading-tight">{value}</dd>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  )
}

function fit(canvas: HTMLCanvasElement) {
  const parent = canvas.parentElement
  if (!parent) return null
  const width = parent.clientWidth
  const height = parent.clientHeight
  if (width < 2 || height < 2) return null
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.floor(width * dpr)
  canvas.height = Math.floor(height * dpr)
  const ctx = canvas.getContext("2d")
  if (!ctx) return null
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { ctx, width, height }
}

function paintStrip(
  canvas: HTMLCanvasElement | null,
  found: Float64Array,
  wave: Float64Array,
  progress: number,
) {
  if (!canvas) return
  const box = fit(canvas)
  if (!box) return
  const { ctx, width, height } = box
  ctx.clearRect(0, 0, width, height)
  const pad = 16
  const mid = height * 0.62
  ctx.strokeStyle = "#e3dacb"
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, mid)
  ctx.lineTo(width - pad, mid)
  ctx.stroke()
  ctx.fillStyle = "#6f675e"
  ctx.font = "12px Outfit, sans-serif"
  ctx.fillText("Re = 1/2", pad, mid - 8)
  ctx.fillText(String(T_START), pad, height - 8)
  ctx.fillText(String(Math.round(SPAN_END)), width - pad - 28, height - 8)

  if (progress > 1) {
    ctx.beginPath()
    let started = false
    for (let i = 0; i < progress; i++) {
      const { t0, t1 } = windowOf(i)
      const x = pad + (((t0 + t1) / 2 - T_START) / (SPAN_END - T_START)) * (width - pad * 2)
      const y = mid - wave[i] * 28
      if (!started) {
        ctx.moveTo(x, y)
        started = true
      } else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = "#1c1915"
    ctx.globalAlpha = 0.45
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  ctx.fillStyle = "#9f2d2d"
  for (let i = 0; i < progress; i++) {
    const z = found[i]
    if (!Number.isFinite(z)) continue
    const x = pad + ((z - T_START) / (SPAN_END - T_START)) * (width - pad * 2)
    ctx.beginPath()
    ctx.arc(x, mid, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }
}
