/* DMA（直接存储器访问）双缓冲教学模型。编译后运行 ./dma 或 ./dma 9 1。
 * 两个参数分别是通知后任务读取时延 d、快照启动时延 s，单位都是 ms。
 * 单线程按整数时刻推进，所有数字均为假设。没有真实外设、并发或缓存同步。
 * 帧号是模型用来揭示错配的真值，实际样本未必附带它。 */
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

enum { PERIOD = 4, COPY_COST = 1 };
typedef struct { int frame, value; } Sample;
typedef struct { bool writing; Sample data; } Slot;
typedef struct { int frame, stamp; const Slot *source; } Notice;
typedef struct {
    int notified_frame, notified_stamp, read_at, consume_at, drops;
    bool writing;
    Sample direct, snapshot;
} Result;

/* 每次交接先完成上一帧，再占用另一槽。若读取恰好撞上写入起点，
 * 当前槽已归 DMA 所有。用 101 × 帧号模拟各帧互不相同的内容。 */
static void handoff(Slot slots[2], int now) {
    int finished = now / PERIOD;
    if (finished > 0) {
        slots[(finished - 1) % 2] = (Slot){false, {finished, finished * 101}};
    }
    slots[finished % 2].writing = true;
}

/* 只追踪第 1 帧通知。排队保存地址并不会锁住 A 槽。
 * 对照方法只有一份独立快照，不处理连续消息积压。 */
static Result simulate(int d, int s) {
    Slot slots[2] = {0};
    const Notice first = {1, PERIOD, &slots[0]};
    const int ready = first.stamp + s + COPY_COST;
    Result result = {.notified_frame = first.frame, .notified_stamp = first.stamp,
                     .read_at = first.stamp + d};
    result.consume_at = result.read_at > ready ? result.read_at : ready;
    /* 复制必须在 A 被重新占用前完成。等于截止时刻也拒绝，
     * 因为本模型不保证两个同刻操作中复制一定先完成。 */
    result.drops = ready >= first.stamp + PERIOD;
    for (int t = 0; t <= result.consume_at; ++t) {
        if (t % PERIOD == 0) handoff(slots, t);
        if (t == first.stamp + s && !result.drops) {
            /* 已预留完整复制窗口。这里按值保存，直到 ready 才允许消费。 */
            result.snapshot = first.source->data;
        }
        if (t == result.read_at) {
            result.writing = first.source->writing;
            if (!result.writing) result.direct = first.source->data;
        }
    }
    return result;
}

/* 逐个检验交接边界和时延组合。禁用 assert 的编译也执行检查。 */
static bool check_all(void) {
    for (int d = 0; d <= 12; ++d) {
        for (int s = 0; s <= 5; ++s) {
            Result r = simulate(d, s);
            int expected = d < 4 ? 1 : (d >= 8 && d < 12 ? 3 : 0);
            if (r.writing != (expected == 0) || r.direct.frame != expected ||
                r.direct.value != 101 * expected || r.read_at != 4 + d ||
                r.consume_at != (4 + d > 5 + s ? 4 + d : 5 + s) ||
                r.drops != (s >= 3) || r.snapshot.frame != (s < 3 ? 1 : 0) ||
                r.snapshot.value != (s < 3 ? 101 : 0)) return false;
        }
    }
    return true;
}

static void show(int d, int s) {
    Result r = simulate(d, s);
    printf("d=%d s=%d notice=%d@%dms\n", d, s, r.notified_frame, r.notified_stamp);
    if (r.writing) printf("ptr@%dms WRITING\n", r.read_at);
    else printf("ptr@%dms frame=%d value=%d %s\n", r.read_at, r.direct.frame,
                r.direct.value, r.direct.frame == r.notified_frame ? "OK" : "MISMATCH");
    if (r.drops) printf("copy DROP drops=%d\n", r.drops);
    else printf("copy@%dms frame=%d value=%d drops=0\n", r.consume_at,
                r.snapshot.frame, r.snapshot.value);
}

static bool delay(const char *arg, int max, int *n) {
    char *end;
    long value = strtol(arg, &end, 10);
    if (end == arg || *end || value < 0 || value > max) return false;
    *n = (int)value;
    return true;
}

int main(int argc, char **argv) {
    int d = 9, s = 1;
    if (argc != 1 && (argc != 3 || !delay(argv[1], 12, &d) || !delay(argv[2], 5, &s))) {
        fputs("Usage: dma [d(0..12) s(0..5)]\n", stderr);
        return EXIT_FAILURE;
    }
    if (!check_all()) {
        fputs("Timing check failed\n", stderr);
        return EXIT_FAILURE;
    }
    show(d, s);
    if (argc == 1) {
        show(3, 2);
        show(4, 3);
        show(8, 1);
        show(12, 0);
    }
    return EXIT_SUCCESS;
}
