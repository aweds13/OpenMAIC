#!/usr/bin/env node
/**
 * 五层文档门禁的跨平台入口。
 *
 * 为什么需要这个包装：`scripts/check-layers.py` 是纯标准库脚本，但**解释器名字
 * 在两个地方不一样** —— Windows 上是 `python`（`python3` 是 Microsoft Store 的
 * 占位别名，跑起来只会提示去装应用），Ubuntu 上是 `python3`（`python` 不保证
 * 存在）。所以在 `package.json` 里写死任何一个名字，都会在另一半上失效 ——
 * 而失效的样子是「命令找不到」，很容易被当成「这次不用跑」。
 *
 * 这个入口做一件事：找出**第一个真的能跑起来**的解释器，用它执行原脚本，
 * 把它的输出原样透传、退出码原样返回。判据本身一个字都不在这里 —— 全在
 * `scripts/check-layers.py` 里，改判据只改那一份。
 *
 * 一个候选都不成立时**退 2**（不是 0）：缺解释器不等于文档合格。
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const SCRIPT = join(process.cwd(), 'scripts', 'check-layers.py');

/** 候选解释器，按优先级。`py -3` 是 Windows 上的 launcher，装了才有。 */
const CANDIDATES = [
  ['python3', ['-X', 'utf8']],
  ['python', ['-X', 'utf8']],
  ['py', ['-3', '-X', 'utf8']],
];

/** 这个解释器在不在、能不能跑（`-c ''` 是最小代价的探针）。 */
function works(command, prefixArgs) {
  const probe = spawnSync(command, [...prefixArgs, '-c', ''], { stdio: 'ignore' });
  return probe.status === 0;
}

let chosen = null;
for (const [command, prefixArgs] of CANDIDATES) {
  if (works(command, prefixArgs)) {
    chosen = { command, prefixArgs };
    break;
  }
}

if (!chosen) {
  console.error(
    '找不到可用的 Python 解释器（试过 python3 / python / py -3）。\n' +
      '文档门禁没跑成 —— 这不等于通过。',
  );
  process.exit(2);
}

const result = spawnSync(chosen.command, [...chosen.prefixArgs, SCRIPT], {
  stdio: 'inherit',
});

// 信号终止时 status 是 null，用 1 而不是 0：被杀掉的检查不算通过。
process.exit(result.status ?? 1);
