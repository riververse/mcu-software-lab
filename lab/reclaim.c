#include <stdio.h>
#include <assert.h>

/* 顺序模拟一次中途发布，旧对象始终有效，用覆盖内容模拟提前复用。
 * 真实并发还需要同步原语；不得把这个顺序模型直接放进中断。 */
typedef struct { int x, y; } Pair;
static Pair sample(int early) {
    Pair a = {10, 20}, b = {30, 40};
    const Pair *root = &a;
    const Pair *held = root;
    int x = held->x;
    root = &b; /* 已有读者仍保留 held。 */
    assert(root->x == 30);
    if (early) a = (Pair){50, 60};
    int y = held->y;
    held = NULL; /* 这里是读者明确报告的静止点。 */
    if (!early) a = (Pair){50, 60};
    return (Pair){x, y};
}

int main(void) {
    Pair p = sample(1), q = sample(0);
    printf("early=%d,%d\nsafe=%d,%d\n", p.x, p.y, q.x, q.y);
    assert(p.x == 10 && p.y == 60);
    assert(q.x == 10 && q.y == 20);
    return 0;
}
