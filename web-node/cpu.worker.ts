/// <reference lib="webworker" />

const SLICE = 250_000

self.onmessage = (event: MessageEvent<{ id: number; seed: number }>) => {
  const started = performance.now()
  let h = event.data.seed >>> 0
  let rounds = 0
  while (performance.now() - started < 200) {
    for (let i = 0; i < SLICE; i++) {
      h ^= h >>> 16
      h = Math.imul(h, 0x7feb352d)
      h ^= h >>> 15
      h = Math.imul(h, 0x846ca68b)
      h ^= h >>> 16
    }
    rounds += SLICE
  }
  self.postMessage({
    id: event.data.id,
    mix: h >>> 0,
    rounds,
    ms: performance.now() - started,
  })
}
