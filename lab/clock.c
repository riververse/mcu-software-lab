#include <stdio.h>
#include <assert.h>

/* 固定两个共同捕获点，所有时间单位为微秒。
 * 这个数据范围的乘积可放入 long long。扩展到长时间窗口前要先检查溢出。 */
int main(void) {
    long long a1 = 0, a2 = 10000000;
    long long b1 = 100, b2 = 10000300;
    long long da = a2 - a1, db = b2 - b1;
    assert(db > 0 && da > 0);
    long long ppm = (db - da) * 1000000 / da;
    long long raw = 5000200;
    long long converted = a1 + (raw - b1) * da / db;
    printf("offset_us=%lld drift_ppm=%lld\nB=%lld -> A=%lld\n",
           b1 - a1, ppm, raw, converted);
    assert(ppm == 20 && converted == 5000000);
    return 0;
}
