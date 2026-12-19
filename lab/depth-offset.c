/* 用法：depth-offset [交换记录 1|2|3|conflict] [单侧误差 0|20|80] [时限 220|160|120]
 * 所有数字都来自虚构的离线样本，单位为微秒。时间范围已知，int64_t 可容纳所有差值。
 * 三次校准中两只钟同速，偏移固定，各方向的链路耗时非负。校准后的漂移另计。
 * 放进真实代码前需单独处理计数器回绕、溢出、计时分辨率和乱序。 */
#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

typedef struct {
    int64_t send_a, recv_b, send_b, recv_a;
} Exchange;

typedef struct { int64_t lo, hi; } Interval;

/* 新的上下限来自同一轮的两个方向。交集为空时应停止使用这次校准。 */
static int refine(Interval *offset, Exchange e) {
    int64_t lo = e.send_b - e.recv_a;
    int64_t hi = e.recv_b - e.send_a;
    if (lo > offset->lo) offset->lo = lo;
    if (hi < offset->hi) offset->hi = hi;
    return offset->lo <= offset->hi;
}

/* 返回与命令行选项匹配的下标；对未知选项报错，避免把输入错误静默当成零。 */
static int pick(const char *text, const char *const choices[]) {
    for (int i = 0; choices[i]; ++i)
        if (strcmp(choices[i], text) == 0) return i;
    return -1;
}

int main(int argc, char **argv) {
    const char *const count[] = {"1", "2", "3", "conflict", NULL};
    const char *const uncertainty[] = {"0", "20", "80", NULL};
    const char *const limit[] = {"220", "160", "120", NULL};
    int k = argc > 1 ? pick(argv[1], count) : 1;
    int d = argc > 2 ? pick(argv[2], uncertainty) : 0;
    int t = argc > 3 ? pick(argv[3], limit) : 0;
    if (argc > 4 || k < 0 || d < 0 || t < 0) {
        fputs("depth-offset [1|2|3|conflict] [0|20|80] [220|160|120]\n", stderr);
        return 2;
    }
    Exchange samples[] = {
        {1000, 1920, 1940, 1260}, {2000, 2840, 2860, 2120}, {3000, 3810, 3830, 3080}
    };
    if (k == 3) { samples[2].recv_b += 140; samples[2].send_b += 140; }
    const int64_t margin = (int64_t[]){0, 20, 80}[d];
    const int64_t deadline = (int64_t[]){220, 160, 120}[t];
    Interval offset = {INT64_MIN, INT64_MAX};
    for (int i = 0; i < (k == 3 ? 3 : k + 1); ++i) {
        if (!refine(&offset, samples[i])) {
            printf("CONFLICT exchange=%d\n", i + 1);
            return 0;
        }
    }
    /* 先换算时钟，再形成数据年龄区间。时限取闭区间，上界等于时限仍满足。 */
    int64_t raw = 1004400 - 1005000;
    int64_t youngest = raw + offset.lo - margin;
    int64_t oldest = raw + offset.hi + margin;
    const char *verdict = oldest <= deadline ? "FRESH" :
                          youngest > deadline ? "STALE" : "UNKNOWN";
    printf("offset=[%" PRId64 ",%" PRId64 "] age=[%" PRId64 ",%" PRId64 "] %s\n",
           offset.lo, offset.hi, youngest, oldest, verdict);
    return 0;
}
