# p2p-分布式计算程序 / p2p- Distributed Computing Program

> 语言说明 / Language note：本仓库文档为中英双语，先中文后英文。 / This repository's documentation is bilingual: Chinese first, then English.

## 1、概要 / 1. Summary

分布式计算原理，p2p 分布计算，覆盖个人电脑、手机 APP、服务器等。发挥余额计算能力。

Distributed computing principles and P2P distributed computation, covering personal computers, mobile apps, servers and more, to make use of spare (idle) computing capacity.

## 2、基础 / 2. Foundations

① 分布式计算原理。主要源码来源于博士研究或网络开源代码；成熟开源平台；

① Distributed computing principles. The main source code comes from doctoral research or open-source code found online, and from mature open-source platforms.

② Server 端。LINUX 系统（centos 或其他 linux），数据库 mysql（可采用 ali 的分布式 mysql 数据库），后期数据量巨大时采用。

② Server side. A Linux system (CentOS or another Linux distribution) with a MySQL database (Alibaba's distributed MySQL database can be adopted later, when the data volume becomes very large).

## 3、分布计算平台 / 3. Distributed computing platforms

① 个人电脑。② 手机 APP。③ 服务器。④ 其他可计算通用代码计算器。

① Personal computers. ② Mobile apps. ③ Servers. ④ Other general-purpose devices capable of running computation code.

## 4、源代码架构 / 4. Source code architecture

① 开源分布式计算原理。② bt 程序源码及原理。

① Open-source distributed computing principles. ② BitTorrent (BT) program source code and its principles.

## 仓库内容 / Repository contents

| 文件 / File | 说明 / Description |
|---|---|
| `README.md` | 项目概要（本文件） / Project summary (this file) |
| `项目推进流程说明.txt` | 项目推进流程说明 / Project roadmap (steps to advance the project) |
| `LICENSE` | MIT 许可证 / MIT License |
| `.gitignore` | Git 忽略规则 / Git ignore rules |
| `critical-line/` | 临界线超节点计算 / Critical-line supernode computation |
| `web-node/` | 网页算力，点开即用 / In-page compute, no install |


## 5、临界线 / 5. Critical line

按昇腾 960 超节点的分法做的第一份计算代码，放在 `critical-line/`。

The first computation code, split the way an Ascend 960 supernode is split, lives in `critical-line/`.

不是预先生成 960 份任务。超节点把已经找到的散点算力收成一台逻辑机器：手机 CPU、普通 CPU、GPU、TPU，谁在就编进来，按算力切黎曼临界线上的高度，结果写回同一处。借的是「很多芯片、统一编址、一台机器」这个分法，不是昇腾硬件本身。

This is not a pre-generated batch of 960 tasks. The supernode gathers whatever spare chips are already there — phone CPUs, general CPUs, GPUs, TPUs — into one logical machine, cuts the Riemann critical line by throughput, and writes the results back to one place. It borrows the idea of many chips, one address space, one machine. It is not the Ascend hardware itself.

算的是 Hardy 函数 Z(t) 的变号，用来数值核对临界线上的零点。

What it computes is sign changes of the Hardy function Z(t), a numerical check of zeros on the critical line.

本仓库的计算代码从 `critical-line/` 开始。

Computation code in this repository starts at `critical-line/`.

## 许可证 / License

本仓库以 MIT 许可证发布。软件按原样提供，不提供任何担保；作者不就使用本仓库内容产生的索赔、损害或其他责任负责。全文见 `LICENSE`。

This repository is released under the MIT License. The software is provided as is, without warranty. The author is not liable for claims, damages, or other liability arising from use of this repository. See `LICENSE`.

## 6、页算 / 6. In-page compute

不装 App。打开网页，点一下，当前设备的 CPU 和 GPU 按区块链游戏那种方式领一块数据、算完、把更新写上链。代码在 `web-node/`。TPU 网页调不到。页面被系统挂起后就不能继续算。

No app. Open the page and click once. The current device's CPU and GPU take a chunk of data, compute it, and write an update onto the chain, the way a browser chain game stays active only while the page is open. Code is in `web-node/`. A TPU is not reachable from the page. Computing stops if the system suspends the page.

