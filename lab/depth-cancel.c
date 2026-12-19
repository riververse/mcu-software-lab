/* 单槽定时器的有界交错枚举器。用 C11 编译，无需线程库或开发板。
 * 分支复制的是逻辑状态，所有原子动作都被显式地串行化。它检查契约，
 * 不靠真实线程偶遇故障，也不声称编译器与硬件提供了所需的内存顺序。
 * 例：gcc -std=c11 -Wall -Wextra -Werror depth-cancel.c -o depth-cancel
 *     ./depth-cancel 2 4 2
 * 参数为方案（0 只检查、1 仅状态、2 联合认领）、重挂次数、代号位宽。
 */
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdatomic.h>

enum phase { READY, TAKEN, CANCELLED, DONE };
enum scheme { CHECK, STATE, TAGGED };
enum worker { QUEUED, ENTER, EXITED };
enum { MAX_REARMS = 4, MAX_STEPS = 3 + MAX_REARMS };

/* 低两位为阶段，其余位为代号。旧消息在进入模型前已经带着代号 0 排队。
 * 本例只有一个槽。若槽跨池复用，身份还需包含相应的池和槽标识。
 */
static unsigned pack(unsigned tag, unsigned phase) {
    return (tag << 2) | phase;
}

typedef struct {
    unsigned mode, rearms, mask;
} Config;

typedef struct {
    unsigned word;          /* 被两个参与者共享的槽的快照 */
    unsigned armed;         /* 不回绕的重挂计数，仅用于调度与观察 */
    enum worker pc;
    bool tried, cancelled, ran;
} Machine;

typedef struct {
    unsigned total, bad, shortest;
    char witness[MAX_STEPS + 1];
} Report;

/* 对每个搜索分支临时重建原子对象，不对带锁的原子对象做按位复制。
 * 成功路径必须在一次比较交换中同时验证代号与待执行状态。
 * 失败后 expected 已被覆盖；旧消息不能拿新值继续尝试认领。
 */
static bool claim(atomic_uint *slot, unsigned ticket) {
    unsigned expected = pack(ticket, READY);
    return atomic_compare_exchange_strong(slot, &expected, pack(ticket, TAKEN));
}

/* 一个 G 步。STATE 模拟只比较阶段的算法，错误地采用当前槽的代号。
 * 这里的读取与认领被调度器视为不可拆分，即便给它这个优势仍有反例。
 */
static bool gate(Machine *m, unsigned mode) {
    if (mode == CHECK) return m->word == pack(0, READY);
    atomic_uint slot;
    atomic_init(&slot, m->word);
    const unsigned ticket = mode == TAGGED ? 0 : m->word >> 2;
    const bool ok = claim(&slot, ticket);
    m->word = atomic_load(&slot);
    return ok;
}

/* 保留参与者各自的程序顺序，深度优先走完两个仍可推进的分支。
 * G 判定/认领，E 提交回调副作用，C 取消，R 重新挂载。
 * 不向已经退出的参与者分配空步骤。每个叶节点算一条完整历史。
 */
static void visit(Config cfg, Machine state, unsigned depth,
                  char path[MAX_STEPS + 1], Report *report) {
    const bool can_work = state.pc != EXITED;
    const bool can_arm = state.cancelled && state.armed < cfg.rearms &&
        (state.word & 3u) != TAKEN && (state.word & 3u) != DONE;

    if (!can_work && state.tried && !can_arm) {
        ++report->total;
        if (state.cancelled && state.ran) {
            ++report->bad;
            if (depth < report->shortest) {
                report->shortest = depth;
                for (unsigned i = 0; i < depth; ++i) report->witness[i] = path[i];
                report->witness[depth] = '\0';
            }
        }
        return;
    }
    if (can_work) {
        Machine w = state;
        if (w.pc == QUEUED) {
            path[depth] = 'G';
            w.pc = gate(&w, cfg.mode) ? ENTER : EXITED;
        } else {
            path[depth] = 'E';
            w.ran = true;
            w.pc = EXITED;
            /* 无认领的陈旧动作只记副作用，不向已取消或新建的槽写回。 */
            if (!w.cancelled || cfg.mode != CHECK)
                w.word = pack(w.word >> 2, DONE);
        }
        visit(cfg, w, depth + 1, path, report);
    }
    if (!state.tried) {
        Machine c = state;
        path[depth] = 'C';
        c.tried = true;
        c.cancelled = c.word == pack(0, READY);
        if (c.cancelled) c.word = pack(0, CANCELLED);
        visit(cfg, c, depth + 1, path, report);
    } else if (can_arm) {
        Machine a = state;
        path[depth] = 'R';
        ++a.armed;
        a.word = pack(a.armed & cfg.mask, READY);
        visit(cfg, a, depth + 1, path, report);
    }
}

int main(int argc, char **argv) {
    unsigned mode = CHECK, rearms = 0, bits = 2;
    if (argc == 4) {
        unsigned *args[] = { &mode, &rearms, &bits };
        for (int i = 0; i < 3; ++i) {
            const char *s = argv[i+1];
            if (!*s || s[1] || *s < '0' || *s > '9') return EXIT_FAILURE;
            *args[i] = (unsigned)(*s - '0');
        }
    } else if (argc != 1) return EXIT_FAILURE;
    if (mode > TAGGED || rearms > MAX_REARMS || !(bits == 1 || bits == 2 || bits == 8))
        return EXIT_FAILURE;
    const Config cfg = {mode, rearms, (1u << bits) - 1u};
    const Machine initial = {.word = pack(0, READY), .pc = QUEUED};
    Report report = {.shortest = MAX_STEPS + 1u};
    char path[MAX_STEPS + 1] = {0};
    visit(cfg, initial, 0, path, &report);
    printf("paths=%u bad=%u witness=%s\n", report.total, report.bad,
           report.bad ? report.witness : "-");
    return EXIT_SUCCESS;
}
