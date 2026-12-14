#include <stdio.h>
#include <assert.h>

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
