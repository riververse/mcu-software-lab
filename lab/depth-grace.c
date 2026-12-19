/*
 * 合成实验。一个发布者、两个注册读者，按事件先后顺序执行六拍。
 * 同一拍先提交更新，再结束读取并报告，最后回收和开启下轮读取。
 * 固定数组里的槽从不释放。用槽号和代号检查逻辑失效，不访问悬空内存。
 * 仅供单线程枚举，不能用于跨线程回收，也不能验证处理器或编译器的重排。
 *
 * gcc -std=c11 -Wall -Wextra -pedantic depth-grace.c -o grace
 * ./grace deferred 3 3    第三拍末开始每拍报告，三个槽
 * ./grace immediate 3 3   故意违反回收条件
 * ./grace sync 0 3        慢读者不报告，尝试同步等待
 * ./grace --audit         两名读者每拍独立决定是否报告
 */
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

enum { TICKS = 6, MAX_SLOTS = 5, ALL = (1u << TICKS) - 1 };
enum policy { DEFERRED, IMMEDIATE, SYNC };
enum status { FREE, LIVE, RETIRED };

typedef struct {
    enum status state;
    unsigned version;       /* 本槽存放的规则版本，等于发布请求号 */
    unsigned retire_epoch;  /* 将此版本移出入口的那次成功发布的代号 */
} slot;

typedef struct {
    slot *ref;
    unsigned version;       /* 检查器保存的借出时版本，真实算法不能靠它回收 */
    unsigned reported;
} reader;

typedef struct {
    unsigned accepted, skipped, peak, pending;
    unsigned early, overwrite; /* 首次误放回与首次破坏快照的拍号，0 表示未观察到 */
} result;

/* 报告位掩码的第 t-1 位决定读者是否在第 t 拍末放下所有引用。
 * 调用者确保 2 <= capacity <= MAX_SLOTS。返回整个有界轨迹的统计量。
 * trace 非零时打印各拍最终状态，便于与网页逐行比对。 */
static result simulate(enum policy policy, unsigned capacity,
                       unsigned mask_a, unsigned mask_b, int trace)
{
    slot pool[MAX_SLOTS] = {{LIVE, 0, 0}};
    _Atomic(slot *) root;
    atomic_init(&root, &pool[0]);
    reader r[2] = {{&pool[0], 0, 0}, {&pool[0], 0, 0}};
    const unsigned masks[2] = {mask_a, mask_b};
    result out = {0};
    unsigned epoch = 0;
    out.peak = 1;
    for (unsigned t = 1; t <= TICKS; ++t) {
        /* 同步策略有未完成的宽限期时，本拍请求不能提交。
         * 本模型没有等待队列，按截止时间直接拒绝，下一拍换新请求。 */
        slot *next = NULL;
        if (policy != SYNC || out.pending == 0) {
            for (unsigned i = 0; i < capacity; ++i) {
                if (pool[i].state == FREE) {
                    next = &pool[i];
                    break;
                }
            }
        }
        if (next != NULL) {
            next->version = t;
            next->state = LIVE;
            slot *old = atomic_exchange_explicit(&root, next, memory_order_acq_rel);
            old->state = RETIRED;
            old->retire_epoch = ++epoch;
            ++out.accepted;
            const unsigned occupied = 2 + out.pending;
            if (occupied > out.peak) out.peak = occupied;
        } else {
            ++out.skipped;
        }

        /* 检查器能看见谁持有哪个槽。回收器只能看见各读者的报告。 */
        for (unsigned j = 0; j < 2; ++j) {
            if (r[j].ref->version != r[j].version && !out.overwrite)
                out.overwrite = t;
            if (masks[j] & (1u << (t - 1))) {
                r[j].ref = NULL;
                r[j].reported = epoch;
            }
        }

        out.pending = 0;
        for (unsigned i = 0; i < capacity; ++i) {
            slot *s = &pool[i];
            if (s->state != RETIRED) continue;
            const int safe = r[0].reported >= s->retire_epoch &&
                             r[1].reported >= s->retire_epoch;
            if (safe || policy == IMMEDIATE) {
                if (!out.early && (r[0].ref == s || r[1].ref == s))
                    out.early = t;
                s->state = FREE;
            } else {
                ++out.pending;
            }
        }
        /* 在报告和回收之后才重新读取入口。旧引用不能带入新一轮。 */
        for (unsigned j = 0; j < 2; ++j) {
            if (r[j].ref != NULL) continue;
            r[j].ref = atomic_load_explicit(&root, memory_order_acquire);
            r[j].version = r[j].ref->version;
        }
        if (trace) {
            const slot *current = atomic_load_explicit(&root, memory_order_acquire);
            printf("%u %s v%u e%u %u/%u %u\n", t, next ? "ok" : "skip",
                   current->version, epoch, r[0].reported, r[1].reported, out.pending);
        }
    }
    return out;
}

/* 穷举限定事件顺序下的所有报告模式。立即回收作为阳性对照，检查模型
 * 能否真的检测出危险。延后和同步两种策略都要满足两个独立不变量。 */
static int audit(void)
{
    unsigned runs = 0, bad = 0, positive = 0;
    for (unsigned a = 0; a <= ALL; ++a)
        for (unsigned b = 0; b <= ALL; ++b)
            for (unsigned n = 2; n <= MAX_SLOTS; ++n)
                for (int mode = DEFERRED; mode <= SYNC; ++mode) {
                    const result x = simulate((enum policy)mode, n, a, b, 0);
                    ++runs;
                    if (x.accepted + x.skipped != TICKS || x.peak > n) ++bad;
                    if (mode == IMMEDIATE) {
                        if (x.overwrite) ++positive;
                    } else if (x.early || x.overwrite) {
                        ++bad;
                    }
                }
    printf("runs=%u violations=%u immediate_overwrites=%u\n", runs, bad, positive);
    return bad == 0 && positive != 0 ? EXIT_SUCCESS : EXIT_FAILURE;
}

int main(int argc, char **argv)
{
    if (argc == 2 && strcmp(argv[1], "--audit") == 0) return audit();
    if (argc != 4 || strlen(argv[2]) != 1 || strlen(argv[3]) != 1 ||
        argv[2][0] < '0' || argv[2][0] > '6' ||
        argv[3][0] < '2' || argv[3][0] > '5') {
        fputs("grace deferred|immediate|sync first_report[0..6] slots[2..5]\n", stderr);
        return EXIT_FAILURE;
    }
    enum policy mode;
    if (strcmp(argv[1], "deferred") == 0) mode = DEFERRED;
    else if (strcmp(argv[1], "immediate") == 0) mode = IMMEDIATE;
    else if (strcmp(argv[1], "sync") == 0) mode = SYNC;
    else return EXIT_FAILURE;
    const unsigned first = (unsigned)(argv[2][0] - '0');
    const unsigned n = (unsigned)(argv[3][0] - '0');
    const unsigned a = first ? (ALL << (first - 1)) & ALL : 0;
    puts("tick write root epoch A/B retired");
    const result x = simulate(mode, n, a, ALL, 1);
    printf("accepted=%u skipped=%u peak=%u early=%u overwrite=%u\n",
           x.accepted, x.skipped, x.peak, x.early, x.overwrite);
    return EXIT_SUCCESS;
}
