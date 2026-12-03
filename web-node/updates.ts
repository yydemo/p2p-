export const GENESIS = "0".repeat(64)

export type UpdateBlock = {
  index: number
  prev: string
  seed: string
  cpu: number
  gpu: number
  gpuMode: string
  rounds: number
  hash: string
}

export function assignedSeed() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")
}

export async function sealUpdate(body: Omit<UpdateBlock, "hash">) {
  const encoded = new TextEncoder().encode(JSON.stringify(body))
  const digest = await crypto.subtle.digest("SHA-256", encoded)
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")
  return { ...body, hash }
}
