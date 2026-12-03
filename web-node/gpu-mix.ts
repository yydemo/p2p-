type GpuNav = Navigator & { gpu?: { requestAdapter: () => Promise<GpuAdapter | null> } }
type GpuAdapter = { requestDevice: () => Promise<GpuDevice> }
type GpuDevice = {
  createShaderModule: (desc: { code: string }) => unknown
  createComputePipeline: (desc: unknown) => GpuPipeline
  createBuffer: (desc: { size: number; usage: number }) => GpuBuffer
  createBindGroup: (desc: unknown) => unknown
  createCommandEncoder: () => GpuEncoder
  queue: { writeBuffer: (b: GpuBuffer, o: number, d: Uint32Array) => void; submit: (c: unknown[]) => void }
  destroy: () => void
}
type GpuPipeline = { getBindGroupLayout: (i: number) => unknown }
type GpuBuffer = { destroy: () => void; mapAsync?: (m: number) => Promise<void>; getMappedRange?: () => ArrayBuffer; unmap?: () => void }
type GpuEncoder = {
  beginComputePass: () => { setPipeline: (p: unknown) => void; setBindGroup: (i: number, b: unknown) => void; dispatchWorkgroups: (n: number) => void; end: () => void }
  copyBufferToBuffer: (a: GpuBuffer, ao: number, b: GpuBuffer, bo: number, n: number) => void
  finish: () => unknown
}

const USAGE = { STORAGE: 0x80, COPY_SRC: 0x4, COPY_DST: 0x8, MAP_READ: 0x1 }

export type GpuMode = "webgpu" | "webgl" | "none"

export type GpuMix = { sum: number; mode: GpuMode }

type Session = {
  mix: (seed: number) => Promise<GpuMix>
}

export function openGpu(): Session {
  let device: GpuDevice | null = null
  let pipeline: GpuPipeline | null = null

  async function mix(seed: number): Promise<GpuMix> {
    try {
      const web = await mixWebGpu(seed)
      if (web) return web
    } catch {
      device = null
      pipeline = null
    }
    const gl = mixWebGl(seed)
    if (gl) return gl
    return { sum: 0, mode: "none" }
  }

  async function mixWebGpu(seed: number): Promise<GpuMix | null> {
    const gpu = (navigator as GpuNav).gpu
    if (!gpu) return null
    if (!device || !pipeline) {
      const adapter = await gpu.requestAdapter()
      if (!adapter) return null
      device = await adapter.requestDevice()
      pipeline = device.createComputePipeline({
        layout: "auto",
        compute: {
          module: device.createShaderModule({
            code: `
              @group(0) @binding(0) var<storage, read_write> data: array<u32>;
              @compute @workgroup_size(64)
              fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
                let i = gid.x;
                if (i >= arrayLength(&data)) { return; }
                var x = data[i];
                for (var r = 0u; r < 48u; r++) {
                  x ^= x >> 16u;
                  x *= 0x7feb352du;
                  x ^= x >> 15u;
                  x *= 0x846ca68bu;
                  x ^= x >> 16u;
                }
                data[i] = x;
              }
            `,
          }),
          entryPoint: "main",
        },
      })
    }
    const current = device
    const pipe = pipeline
    if (!current || !pipe) return null
    const n = 4096
    const src = new Uint32Array(n)
    for (let i = 0; i < n; i++) src[i] = (seed + i * 0x9e3779b9) >>> 0
    const storage = current.createBuffer({
      size: src.byteLength,
      usage: USAGE.STORAGE | USAGE.COPY_DST | USAGE.COPY_SRC,
    })
    current.queue.writeBuffer(storage, 0, src)
    const bind = current.createBindGroup({
      layout: pipe.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: storage } }],
    })
    const read = current.createBuffer({
      size: src.byteLength,
      usage: USAGE.COPY_DST | USAGE.MAP_READ,
    })
    const encoder = current.createCommandEncoder()
    const pass = encoder.beginComputePass()
    pass.setPipeline(pipe)
    pass.setBindGroup(0, bind)
    pass.dispatchWorkgroups(n / 64)
    pass.end()
    encoder.copyBufferToBuffer(storage, 0, read, 0, src.byteLength)
    current.queue.submit([encoder.finish()])
    if (!read.mapAsync || !read.getMappedRange || !read.unmap) return null
    await read.mapAsync(1)
    const out = new Uint32Array(read.getMappedRange())
    let sum = 0
    for (let i = 0; i < out.length; i += 8) sum = (sum + out[i]) >>> 0
    read.unmap()
    storage.destroy()
    read.destroy()
    return { sum, mode: "webgpu" }
  }

  return { mix }
}

let glCache: WebGLRenderingContext | null | undefined
let glProgram: WebGLProgram | null = null

function mixWebGl(seed: number): GpuMix | null {
  if (glCache === undefined) {
    const canvas = document.createElement("canvas")
    canvas.width = 64
    canvas.height = 64
    glCache = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: true })
    if (glCache) glProgram = linkGl(glCache)
  }
  const gl = glCache
  if (!gl || !glProgram) return null
  gl.useProgram(glProgram)
  const seedLoc = gl.getUniformLocation(glProgram, "seed")
  gl.uniform1f(seedLoc, seed % 997)
  gl.viewport(0, 0, 64, 64)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  const pixels = new Uint8Array(64 * 64 * 4)
  gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  let sum = 0
  for (let i = 0; i < pixels.length; i += 16) sum = (sum + pixels[i]) >>> 0
  return { sum, mode: "webgl" }
}

function linkGl(gl: WebGLRenderingContext) {
  const vert = compile(gl, gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}")
  const frag = compile(
    gl,
    gl.FRAGMENT_SHADER,
    "precision mediump float;uniform float seed;void main(){float x=seed+gl_FragCoord.x*13.+gl_FragCoord.y*17.;for(int i=0;i<24;i++){x=fract(x*12.9898+sin(x)*78.233);}gl_FragColor=vec4(x,fract(x*3.),fract(x*7.),1.);}",
  )
  if (!vert || !frag) return null
  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vert)
  gl.attachShader(program, frag)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(program, "p")
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  return program
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null
  return shader
}
