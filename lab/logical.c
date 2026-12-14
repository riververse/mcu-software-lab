#include <stdio.h>
#include <assert.h>

/* 第一阶段接收，第二阶段提交。约定同一拍内先收齐量程和读数。
 * 若系统允许迟到或缺失，还须为拍的结束定义边界。 */
static int run(int gain_first, int deferred) {
    int gain = 1, input = 0, result = 0;
    for (int i = 0; i < 2; ++i) {
        if ((i == 0) == gain_first) {
            gain = 2;
        } else {
            input = 6;
            if (!deferred) result = gain * input;
        }
    }
    return deferred ? gain * input : result;
}

int main(void) {
    int a = run(0,0), b = run(1,0);
    int c = run(0,1), d = run(1,1);
    printf("arrival=%d,%d\nlogical=%d,%d\n", a,b,c,d);
    assert(a == 6 && b == 12 && c == 12 && d == 12);
    return 0;
}
