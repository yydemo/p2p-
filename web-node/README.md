# 页算 / In-page compute

> 中英双语，先中文后英文。 / Bilingual: Chinese first, then English.

不用在手机、笔记本上安装软件。用浏览器打开页面，点一下加入。人还留在页面里时，这台设备的 CPU 和 GPU 就用来写更新。

No software install on a phone or laptop. Open the page, click once to join. While you stay in the page, that device's CPU and GPU write updates.

## 流程 / Flow

1. 点击加入。 / Click to join.
2. 系统发来一块数据（一段随机种子）。 / The system assigns one chunk of data (a random seed).
3. CPU 在 Web Worker 里混算；GPU 用 WebGPU，没有就用 WebGL。 / The CPU mixes in a Web Worker. The GPU uses WebGPU, or WebGL if WebGPU is missing.
4. 结果用 SHA-256 接上上一块，链高加一。这就是一次更新。 / SHA-256 links the result to the previous block and the chain height increases. That is one update.
5. 页面还开着就继续领下一块。 / While the page stays open, it takes the next chunk.

TPU 没有给网页的接口，页面不会调用它。 / A TPU is not exposed to web pages, so the page does not call it.

## HTML5 / Background

页面在前台时，CPU 和 GPU 都会算。切到别的标签时，桌面浏览器里的 Worker 通常还能继续，GPU 常常会停。手机锁屏或系统挂起浏览器之后，网页就不能再算。

While the page is in front, both CPU and GPU run. On another desktop tab, the Worker usually continues and the GPU often stops. After a phone locks or the browser is suspended, the page cannot keep computing.

## 文件 / Files

| 文件 / File | 作用 / Role |
|---|---|
| `web-node.tsx` | 页面 / Page |
| `cpu.worker.ts` | CPU 计算 / CPU work |
| `gpu-mix.ts` | GPU 计算 / GPU work |
| `updates.ts` | 领数据、封存更新 / Assign data and seal an update |
