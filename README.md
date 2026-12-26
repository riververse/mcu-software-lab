# MCU 软件技术探索实验室

[软件方法](https://riververse.github.io/mcu-software-lab/) · [系统推演](https://riververse.github.io/mcu-software-lab/#proof-offset) · [工程实验](https://riververse.github.io/mcu-software-lab/#lab) · [江河奔涌总首页](https://riververse.github.io/signal-learning-lab/start/)

## 软件专栏与知识目录

打开[单一职责的计费实验](https://riververse.github.io/mcu-software-lab/#read-method-101--workshop)，只改预览规则，核对账单有没有跟着变。117 篇方法选读都可以切换条件、查看推导并做变式自测。读本上方的“问 GPT”会准备可预览的提问，原对话地址可选填，仅保存在当前浏览器。打开后由读者粘贴发送。

[从一次读取开始](https://riververse.github.io/mcu-software-lab/#read-async)，顺着传感器换板的例子读完提交与发布、接口契约、桥接和依赖注入。另两篇专栏讲队列容量估算与优先级继承。完整实验、自测、原始资料和反馈都在文末，可以先读完再决定是否动手。

[知识目录](https://riververse.github.io/mcu-software-lab/#home)含 6 篇专栏和 117 篇知识短条。保留 121 个原方法、48 组案例、16 讲软件原理、5 个系统推演与 9 个工程专题。可按知识名、原问题、组号或英文缩写检索。想直接调试时，从搜索结果进实验，或使用原书签，如 [#way-111](https://riververse.github.io/mcu-software-lab/#way-111)。文章用 `#read-文章编号` 定位，指定小节时追加 `--小节编号`。

日课由[江河奔涌首页](https://riververse.github.io/signal-learning-lab/start/#today)统一选择。软件站只显示软件方向的日课或最近浏览的软件文章。阅读中可主动选为今日阅读。跨天保留未读推荐，点“已读，今天到这里”才收尾。浏览、已读、课程勾选、独立验证分别记录。只有同一浏览器同源站群才能共享本机状态，双击本地文件可能无法共享。

## 系统推演

| 从哪项约束开始 | 可以检查什么 |
|---|---|
| [四时间戳](https://riververse.github.io/mcu-software-lab/#proof-offset) | 两端延迟不对称时能否证明数据仍有效 |
| [抢占调度](https://riververse.github.io/mcu-software-lab/#proof-rta) | 最坏响应时间与可用预算 |
| [定点范围](https://riververse.github.io/mcu-software-lab/#proof-range) | 区间报警、可达边界与等价改写 |
| [旧版本回收](https://riververse.github.io/mcu-software-lab/#proof-grace) | 读者退出前覆盖数据的风险 |
| [并发取消](https://riververse.github.io/mcu-software-lab/#proof-cancel) | 迟到回调、代号回绕和可复现的事件交错 |

每节有课内推演、终端运行参数、来源与独立 C11 代码。验证结果仅适用于页面所列模型和输入范围。

## 软件原理读本

在「实时与并发」阅读十二讲，另有四讲基础备查。原书签与反馈保留。每一讲可逐步演示、下载 Python 3 标准库示例、核对输出、重做自测。第一次打开从控制任务等待标定锁开始，比较两条调度时间线，再用同一组参数核对 C 代码的结果。

| 从哪里开始 | 接下来能学什么 |
|---|---|
| [实时调度与数据一致性](https://riververse.github.io/mcu-software-lab/#cs-priority) | 优先级反转、读复制更新、同步反应式编程、轮转调度 |
| [跨板时序与故障验证](https://riververse.github.io/mcu-software-lab/#cs-logical-time) | 事件因果、不变量、有界模型检查、最小权限 |
| [算法移植与运行时](https://riververse.github.io/mcu-software-lab/#cs-coloring) | 活跃区间、算子注册、字节码、语法树 |
| [基础备查](https://riververse.github.io/mcu-software-lab/#cs-heap) | 最小堆、哈希冲突、调用栈、指针 |

原理课的图解和动图均为原创教学演示。模型中的内存位置、时长与调度顺序只说明规则。原始参考资料见各讲末尾。用 `node test.cjs --python` 可在本机执行读本内置的 16 个示例并逐一核对输出。需要名为 `python` 的 Python 3 命令。

## 工程实践

从看得见的问题入手，先推一组具体数字，再用 C 程序研究内存、并发和时间。正文会解释微控制器（MCU）上会遇到的术语。实验台的图纸、算法和九个 C11 示例均为独立教学实现，使用合成数据。所有演示在浏览器或开发电脑上运行，未在物理 MCU 上验证。没有将上游项目代码编入示例。

## 先试一次

打开 [风扇振动监测](https://riververse.github.io/mcu-software-lab/#arena)，对照同一段振动的波形和频谱。把原始读数 A 的最后使用时间从第 3 步挪到第 4 步，观察发送区 C 为什么必须换位置。第 3 步读完时，三块共需 7 KiB，刚好装下。第 4 步还在读时，三块共需 9 KiB。用随课 [arena.c](lab/arena.c) 的首字节实验确认覆盖，再看程序如何把两次布局列出来。

| 专题 | 对应实验 |
|---|---|
| E · [编译器与静态资源规划](https://riververse.github.io/mcu-software-lab/#arena) | [内存差了 2 KiB，能保住全部采样吗？](lab/arena.c) |
| F · [高级并发与内存模型](https://riververse.github.io/mcu-software-lab/#reclaim) | [只改了一套参数，为什么读出了第三种结果？](lab/reclaim.c) |
| G · [分布式嵌入式系统](https://riververse.github.io/mcu-software-lab/#clock) | [两块板同时记时，为什么会越差越多？](lab/clock.c) |
| A · [操作系统内核与软件隔离](https://riververse.github.io/mcu-software-lab/#isolate) | [只多读一个字节，平均值会错多少？](lab/isolate.c) |
| H · [运行时诊断与边缘计算](https://riververse.github.io/mcu-software-lab/#replay) | [同样三次读数，为什么重跑就不报警了？](lab/replay.c) |
| D · [形式化验证与程序正确性](https://riververse.github.io/mcu-software-lab/#check) | [等了两次才收到回复，它在回答哪一次？](lab/check.c) |
| C · [确定性计算与响应式编程](https://riververse.github.io/mcu-software-lab/#logical) | [同样的读数和挡位，为什么会算出两个数？](lab/logical.c) |
| B · [虚拟机与动态运行时](https://riververse.github.io/mcu-software-lab/#budget) | [算出了 11，为什么屏幕上还是 7？](lab/budget.c) |
| I · [采集时序与缓冲所有权](https://riververse.github.io/mcu-software-lab/#dma) | [明明存了第一组的位置，怎么读到了第三组？](lab/dma.c) |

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

- `methods-data.js` 保存逐项内容，`method-path.js` 按稳定编号安排组合、周次与迁移理由，`method-answers.js` 对应组内推导。`methods.js` 保留原案例和历史回看。旧键 `river.software.days.v1` 仅读取历史，不推断已读。
- `read-ab.js`、`read-cd.js`、`read-ef.js` 保存专栏。`reading-index.js` 统一文章编号、知识标题、原问题、专题和实验地址。`reading-shelf.js` 管目录，`reading-view.js` 管正文、选择题和按需挂载实验。`reading-state.js` 使用本机 `river.reading.v1` 保存日课、回看与小节断点，存储异常时只在内存中运行。
- 更新后运行 `node build-reading.cjs` 生成 `updates.json`，再运行 `node build-reading.cjs --check` 和 `node test.cjs`。总首页在构建时复制公共数据和阅读器，部署后各站独立运行。修改共享脚本时同时更新引用版本。
- `depth-ui.js` 读取五份 `depth-*.js` 教学模型。修改模型时同步核对 `lab/depth-*.c` 的输出。本站可以独立部署，无需首页仓库文件。

- `index.html`、`ink.css` 和 `bench.js` 控制导航、实验台、教学页和阅读目录。滑杆支持方向键，图纸区域支持横扫切题。减少动态效果时，逐步动画变为手动步进。
- `reader.js` 和 `reader.css` 提供正文算例、对照实验、C 片段和自测。改动 C 文件时同时更新 `learn.code` 和行内说明，以免示例与下载不一致。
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
