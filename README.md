# MCU 软件技术探索实验室

[打开实验台](https://riververse.github.io/mcu-software-lab/) · [江河奔涌总首页](https://riververse.github.io/signal-learning-lab/start/)

从已经会做 MCU 开发的读者出发，研究操作系统、编译器、并发理论与分布式计算的方法如何移植到微控制器。实验台的图纸、算法和九个 C11 示例均为独立教学实现，使用合成数据。所有演示在浏览器或开发电脑上运行，未在物理 MCU 上验证。没有将上游项目代码编入示例。

## 先试一次

打开 [三块缓冲的 SRAM 布局](https://riververse.github.io/mcu-software-lab/#arena)，将 A 的最后使用时刻从第 3 步移动到第 4 步。C 的首地址相对内存池基址从 0 变到 7 KiB，模型所需空间随之从 7 变到 9 KiB。下载 [arena.c](lab/arena.c)，用主机编译器重现两种布局。若要在板上复核，请记录每块缓冲的实际读写和 DMA 完成时刻，并检查链接映射、对齐及栈深。

| 专题 | 对应实验 |
|---|---|
| E · [编译器与静态资源规划](https://riververse.github.io/mcu-software-lab/#arena) | [三块缓冲，能不能共用一片 SRAM？](lab/arena.c) |
| F · [高级并发与内存模型](https://riververse.github.io/mcu-software-lab/#reclaim) | [中断还在读，旧参数块何时能回收？](lab/reclaim.c) |
| G · [分布式嵌入式系统](https://riververse.github.io/mcu-software-lab/#clock) | [两颗 MCU 的时间戳差了多少？](lab/clock.c) |
| A · [操作系统内核与软件隔离](https://riververse.github.io/mcu-software-lab/#isolate) | [给算法一片内存，怎样划清权限？](lab/isolate.c) |
| H · [运行时诊断与边缘计算](https://riververse.github.io/mcu-software-lab/#replay) | [同一段输入，为什么模型复现不了？](lab/replay.c) |
| D · [形式化验证与程序正确性](https://riververse.github.io/mcu-software-lab/#check) | [迟到的确认，能让新请求误通过吗？](lab/check.c) |
| C · [确定性计算与响应式编程](https://riververse.github.io/mcu-software-lab/#logical) | [采样与量程同时更新，这帧该用哪组参数？](lab/logical.c) |
| B · [虚拟机与动态运行时](https://riververse.github.io/mcu-software-lab/#budget) | [给插件一笔预算，能按时交还 CPU 吗？](lab/budget.c) |
| I · [采集时序与缓冲所有权](https://riververse.github.io/mcu-software-lab/#dma) | [DMA 双缓冲交替写入，为什么旧时间戳会配上新数据？](lab/dma.c) |

## 缓冲区进阶实验

打开 [DMA 双缓冲](https://riververse.github.io/mcu-software-lab/#dma)，先按「错帧」。在第 13 ms 读取 A，会拿到帧 3 的标记 303，而通知记录的是帧 1 在第 4 ms 的完成时间。再按「快照超时」，保持任务延迟 9 ms，只把快照延迟改成 3 ms。复制需 1 ms，预计完成时刻与回写重合，模型按保守约定拒收并计数。

从仓库根目录运行下面三条命令，观察两条路径的输出。Windows 可将 `./dma` 换为 `.\dma.exe`。两个参数分别是任务延迟 0～12 ms、快照启动延迟 0～5 ms。模型只追踪首份通知，不包含真实的并发抢占、总线拥塞或缓存一致性处理。

```sh
gcc -std=c11 -Wall -Wextra lab/dma.c -o dma
./dma 9 1
./dma 9 3
```

硬件行为可对照 [ST AN4031 第 1.1.11 节](https://www.st.com/resource/en/application_note/an4031-using-the-stm32f2-stm32f4-and-stm32f7-series-dma-controller-stmicroelectronics.pdf)以及 [STM32F4 HAL 传输完成分支](https://github.com/STMicroelectronics/stm32f4xx-hal-driver/blob/f40728d5960043501a368235439679e38e744477/Src/stm32f4xx_hal_dma.c#L878)（[BSD-3-Clause](https://github.com/STMicroelectronics/stm32f4xx-hal-driver/blob/f40728d5960043501a368235439679e38e744477/LICENSE.md)）。帧周期和耗时均为教学设定。

## 本地预览与检查

本仓库可以单独运行。使用 Python 3 提供本地 HTTP 服务，Node.js 22 用于检查，无需安装前端依赖。在仓库根目录运行以下命令。

```sh
node test.cjs
python3 -m http.server 8080 --bind 127.0.0.1
```

Windows 已安装 Python 启动器时，将 `python3` 换成 `py -3`。两种预览方式任选其一，切换前用 Ctrl+C 停止当前服务。

| 启动服务的位置 | 首页 | 可直接刷新验证的内容 |
| --- | --- | --- |
| 仓库根目录 | [独立首页](http://127.0.0.1:8080/) | [SRAM 布局](http://127.0.0.1:8080/#arena) |
| 仓库的上一级，文件夹名为 `mcu-software-lab` | [模拟 Pages 路径](http://127.0.0.1:8080/mcu-software-lab/) | [SRAM 布局](http://127.0.0.1:8080/mcu-software-lab/#arena) |

网页通过 HTTP 读取 [lab/](lab/) 中的 C 源文件。直接双击 `index.html` 可能被浏览器阻止读取。默认检查覆盖 9 个专题、233 组模型状态（包括双缓冲的 78 种延迟组合）、关键边界和源码引用。要同时核对 9 个 C 示例输出，可在有 GCC 的开发机运行 `node test.cjs --cc`，也可用环境变量 `CC` 指定兼容 C11 的编译器。示例编译在临时目录完成。

单独复现缓冲实验可运行 `gcc -std=c11 -Wall -Wextra lab/arena.c -o arena`，然后执行 `./arena`，Windows PowerShell 使用 `.\arena.exe`。这些检查不验证实际板上的时延、隔离或安全属性。

导航和学习记录脚本及样式都在本仓的 [assets/river/](assets/river/)。不需要另起总首页。学习记录只写入当前浏览器的本地存储，域名、协议或端口变化后使用各自的记录。清除站点数据会删除这些记录。

## 独立部署到 GitHub Pages

1. 在本仓库的 **Settings → Pages → Build and deployment** 中把 **Source** 设为 **GitHub Actions**。详见 [GitHub 自定义发布工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。
2. 推送 `main` 或手动运行 [pages.yml](.github/workflows/pages.yml) 后，先运行测试并检查脚本和更新清单。检查通过才会部署 `_site/`，其中包含首页、错误页、站点脚本与样式、图标、`updates.json`、`assets/` 和 [lab/](lab/) 中的 C 文件。各仓库独立触发。
3. 从工作流的部署结果打开 [项目站预期地址](https://riververse.github.io/mcu-software-lab/)，核对上表的直达页面。在站点地址末尾加 `missing/example.html`，检查 [404 页面](404.html) 能回到本站。Python 自带静态服务器不会自动套用自定义错误页，本地可直接打开 `404.html`。详见 [GitHub 的 404 配置](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site)。

## 学习记录

九个专题都可通过锚点直接打开。选题偏好保存在当前浏览器，推荐依次考虑未解决问题、重练、读者选择、相邻专题和初始优先级。实验演示不自动标为已看懂。

## 内容维护

- `index.html`、`ink.css` 和 `bench.js` 控制导航、实验台、教学页和阅读目录。滑杆支持方向键，图纸区域支持横扫切题。减少动态效果时，逐步动画变为手动步进。
- `chapters.js` 存放场景、问题、学习价值、原理、成熟实现、迁移条件、C 实践、工程取舍、验证、面试思路和延伸路线。`models.js` 将参数计算为 SVG 与解释，`lab/` 存放 C 文件。
- `updates.json` 提供总首页读取的标题、日期、关键词与路由。发布时保持 id 不变，避免已有自评失去对应课程。新增专题要同步更新目录、图形、测试和文章数量。
- `sources.js` 固定到实际查阅的提交。更新版本时请检查具体代码、许可证和目标环境，重新核对行号。网页中的实验不代表上游软件的全部实现。

## 上游资料

| 项目 | 版本与源码位置 | 对应许可 |
|---|---|---|
| [TensorFlow Lite Micro](https://github.com/tensorflow/tflite-micro) | [eef8939b0f · tensorflow/lite/micro/memory_planner/greedy_memory_planner.cc](https://github.com/tensorflow/tflite-micro/blob/eef8939b0ff9d8ed5638cb33fec118959f7d8fbb/tensorflow/lite/micro/memory_planner/greedy_memory_planner.cc#L93) | [Apache-2.0](https://github.com/tensorflow/tflite-micro/blob/eef8939b0ff9d8ed5638cb33fec118959f7d8fbb/LICENSE) |
| [Userspace RCU](https://github.com/urcu/userspace-rcu) | [a6df537ffa · src/urcu-qsbr.c](https://github.com/urcu/userspace-rcu/blob/a6df537ffa987b8c68601be24ef17cf937d389c1/src/urcu-qsbr.c#L144) | [LGPL-2.1-or-later（此文件）](https://github.com/urcu/userspace-rcu/blob/a6df537ffa987b8c68601be24ef17cf937d389c1/src/urcu-qsbr.c) |
| [OpenAMP](https://github.com/OpenAMP/open-amp) | [c1d9bc8cfe · lib/rpmsg/rpmsg_virtio.c](https://github.com/OpenAMP/open-amp/blob/c1d9bc8cfe4b8a065a28045a38238639d16f5fef/lib/rpmsg/rpmsg_virtio.c#L596) | [BSD-3-Clause](https://github.com/OpenAMP/open-amp/blob/c1d9bc8cfe4b8a065a28045a38238639d16f5fef/LICENSE.md) |
| [Tock](https://github.com/tock/tock) | [3a7569fc41 · arch/cortex-m/src/mpu.rs](https://github.com/tock/tock/blob/3a7569fc41fe5ddb8138692faa035a1f46de517c/arch/cortex-m/src/mpu.rs#L448) | [Apache-2.0 或 MIT](https://github.com/tock/tock/blob/3a7569fc41fe5ddb8138692faa035a1f46de517c/LICENSE-APACHE) |
| [Reactor C](https://github.com/lf-lang/reactor-c) | [cce628a82d · core/reactor_common.c](https://github.com/lf-lang/reactor-c/blob/cce628a82ddcb5d249f80e8bc19400070c5726c9/core/reactor_common.c#L609) | [BSD-2-Clause](https://github.com/lf-lang/reactor-c/blob/cce628a82ddcb5d249f80e8bc19400070c5726c9/LICENSE.md) |
| [CBMC](https://github.com/diffblue/cbmc) | [d3af488efe · src/cbmc/cbmc_parse_options.cpp](https://github.com/diffblue/cbmc/blob/d3af488efe80dfc820c79b6563ab8d2f4d862511/src/cbmc/cbmc_parse_options.cpp#L123) | [BSD 四条款（含广告条款）](https://github.com/diffblue/cbmc/blob/d3af488efe80dfc820c79b6563ab8d2f4d862511/LICENSE) |
| [uBPF](https://github.com/iovisor/ubpf) | [59f74ef200 · vm/ubpf_vm.c](https://github.com/iovisor/ubpf/blob/59f74ef200ccb346a9d6e0b67bfc361f8afea12e/vm/ubpf_vm.c#L857) | [Apache-2.0](https://github.com/iovisor/ubpf/blob/59f74ef200ccb346a9d6e0b67bfc361f8afea12e/LICENSE.txt) |
| [CHERIoT RTOS](https://github.com/CHERIoT-Platform/cheriot-rtos) | [431ade08d7 · sdk/core/switcher/entry.S](https://github.com/CHERIoT-Platform/cheriot-rtos/blob/431ade08d7283af6fdcc5a8e973037753ba38700/sdk/core/switcher/entry.S#L860) | [MIT](https://github.com/CHERIoT-Platform/cheriot-rtos/blob/431ade08d7283af6fdcc5a8e973037753ba38700/LICENSE) |
| [Nanopb](https://github.com/nanopb/nanopb) | [afd19b7e94 · generator/nanopb_generator.py](https://github.com/nanopb/nanopb/blob/afd19b7e94f1bbccdfb0643c49e79659b6bf7a91/generator/nanopb_generator.py#L2880) | [zlib](https://github.com/nanopb/nanopb/blob/afd19b7e94f1bbccdfb0643c49e79659b6bf7a91/LICENSE.txt) |
| [Lingua Franca](https://github.com/lf-lang/lingua-franca) | [0d84d3ae4c · core/src/main/java/org/lflang/generator/c/CGenerator.java](https://github.com/lf-lang/lingua-franca/blob/0d84d3ae4c81bf6001defa1396bee2cc934c77bd/core/src/main/java/org/lflang/generator/c/CGenerator.java#L393) | [BSD-2-Clause](https://github.com/lf-lang/lingua-franca/blob/0d84d3ae4c81bf6001defa1396bee2cc934c77bd/LICENSE.md) |
| [TensorFlow Lite Micro](https://github.com/tensorflow/tflite-micro) | [eef8939b0f · tensorflow/lite/micro/micro_mutable_op_resolver.h](https://github.com/tensorflow/tflite-micro/blob/eef8939b0ff9d8ed5638cb33fec118959f7d8fbb/tensorflow/lite/micro/micro_mutable_op_resolver.h#L55) | [Apache-2.0](https://github.com/tensorflow/tflite-micro/blob/eef8939b0ff9d8ed5638cb33fec118959f7d8fbb/LICENSE) |
