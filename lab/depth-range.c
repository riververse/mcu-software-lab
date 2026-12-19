/* 有符号定点低通的一步范围审计。用 C11 的宽运算建立参考值，
 * 显式检查每一个拟落在 16 位有符号槽内的结果。所有测试均为合成输入。
 * 例：gcc -std=c11 -O2 -Wall -Wextra depth-range.c -o depth-range
 *     ./depth-range delta 64 128   或   ./depth-range blend 192 128
 */
#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

typedef struct { int32_t lo, hi; } Interval;

/* 同一原始变量的不同出现先各自取极值，得到保守外包。系数非负。
 * 此处等效于分别给两个乘积做区间传播，然后做区间加法。 */
static Interval box_sum(int delta, int32_t k, int32_t n) {
    const int32_t a = delta ? 256 : 256 - k;
    const int32_t lo = delta ? 1 - 2*n : -n;
    const int32_t hi = delta ? 2*n - 1 : n - 1;
    const Interval box = {-a*n + k*lo, a*(n-1) + k*hi};
    return box;
}

static int outside(int32_t v) {
    return v < -32768 || v > 32767;
}

/* 入口已将 k 限定在 0～256，n 限定在 1～128。
 * 减法绝对值最多 255，乘积最多 65280，和的粗界也小于 100000。
 * 宽算后检查候选位宽，即使遇到反例也能继续计算参考输出。
 * 若舍入提前、范围推导错误或输出离开状态域，分别计数或报错。 */
static int audit(int delta, int32_t k, int32_t n) {
    const Interval box = box_sum(delta, k, n);
    Interval exact = {INT32_MAX, INT32_MIN};
    uint32_t count = 0, bad = 0, changed = 0;
    for (int32_t s = -n; s < n; ++s) {
        for (int32_t x = -n; x < n; ++x) {
            const int32_t a = (delta ? 256 : 256 - k) * s;
            const int32_t b = k * (delta ? x - s : x);
            const int32_t p = a + b;
            const int32_t next = p / 256;
            if (outside(a) || outside(b) || outside(p)) {
                if (bad == 0) {
                    printf("first s=%" PRId32 " x=%" PRId32 " b=%" PRId32 "\n", s, x, b);
                }
                ++bad;
            }
            if (p != (256-k)*s + k*x || p < box.lo || p > box.hi ||
                next < -n || next >= n) return 1;
            if (next != s + k*(x-s)/256) ++changed;
            if (p < exact.lo) exact.lo = p;
            if (p > exact.hi) exact.hi = p;
            ++count;
        }
    }
    printf("box(P)=[%" PRId32 ",%" PRId32 "]\n", box.lo, box.hi);
    printf("exact(P)=[%" PRId32 ",%" PRId32 "]\n", exact.lo, exact.hi);
    printf("violations=%" PRIu32 "/%" PRIu32 "\n", bad, count);
    printf("early_division_mismatch=%" PRIu32 "/%" PRIu32 "\n", changed, count);
    return exact.lo != -256*n || exact.hi != 256*(n-1);
}

/* 接受 0～256 的十进制整数。遇到首个超限前缀立即拒绝，
 * 所以扫描任意长度输入时，乘十的左操作数最多为 256。 */
static int32_t small_number(const char *p) {
    int32_t number = 0;
    if (!*p) return -1;
    for (; *p; ++p) {
        if (*p < '0' || *p > '9') return -1;
        number = number*10 + (*p - '0');
        if (number > 256) return -1;
    }
    return number;
}

/* 零参数复现默认对照。退出码 0 表示审计通过，1 为推导与枚举矛盾，
 * 2 为输入不合法。16 位候选方案的越界数量由 violations 单独报告。 */
int main(int argc, char **argv) {
    if (argc == 1) return audit(1, 64, 128);
    if (argc == 4) {
        const int delta = strcmp(argv[1], "delta") == 0;
        const int32_t k = small_number(argv[2]), n = small_number(argv[3]);
        if ((delta || strcmp(argv[1], "blend") == 0) && k >= 0 && n >= 1 && n <= 128) {
            return audit(delta, k, n);
        }
    }
    fputs("usage: depth-range {delta|blend} k[0..256] n[1..128]\n", stderr);
    return 2;
}
