#include <stdio.h>
#include <assert.h>

/* 枚举四步。只允许确认已经发送过的事务，丢弃无效环境输入。
 * 被检验的性质是每次提交所用确认号必须属于当前事务。 */
enum { START, TIMEOUT, ACK_ONE, ACK_TWO };
static int violates(unsigned path, int guard) {
    int issued = 0, waiting = 0;
    for (int i = 0; i < 4; ++i, path /= 4) {
        int event = (int)(path % 4);
        if (event == START) {
            if (!waiting && issued < 2) waiting = ++issued;
        } else if (event == TIMEOUT) {
            waiting = 0;
        } else {
            int ack = event == ACK_ONE ? 1 : 2;
            if (ack > issued || !waiting) continue;
            if (guard && ack != waiting) continue;
            if (ack != waiting) return 1;
            waiting = 0;
        }
    }
    return 0;
}

int main(void) {
    int stale = 0, good = 0;
    for (unsigned p = 0; p < 256; ++p) {
        stale |= violates(p, 0);
        good  |= violates(p, 1);
    }
    printf("depth=4 paths=256\nstale witness=%d guarded=%d\n", stale, good);
    assert(violates(START + TIMEOUT*4 + START*16 + ACK_ONE*64, 0));
    assert(stale == 1 && good == 0);
    return 0;
}
