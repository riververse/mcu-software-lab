#include <stdio.h>
#include <assert.h>

/* 用整数平滑和阈值判断代替整条推理链，专注初始状态的影响。 */
static int replay(int state) {
    const int samples[3] = {16,16,16};
    printf("initial=%d:", state);
    for (int i = 0; i < 3; ++i) {
        state = (state * 3 + samples[i]) / 4;
        printf(" %d", state);
    }
    printf(" alarm=%d\n", state >= 11);
    return state;
}

int main(void) {
    int a = replay(0), b = replay(8);
    assert(a == 9 && b == 12);
    return 0;
}
