# MCU 软件技术探索实验室

[打开实验台](https://riververse.github.io/mcu-software-lab/) · [江河奔涌总首页](https://riververse.github.io/signal-learning-lab/start/)

从已经会做 MCU 开发的读者出发，研究操作系统、编译器、并发理论与分布式计算的方法如何移植到微控制器。实验台的图纸、算法和八个 C11 示例均为独立教学实现，使用合成数据。所有演示在浏览器或开发电脑上运行，未在物理 MCU 上验证。没有将上游项目代码编入示例。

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
| C · [确定性计算与响应式编程](https://riververse.github.io/mcu-software-lab/#logical) | [同时到达的事件，谁该先被看见？](lab/logical.c) |
| B · [虚拟机与动态运行时](https://riververse.github.io/mcu-software-lab/#budget) | [给插件一笔预算，能按时交还 CPU 吗？](lab/budget.c) |

## 本地预览与检查

站点是无构建依赖的静态页面。以仓库的上一级为静态服务器根目录，运行 `python -m http.server 8080 --bind 127.0.0.1`，打开 `http://127.0.0.1:8080/mcu-software-lab/`。

在仓库内运行以下命令。模型检查只需 Node.js 18 以上，完整检查另需支持 C11 的 GCC，也可用环境变量 CC 指定兼容的编译器可执行文件。

```sh
node test.cjs
node test.cjs --cc
gcc -std=c11 -Wall -Wextra lab/arena.c -o arena
./arena
```

Windows PowerShell 可用 `.\arena.exe` 运行最后一步。测试遍历 155 个参数状态，检查专题目录、关键模型边界和源码链接结构。指定 `--cc` 时会把每个示例编译到系统临时目录并核对课程中的预期输出。没有执行上游代码，也没有自动验证任何真实板上的时延、隔离或安全属性。

## 学习记录

八个专题都可通过锚点直接打开。与总首页部署在同一域名时，`/signal-learning-lab/start/study.js` 和 `study.css` 在专题末尾提供学习反馈与本机记录。缺少共用文件时，本站的知识地图、交互图、源码查看和下载仍可独立使用。选题偏好保存在当前浏览器，清除站点数据将丢失。自评数据仅在本地使用，不向第三方发送。推荐依次考虑未解决问题、重练、读者选择、相邻专题和初始优先级。实验演示不自动标为掌握。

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
