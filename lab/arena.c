#include <stdio.h>
#include <assert.h>
#include <limits.h>

/* 演示字节存放的位置。只追踪每块的第一个字节，不进行频谱运算。
 * 允许 A 与 C 共用首地址的前提是第 3 步后无人再读 A。
 * 固定工作区共 7 KiB，指针、局部变量和程序自身均不计入这段空间。 */
_Static_assert(CHAR_BIT == 8, "This example uses 8-bit bytes");
static void reuse_demo(void) {
    static unsigned char pool[7 * 1024];
    unsigned char *a = pool;
    unsigned char *b = pool + 4 * 1024;
    unsigned char *c = pool;

    a[0] = 42;       /* 第 1 步，记下一个样本 */
    b[0] = a[0];     /* 第 2～3 步，读完 A，保留结果 */
    c[0] = 7;        /* 第 4 步，写入报文编号 */
    printf("A=%u B=%u C=%u\n", (unsigned)a[0], (unsigned)b[0], (unsigned)c[0]);
    assert(a[0] == 7 && b[0] == 42);
}

/* 生存期按闭区间计算。空间用 KiB，偏移用半开区间，末尾可以相接。 */
typedef struct { int first, last, size, base; } Block;

static int conflict(Block a, Block b) {
    int time_shared = a.first <= b.last && b.first <= a.last;
    int mem_shared = a.base < b.base + b.size && b.base < a.base + a.size;
    return time_shared && mem_shared;
}

/* 输入已按尺寸降序。逐个尝试起点，每次跨过一个冲突块，再检查所有旧块。 */
static int layout(Block blocks[], int n) {
    int peak = 0;
    for (int i = 0; i < n; ++i) {
        Block *p = blocks + i;
        p->base = 0;
        for (int j = 0; j < i;) {
            if (conflict(*p, blocks[j])) {
                p->base = blocks[j].base + blocks[j].size;
                j = 0;
            } else {
                ++j;
            }
        }
        if (p->base + p->size > peak) peak = p->base + p->size;
    }
    return peak;
}

int main(void) {
    /* 故意回看 A 的首字节，仅用于说明覆盖。生产程序不能再把它当旧样本。 */
    reuse_demo();
    for (int last = 1; last <= 6; ++last) {
        Block b[] = {{1,last,4,0}, {2,5,3,0}, {4,6,2,0}};
        int peak = layout(b, 3);
        for (int i = 0; i < 3; ++i)
            for (int j = 0; j < i; ++j)
                assert(!conflict(b[i], b[j]));
        printf("last=%d  A=%d B=%d C=%d peak=%d\n",
               last, b[0].base, b[1].base, b[2].base, peak);
        assert(peak == (last == 1 ? 5 : last <= 3 ? 7 : 9));
    }
    return 0;
}
