import type { Scenario } from './types'

/**
 * 本题给定实例（按题面规则落定的一组可核对数据）。
 *
 * 题面只给了规则与核对线索、未附数值清单，这里给出一个严格满足全部线索的
 * 最小完备实例：一车两层、一个两层货架、两个邮包；两种初装方案正好是
 * “谁在下层”的两种排法；短路线只过一次接缝，且翻面之前全部不超重，
 * 第一次翻面后唯一超重的包即“首次压坏的包”。引擎本身数据驱动，
 * 若拿到装车时的真实清单，替换本文件即可重算。
 *
 * 数值单位统一（重量与承重同单位）；判定一律“载荷 > 上限”才压坏，
 * 恰好等于上限视为达到极限但不压坏。
 */
export const SCENARIO: Scenario = {
  title: '折返邮路 · 两层积木邮包试装',
  unit: '单位重量',
  parcels: [
    {
      id: 'B',
      name: '蓝梁块',
      kind: 'rigid',
      color: '#6ea6c2',
      weight: 4,
      markCap: 9,
      reverseCap: 4,
      spec: '硬质积木梁；装车指定的承重面额定 9，背面仅 4。',
    },
    {
      id: 'C',
      name: '黄软包',
      kind: 'soft',
      color: '#ffe395',
      weight: 5,
      softCap: 9,
      spec: '软包；最大承重固定为 9，朝向改变不改变上限。',
    },
  ],
  racks: [{ id: 'R1', name: '主货架（上下两层）' }],
  schemes: [
    {
      id: 'JIA',
      name: '方案甲 · 软包垫底',
      tagline: 'C 黄软包装下层，B 蓝梁块装上层；两包指定承重面均朝车架上层。',
      placements: {
        C: { rackId: 'R1', layer: 0, markDir: 1 },
        B: { rackId: 'R1', layer: 1, markDir: 1 },
      },
    },
    {
      id: 'YI',
      name: '方案乙 · 硬梁垫底',
      tagline: 'B 蓝梁块装下层（指定承重面朝向受载的上层方向），C 黄软包装上层。',
      placements: {
        B: { rackId: 'R1', layer: 0, markDir: 1 },
        C: { rackId: 'R1', layer: 1, markDir: 1 },
      },
    },
  ],
  routes: [
    {
      id: 'SHORT',
      name: '核对短路线 S（仅一次翻面）',
      short: true,
      mailbox: { id: 'MS', name: '核对邮筒', facing: -1 },
      steps: [
        { kind: 'move', label: '直道驶向接缝（未跨接缝）' },
        { kind: 'seam', seam: true, label: '通过扭转接缝 · 第 1 次局部上下翻转' },
        { kind: 'move', label: '驶入核对邮筒（短程终点）' },
      ],
    },
    {
      id: 'MAIN',
      name: '主邮路 M（三次接缝 · 终点邮筒翻面朝向）',
      mailbox: { id: 'M', name: '终点邮筒', facing: -1 },
      steps: [
        { kind: 'move', label: '出库直道' },
        { kind: 'seam', seam: true, label: '扭转接缝 ① · 翻面' },
        { kind: 'move', label: '环带区间行驶' },
        { kind: 'seam', seam: true, label: '扭转接缝 ② · 再翻面' },
        { kind: 'move', label: '环带区间行驶' },
        { kind: 'seam', seam: true, label: '扭转接缝 ③ · 第三次翻面' },
        { kind: 'move', label: '抵达终点邮筒' },
      ],
    },
  ],
}

export const faceDirLabel = (d: 1 | -1): string =>
  d === 1 ? '朝车架上层（↑）' : '朝车架下层（↓）'

export const facingLabel = (f: 1 | -1): string =>
  f === 1 ? '出发朝向（正置 ▲）' : '翻面朝向（翻转 ▼）'
