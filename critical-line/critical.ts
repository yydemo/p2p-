/** Hardy Z on the critical line. Work is split across a supernode of whatever chips are found. */

export const T_START = 12
export const WINDOW = 0.28
export const SLICE_COUNT = 170

const KNOWN = [
  14.134725, 21.02204, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719,
  43.327073,
]

export type Chip = "phone" | "cpu" | "gpu" | "tpu"

export type Peer = {
  id: string
  chip: Chip
  label: string
  /** Relative throughput. The supernode cuts the line by this, not by headcount. */
  weight: number
  local?: boolean
}

/** Idle chips this supernode can see. Not a fixed fleet of 960. */
export const PEERS: Peer[] = [
  { id: "phone-here", chip: "phone", label: "这部手机的 CPU", weight: 1, local: true },
  { id: "phone-idle", chip: "phone", label: "另一部待机手机", weight: 1 },
  { id: "cpu-laptop", chip: "cpu", label: "笔记本空闲 CPU", weight: 2 },
  { id: "cpu-room", chip: "cpu", label: "机房闲置 CPU", weight: 3 },
  { id: "gpu-desk", chip: "gpu", label: "桌面 GPU", weight: 6 },
  { id: "tpu-edge", chip: "tpu", label: "边缘 TPU", weight: 4 },
]

export function sliceOwners(count = SLICE_COUNT): number[] {
  const total = PEERS.reduce((sum, peer) => sum + peer.weight, 0)
  const owners = new Array<number>(count)
  let at = 0
  PEERS.forEach((peer, index) => {
    const share = Math.round((peer.weight / total) * count)
    const n = index === PEERS.length - 1 ? count - at : Math.min(share, count - at)
    for (let k = 0; k < n && at < count; k++) owners[at++] = index
  })
  return owners
}

export function quotaOf(owners: number[]): number[] {
  const quota = PEERS.map(() => 0)
  for (const owner of owners) quota[owner] += 1
  return quota
}

export function spanOf(owners: number[], peer: number) {
  let first = -1
  let last = -1
  for (let i = 0; i < owners.length; i++) {
    if (owners[i] !== peer) continue
    if (first < 0) first = i
    last = i
  }
  if (first < 0) return null
  return { t0: windowOf(first).t0, t1: windowOf(last).t1 }
}

export function windowOf(index: number) {
  const t0 = T_START + index * WINDOW
  return { t0, t1: t0 + WINDOW }
}

function theta(t: number) {
  return (t / 2) * Math.log(t / (2 * Math.PI)) - t / 2 - Math.PI / 8 + 1 / (48 * t)
}

/** Hardy Z(t): real on Re(s)=1/2, same zeros as ζ(1/2+it). */
export function hardyZ(t: number, terms = 48): number {
  let re = 0
  let im = 0
  for (let n = 1; n <= terms; n++) {
    const amp = (n & 1 ? 1 : -1) / Math.sqrt(n)
    const ang = t * Math.log(n)
    re += amp * Math.cos(ang)
    im -= amp * Math.sin(ang)
  }
  const twoRe = Math.SQRT2 * Math.cos(-t * Math.LN2)
  const twoIm = Math.SQRT2 * Math.sin(-t * Math.LN2)
  const dRe = 1 - twoRe
  const dIm = -twoIm
  const den = dRe * dRe + dIm * dIm
  const zRe = (re * dRe + im * dIm) / den
  const zIm = (im * dRe - re * dIm) / den
  const th = theta(t)
  return zRe * Math.cos(th) - zIm * Math.sin(th)
}

/** First sign change inside [t0, t1], or null. */
export function findZero(t0: number, t1: number): number | null {
  const steps = 4
  let prevT = t0
  let prevZ = hardyZ(prevT)
  for (let s = 1; s <= steps; s++) {
    const t = t0 + ((t1 - t0) * s) / steps
    const z = hardyZ(t)
    if (prevZ * z < 0) {
      let a = prevT
      let b = t
      let za = prevZ
      for (let k = 0; k < 8; k++) {
        const m = (a + b) / 2
        const zm = hardyZ(m, 80)
        if (za * zm <= 0) b = m
        else {
          a = m
          za = zm
        }
      }
      return (a + b) / 2
    }
    prevT = t
    prevZ = z
  }
  return null
}

export function matchKnown(t: number): number | null {
  for (const k of KNOWN) {
    if (Math.abs(k - t) < 0.08) return k
  }
  return null
}

export const SPAN_END = T_START + SLICE_COUNT * WINDOW
