#include <stdio.h>
#include <assert.h>

/* 固定本地示例。进入每一步都扣除预算，停止也算一步。
 * 只在明确停止时提交，预算不足或缺失停止时保留旧值。 */
enum Op { LOAD_TWO, PLUS_THREE, DOUBLE_IT, PLUS_ONE, STOP };
static int run(unsigned remaining, int old) {
    const enum Op code[] = {LOAD_TWO, PLUS_THREE, DOUBLE_IT, PLUS_ONE, STOP};
    int tmp = 0;
    for (unsigned i = 0; i < sizeof code / sizeof code[0]; ++i) {
        if (!remaining) return old;
        --remaining;
        switch (code[i]) {
            case LOAD_TWO:   tmp = 2; break;
            case PLUS_THREE: tmp += 3; break;
            case DOUBLE_IT:  tmp *= 2; break;
            case PLUS_ONE:   tmp += 1; break;
            case STOP:       return tmp;
        }
    }
    return old;
}

int main(void) {
    for (unsigned i = 0; i <= 6; ++i) {
        int value = run(i, 7);
        printf("budget=%u published=%d\n", i, value);
        assert(value == (i < 5 ? 7 : 11));
    }
    return 0;
}
