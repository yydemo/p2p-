# 临界线 / Critical line

> 中英双语，先中文后英文。 / Bilingual: Chinese first, then English.

## 这是什么 / What this is

`p2p-` 的第一份计算代码。任务是沿黎曼临界线核对零点，分法按昇腾 960 超节点：很多不同的芯片收成一台逻辑机器，而不是先生成固定 960 份、再找 960 个计算位。

The first computation code in `p2p-`. The job is to check zeros along the Riemann critical line. The split follows an Ascend 960 supernode: many different chips become one logical machine. It does not pre-generate a fixed 960 tasks for 960 slots.

## 分法 / How work is split

| 文件 / File | 作用 / Role |
|---|---|
| `critical.ts` | 超节点切分、Hardy Z(t)、变号查找 / Supernode slicing, Hardy Z(t), sign-change search |
| `riemann-lab.tsx` | 页面：把找到的芯片列出来并写回结果 / Page: list found chips and write results back |
| `styles.css` | 页面样式 / Page styles |
| `favicon.svg` | 图标 / Icon |

已接入的散点，按算力而不是按台数领临界线上的一段高度 t：

Chips already found take a stretch of height t by throughput, not by headcount:

| 芯片 / Chip | 相对算力 / Weight |
|---|---|
| 这部手机的 CPU / This phone CPU | 1 |
| 另一部待机手机 / Another idle phone | 1 |
| 笔记本空闲 CPU / Idle laptop CPU | 2 |
| 机房闲置 CPU / Spare room CPU | 3 |
| 桌面 GPU / Desktop GPU | 6 |
| 边缘 TPU / Edge TPU | 4 |

再找到新的 CPU、GPU、TPU 或手机，就加进 `PEERS`，超节点会按新的算力重新切。

When another CPU, GPU, TPU, or phone shows up, add it to `PEERS`. The supernode recuts the line with the new weights.

## 和猜想的关系 / Relation to the conjecture

黎曼猜想说：ζ 在临界带里的非平凡零点，实部都是 1/2。这里不算证明。`hardyZ` 在 Re = 1/2 上取实数，和 ζ(1/2+it) 同零点；`findZero` 找一段高度里的变号。

The Riemann hypothesis says every nontrivial zero inside the critical strip has real part 1/2. This code is not a proof. `hardyZ` is real on Re = 1/2 and shares zeros with ζ(1/2+it). `findZero` looks for a sign change inside one height window.

## 界面依赖 / UI dependencies

`riemann-lab.tsx` 使用 React 与 `lucide-react`。计算本身只在 `critical.ts`，不依赖界面。

`riemann-lab.tsx` uses React and `lucide-react`. The computation itself is only in `critical.ts` and does not depend on the UI.
