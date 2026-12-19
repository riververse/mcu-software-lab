/* 固定优先级响应时间分析，教材配套的独立 C11 算例。所有时间均为合成的整数微秒。
 * 单核可完全抢占，三个周期任务同步释放，无锁、无自悬挂、无抖动，切换成本为零。
 * 优先级 A > B > L，A 每 100 微秒用 18，B 每 T_B 用 24，L 每 250 用 C_L。
 * 编译示例：gcc -std=c11 -Wall -Wextra -pedantic depth-rta.c -o depth-rta
 * 运行示例：./depth-rta 59 118 120   参数依次为 C_L、T_B、D_L。
 */
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>

enum { CA = 18, TA = 100, CB = 24, TL = 250 };

/* 计算半开区间 [0, w) 中的周期到达次数。w、t 都是正整数。
 * 恰在 w 到达的工作不影响 w 时刻已完成的任务。分开取商、余数，避免先加再除。 */
static int releases(int w, int t) {
    return w / t + (w % t != 0);
}

/* 从 L 自身工作量开始求最小不动点。即使超期，也继续算清晚多少。
 * 输入范围经 main 校验，所有候选值均可用 int 表示。越过自身周期时停止，
 * 不把单次作业结论套在前后两次 L 可能重叠的情形上。 */
static int response(int cost, int tb) {
    int w = cost;
    while (w <= TL) {
        int a = releases(w, TA);
        int b = releases(w, tb);
        int next = cost + a * CA + b * CB;
        printf("w=%d A=%d B=%d next=%d\n", w, a, b, next);
        if (next == w) return w;
        w = next;
    }
    return -1;
}

/* 用独立的调度模拟核对迭代。每个整数时刻先释放作业，再把 [t,t+1)
 * 交给最高优先级就绪任务。L 用完最后一拍就返回完成时刻，不让下一拍抢走结果。 */
static int replay(int cost, int tb) {
    int a = 0, b = 0;
    for (int t = 0; t < TL; ++t) {
        if (t % TA == 0) a += CA;
        if (t % tb == 0) b += CB;
        if (a > 0) --a;
        else if (b > 0) --b;
        else if (--cost == 0) return t + 1;
    }
    return -1;
}

/* 反求截止前 L 最多能花多少时间。只需在干扰量即将跳升的位置和期限处取值。
 * 若连 1 微秒也放不下，返回 0。这里仅遍历不超过 250 个整数，便于与手算对照。 */
static int budget(int tb, int deadline) {
    int best = 0;
    for (int t = 1; t <= deadline; ++t) {
        if (t % TA && t % tb && t != deadline) continue;
        int room = t - CA * releases(t, TA) - CB * releases(t, tb);
        if (room > best) best = room;
    }
    return best;
}

/* 仅接受给定区间内的十进制整数，拒绝不完整参数和溢出，失败返回 -1。 */
static int read_us(const char *s, int lo, int hi) {
    char *end = NULL;
    errno = 0;
    long n = strtol(s, &end, 10);
    if (errno || end == s || *end || n < lo || n > hi) return -1;
    return (int)n;
}

int main(int argc, char **argv) {
    int cost = 59, tb = 118, deadline = 120;
    if (argc == 4) {
        cost = read_us(argv[1], 1, 100);
        tb = read_us(argv[2], 100, 250);
        deadline = read_us(argv[3], 1, TL);
    }
    if ((argc != 1 && argc != 4) || cost < 0 || tb < 0 || deadline < 0) {
        fputs("Usage: depth-rta C_L[1..100] T_B[100..250] D_L[1..250]\n", stderr);
        return 2;
    }
    int r = response(cost, tb);
    int simulated = replay(cost, tb);
    int limit = budget(tb, deadline);
    if (r < 0 || r != simulated || (r <= deadline) != (cost <= limit)) {
        fputs("Check failed: no fixed point within TL or replay mismatch.\n", stderr);
        return 1;
    }
    printf("R=%d replay=%d D=%d slack=%d limit=%d %s\n",
           r, simulated, deadline, deadline - r, limit, r <= deadline ? "PASS" : "MISS");
    /* 退出码报告工具本身是否成功。超期的样本也是有效的分析结果。 */
    return 0;
}
