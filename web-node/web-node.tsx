import { useEffect, useRef, useState } from "react"
import { Cpu, Pause, Play } from "lucide-react"
import { openGpu, type GpuMode } from "@/lib/gpu-mix"
import { GENESIS, assignedSeed, sealUpdate, type UpdateBlock } from "@/lib/updates"

type Phase = "idle" | "run"

type CpuReply = { id: number; mix: number; rounds: number; ms: number }

export function WebNode() {
  const running = useRef(false)
  const generation = useRef(0)
  const job = useRef(0)
  const tip = useRef({ height: 0, prev: GENESIS, rounds: 0, started: 0 })
  const workerRef = useRef<Worker | null>(null)
  const waitCpu = useRef<((reply: CpuReply) => void) | null>(null)
  const lastBeat = useRef(0)
  const [phase, setPhase] = useState<Phase>("idle")
  const [height, setHeight] = useState(0)
  const [rate, setRate] = useState(0)
  const [blocks, setBlocks] = useState<UpdateBlock[]>([])
  const [gpuMode, setGpuMode] = useState<GpuMode | "idle">("idle")
  const [hidden, setHidden] = useState(false)
  const [stalled, setStalled] = useState(false)
  const [seed, setSeed] = useState("等待点击")

  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener("visibilitychange", onVis)
    const timer = window.setInterval(() => {
      if (!running.current || !document.hidden) {
        setStalled(false)
        return
      }
      setStalled(performance.now() - lastBeat.current > 3000)
    }, 400)
    return () => {
      document.removeEventListener("visibilitychange", onVis)
      window.clearInterval(timer)
      running.current = false
      workerRef.current?.terminate()
    }
  }, [])

  const ensureWorker = () => {
    if (workerRef.current) return workerRef.current
    const worker = new Worker(new URL("../workers/cpu.worker.ts", import.meta.url), { type: "module" })
    worker.onmessage = (event: MessageEvent<CpuReply>) => {
      lastBeat.current = performance.now()
      waitCpu.current?.(event.data)
    }
    workerRef.current = worker
    return worker
  }

  const pump = async (gpu: ReturnType<typeof openGpu>, token: number) => {
    const worker = ensureWorker()
    while (running.current && generation.current === token) {
      const id = ++job.current
      const data = assignedSeed()
      setSeed(data)
      const cpu = new Promise<CpuReply>((resolve) => {
        waitCpu.current = resolve
        worker.postMessage({ id, seed: Number.parseInt(data.slice(0, 8), 16) })
      })
      const [cpuResult, gpuResult] = await Promise.all([cpu, gpu.mix(id)])
      if (!running.current || generation.current !== token || cpuResult.id !== id) return
      const next = tip.current.height + 1
      const block = await sealUpdate({
        index: next,
        prev: tip.current.prev,
        seed: data,
        cpu: cpuResult.mix,
        gpu: gpuResult.sum,
        gpuMode: gpuResult.mode,
        rounds: cpuResult.rounds,
      })
      tip.current = {
        height: next,
        prev: block.hash,
        rounds: tip.current.rounds + cpuResult.rounds,
        started: tip.current.started,
      }
      const elapsed = (performance.now() - tip.current.started) / 1000
      setHeight(next)
      setRate(elapsed > 0 ? tip.current.rounds / elapsed : 0)
      setGpuMode(gpuResult.mode)
      setBlocks((list) => [block, ...list].slice(0, 5))
    }
  }

  const join = () => {
    if (phase === "run") {
      running.current = false
      generation.current += 1
      setPhase("idle")
      return
    }
    const token = ++generation.current
    running.current = true
    tip.current.started = performance.now()
    tip.current.rounds = 0
    lastBeat.current = performance.now()
    setPhase("run")
    void pump(openGpu(), token)
  }

  const gpuLabel = gpuMode === "webgpu" ? "GPU · WebGPU" : gpuMode === "webgl" ? "GPU · WebGL" : gpuMode === "none" ? "GPU 不可用" : "GPU 待命"

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4">
        <p className="text-sm font-medium tracking-widest text-critical">p2p- · 不用安装</p>
        <h1 className="font-display text-4xl leading-tight sm:text-6xl">页算</h1>
        <p className="max-w-2xl text-lg">
          以前要在手机或笔记本上装软件。现在打开这个网页，点一下，这台设备的 CPU 和 GPU 就用来写更新。
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <Card
          kicker="加入"
          title="点一下就进页"
          body="没有 App，也没有安装包。手机、平板、笔记本都用浏览器打开。点加入之后，人还留在这个页面里，算力就一直开着。"
        />
        <Card
          kicker="分配"
          title="像链上游戏领一块数据"
          body="每次更新先发来一小段数据。这台设备把它算完，结果哈希接上上一块，链就长高一截。这就是更新，不是去挖币。"
        />
        <Card
          kicker="算力"
          title="用得到的才调用"
          body="CPU 用页面里的 Worker。GPU 用 WebGPU，没有就退回 WebGL。TPU 没有给网页的接口，所以页面不会假装在用 TPU。"
        />
      </section>

      <section className="rounded-card border border-line bg-surface p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl">这台设备</h2>
            <p className="mt-1 max-w-xl text-sm text-muted">
              当前数据 {seed.slice(0, 16)}
              {seed.length > 16 ? "…" : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={join}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-critical px-5 text-sm font-medium text-paper"
          >
            {phase === "run" ? <Pause size={18} /> : <Play size={18} />}
            {phase === "run" ? "暂停" : "点击加入"}
          </button>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="链高" value={String(height)} hint="每算完一块就更新" />
          <Stat label="CPU" value={rate === 0 ? "—" : formatRate(rate)} hint="Worker 正在混算" />
          <Stat label="图形" value={phase === "run" ? gpuLabel : "未加入"} />
          <Stat label="TPU" value="网页不可用" hint="浏览器没有这个接口" />
        </dl>

        <ul className="mt-5 flex flex-col gap-2">
          {blocks.length === 0 ? (
            <li className="rounded-2xl border border-line bg-paper px-3 py-3 text-sm text-muted">还没有更新。点加入后，链从这里开始长。</li>
          ) : (
            blocks.map((block) => (
              <li key={block.hash} className="rounded-2xl border border-line bg-paper px-3 py-3 text-sm">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Cpu size={16} /> 更新 #{block.index}
                </span>
                <p className="mt-1 break-all text-muted">
                  {block.prev.slice(0, 8)} → {block.hash.slice(0, 16)} · {block.gpuMode}
                </p>
              </li>
            ))
          )}
        </ul>
      </section>

      <article className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-xl">HTML5 能不能在后台算</h2>
        <p className="mt-2 text-sm">
          能打开就算，不用安装。页面留在前台，CPU 和 GPU 都会工作。切到别的标签时，CPU 的 Worker 在桌面浏览器里通常还继续；GPU 经常会被停掉。手机锁屏或系统把浏览器挂起之后，网页就不能再算，这是系统限制，不是再装一个 App 才能绕过的那种计算。
        </p>
        <p className="mt-3 text-sm text-muted">
          {phase !== "run"
            ? "还没加入。"
            : hidden
              ? stalled
                ? "页面已在后台，而且计算停了。多半是浏览器把这个标签冻住了。"
                : "页面在后台，CPU 仍在写更新。"
              : "页面在前台，CPU 和 GPU 都在写更新。"}
        </p>
      </article>
    </main>
  )
}

function Card({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <article className="rounded-card border border-line bg-surface p-5">
      <p className="text-xs font-medium tracking-widest text-critical">{kicker}</p>
      <h2 className="mt-2 font-display text-xl leading-snug">{title}</h2>
      <p className="mt-2 text-sm">{body}</p>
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

function formatRate(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M 次/秒`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k 次/秒`
  return `${Math.round(n)} 次/秒`
}
