#include <stdio.h>
#include <assert.h>

/* 简化为连续、不重叠的两个 256 字节窗口。输入偏移是相对于整个区域的。
 * 只模拟策略，未操作 MPU，也不会访问真实内存地址。 */
static int permit(unsigned offset, unsigned length, int writing) {
    if (offset >= 512 || length == 0) return 0;
    if (writing && offset < 256) return 0;
    unsigned room = 256 - offset % 256;
    return length <= room;
}

int main(void) {
    int a = permit(240,16,0), b = permit(240,17,0);
    int c = permit(240,16,1), d = permit(256,16,1);
    printf("read=%d cross=%d write=%d output=%d\n", a,b,c,d);
    assert(a && !b && !c && d);
    assert(!permit(0,0,0) && !permit(240,~0u,0) && !permit(512,1,1));
    return 0;
}
