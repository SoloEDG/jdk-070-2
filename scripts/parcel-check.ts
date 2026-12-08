// 积木邮包核算与断言（项目内可运行版本）。
// 运行：npm run parcel:check   （Node >= 22.6，使用 --experimental-strip-types）
// 作用：用“只在第一次翻面后超重”的短路线核对首次压坏的包，
//       并对两种初装方案 × 两条路线做全量核算与断言。
import assert from 'node:assert/strict'
import { SCENARIO } from '../src/parcel/scenario.ts'
import { simulate, pickScheme, pickRoute } from '../src/parcel/engine.ts'

const JIA = pickScheme(SCENARIO, 'JIA')
const YI = pickScheme(SCENARIO, 'YI')
const SHORT = pickRoute(SCENARIO, 'SHORT')
const MAIN = pickRoute(SCENARIO, 'MAIN')

const rJiaShort = simulate(SCENARIO, JIA, SHORT)
const rYiShort = simulate(SCENARIO, YI, SHORT)
const rJiaMain = simulate(SCENARIO, JIA, MAIN)
const rYiMain = simulate(SCENARIO, YI, MAIN)

const line = (s = '') => console.log(s)
line('============================================================')
line(' 积木邮包 · 两种初装方案比较 —— 机器核对报告')
line('============================================================')
line(`实例：${SCENARIO.title}；重量/承重单位：${SCENARIO.unit}；压坏判据：载荷 > 上限`)
for (const p of SCENARIO.parcels) {
  const cap = p.kind === 'soft' ? `固定上限 ${p.softCap}` : `额定承重面 ${p.markCap} / 反面 ${p.reverseCap}`
  line(`  · ${p.id} ${p.name}（${p.kind === 'soft' ? '软包' : '硬质积木'}） 重量 ${p.weight}；${cap}`)
}
for (const s of SCENARIO.schemes) {
  line(`  【${s.name}】`)
  for (const [pid, pl] of Object.entries(s.placements)) {
    line(`      ${pid} → ${pl.layer === 0 ? '车架下层' : '车架上层'}；原始承重面朝向 ${pl.markDir === 1 ? '车架上层(+1)' : '车架下层(-1)'}`)
  }
}

function dump(title: string, r: ReturnType<typeof simulate>) {
  line('')
  line(`---------------- ${title} ----------------`)
  line(`方案=${r.scheme.name} | 路线=${r.route.name}`)
  for (const f of r.frames) {
    line(`[帧 ${f.index}] ${f.label} | flip=${f.flip === 1 ? '+1' : '-1'} | 露出层=${f.exposedLayer === 1 ? '上层' : '下层'}`)
    for (const c of f.checks) line(`    ${c.formula}`)
    for (const e of f.newCrushes) line(`    ★ 压坏 #${e.seq}: ${e.parcelId} @第${e.stepIndex}步`)
  }
  line(`  >> 首次压坏：${r.firstCrushedId ?? '无'}；朝向匹配=${r.orientationOk}`)
  line(`  >> 卸包：${r.unload.map((u) => `${u.order}:${u.parcelId}(${u.state})`).join(' → ')}`)
  line(`  >> 交付 ${r.deliveredCount}/${r.total}：${r.deliveredIds.join('、') || '无'}；压坏：${r.crushedIds.join('、') || '无'}`)
}

dump('短路线 S · 方案甲', rJiaShort)
dump('短路线 S · 方案乙', rYiShort)
dump('主邮路 M · 方案甲', rJiaMain)
dump('主邮路 M · 方案乙', rYiMain)

// ---- 题面线索断言 ----
const preFlipFrames = rJiaShort.frames.filter((f) => f.flip === 1)
assert.ok(preFlipFrames.length >= 2)
for (const f of preFlipFrames) {
  assert.ok(f.checks.every((c) => !c.overload), `短路线翻面前帧 ${f.index} 不应超重`)
  assert.equal(f.newCrushes.length, 0)
}
line('\n✓ 线索1：短路线甲案第一次翻面之前全部安全（超重只出现在首次翻面后）')

const seamFrame = rJiaShort.frames.find((f) => f.stepIndex === 2)!
assert.equal(seamFrame.flip, -1)
const bCheck = seamFrame.checks.find((c) => c.baseId === 'B')!
assert.deepEqual(
  { load: bCheck.load, cap: bCheck.cap, faceUsed: bCheck.faceUsed, overload: bCheck.overload },
  { load: 5, cap: 4, faceUsed: 'reverse', overload: true },
)
assert.equal(rJiaShort.firstCrushedId, 'B')
assert.equal(rJiaShort.crushes.length, 1)
assert.equal(rJiaShort.crushes[0].stepIndex, 2)
line('✓ 线索2：短路线首次翻面后唯一超重 → 首次压坏 = B 蓝梁块（5 > 反面 4）')

assert.equal(JIA.placements.B.markDir, 1)
assert.equal(seamFrame.checks[0].faceDir, -1)
assert.notEqual(JIA.placements.B.markDir, seamFrame.checks[0].faceDir)
line('✓ 线索3（回看原始承重面）：B 装车指定承重面朝车架上层(+1)，翻面后受载方向 -1，恰为反面')

assert.equal(rYiShort.firstCrushedId, null)
assert.equal(rYiMain.firstCrushedId, null)
line('✓ 方案乙两路线均无压坏')

for (const r of [rJiaMain, rYiMain]) {
  assert.equal(r.finalFlip, -1)
  assert.equal(r.orientationOk, true)
  assert.equal(r.unload[0].exposed, true)
}
assert.deepEqual(rJiaMain.unload.map((u) => u.parcelId), ['C', 'B'])
assert.deepEqual(rYiMain.unload.map((u) => u.parcelId), ['B', 'C'])
line('✓ 到站规则：朝向匹配邮筒(-1)，且一律从当前露出层（flip=-1 → 车架下层位）起卸')

assert.equal(rJiaMain.deliveredCount, 1)
assert.deepEqual(rJiaMain.deliveredIds, ['C'])
assert.deepEqual(rJiaMain.crushedIds, ['B'])
assert.equal(rYiMain.deliveredCount, 2)
assert.deepEqual(rYiMain.deliveredIds, ['B', 'C'])
assert.deepEqual(rJiaShort.deliveredIds, ['C'])
assert.deepEqual(rYiShort.deliveredIds, ['B', 'C'])
line('✓ 交付比较：甲 1/2（仅 C，B 压坏不计）；乙 2/2（B、C 全达）')

line('\n全部断言通过 ✔  结论：方案乙（硬梁垫底、软包在上）优于方案甲（软包垫底、硬梁在上）。')
