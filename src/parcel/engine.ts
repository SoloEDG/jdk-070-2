import type {
  CrushEvent,
  FaceUsed,
  Frame,
  LoadCheck,
  Parcel,
  Scheme,
  Route,
  Scenario,
  SimResult,
  UnloadEntry,
} from './types'

/**
 * 两层积木邮包的运输 / 翻面 / 压坏 / 卸包核算。
 *
 * 核心规则（与题面一一对应）：
 * 1. 车只装两层：每个货架只有 layer 0（车架下层）与 layer 1（车架上层）。
 * 2. 每个包装车时指定其“承重面”朝向（placement.markDir，原始面，回看可查）。
 * 3. 软包最大承重固定（softCap，与受载面/朝向无关）；硬质包按实际受载面取
 *    markCap（指定承重面正好受载）或 reverseCap（反面受载）。
 * 4. 每跨过一个扭转接缝，整车局部上下翻转一次：flip = -flip。
 *    包的身份与叠放层位沿车架不动；重力受载侧换到另一层：
 *      flip = +1 时底位 = layer 0，底位包的 +y 面受载（faceDir = +1）；
 *      flip = -1 时底位 = layer 1，底位包的 -y 面受载（faceDir = -1）。
 *    即当前实际受载面方向恒等于 flip。载荷 = 同货架另一层包的重量。
 * 5. load > cap 即压坏；同一包只记录首次压坏；压坏包不计交付。
 * 6. 到站卸包：先核对当前朝向与邮筒朝向一致；卸包顺序从“当前露出层”
 *    （flip=+1 时为 layer 1，flip=-1 时为 layer 0）开始，再卸另一层。
 */

const parcelIndex = (scenario: Scenario): Map<string, Parcel> =>
  new Map(scenario.parcels.map((p) => [p.id, p]))

export function simulate(scenario: Scenario, scheme: Scheme, route: Route): SimResult {
  const parcels = parcelIndex(scenario)
  const crushed = new Set<string>()
  const crushes: CrushEvent[] = []
  let seq = 0

  /** 找到某货架、某层位上的包 id。 */
  const pidAt = (rackId: string, layer: 0 | 1): string | undefined => {
    const hit = Object.entries(scheme.placements).find(
      ([, pl]) => pl.rackId === rackId && pl.layer === layer,
    )
    return hit?.[0]
  }

  const evaluateFrame = (
    frameIndex: number,
    stepIndex: number | null,
    label: string,
    flip: 1 | -1,
  ): Frame => {
    const checks: LoadCheck[] = []
    const newCrushes: CrushEvent[] = []

    for (const rack of scenario.racks) {
      const baseLayer: 0 | 1 = flip === 1 ? 0 : 1
      const mateLayer: 0 | 1 = (1 - baseLayer) as 0 | 1
      const baseId = pidAt(rack.id, baseLayer)
      const mateId = pidAt(rack.id, mateLayer)
      if (!baseId || !mateId) continue // 货架未装满两层时跳过（本实例每层均有包）

      const base = parcels.get(baseId)!
      const mate = parcels.get(mateId)!
      const load = mate.weight
      const faceDir = flip // 当前受载面沿车架的方向

      let cap: number
      let faceUsed: FaceUsed
      let faceDesc: string
      if (base.kind === 'soft') {
        cap = base.softCap!
        faceUsed = 'soft-fixed'
        faceDesc = `软包固定上限 ${cap}（不分朝向）`
      } else {
        const markDir = scheme.placements[baseId].markDir
        if (markDir === faceDir) {
          cap = base.markCap!
          faceUsed = 'marked'
          faceDesc = `装车指定的原始承重面正好受载，额定 ${cap}`
        } else {
          cap = base.reverseCap!
          faceUsed = 'reverse'
          faceDesc = `原始承重面朝向相反，由非承重反面受载，上限 ${cap}`
        }
      }

      const overload = load > cap
      const alreadyBroken = crushed.has(baseId)
      const formula =
        `${base.name}(${baseId}) 位于当前底位，承受 ${mate.name}(${mateId}) 重量 ` +
        `${load}；${faceDesc}；${load} ${overload ? '>' : '≤'} ${cap}${overload ? ' → 压坏' : ' → 安全'}`

      checks.push({
        rackId: rack.id,
        baseId,
        baseLayer,
        mateId,
        mateLayer,
        load,
        faceDir,
        faceUsed,
        cap,
        overload,
        alreadyBroken,
        formula,
      })

      if (overload && !alreadyBroken) {
        const event: CrushEvent = {
          seq: ++seq,
          stepIndex: stepIndex ?? 0,
          stepLabel: label,
          flip,
          parcelId: baseId,
          rackId: rack.id,
          load,
          cap,
          faceUsed,
          formula,
        }
        crushes.push(event)
        newCrushes.push(event)
        crushed.add(baseId)
      }
    }

    const exposedLayer: 0 | 1 = flip === 1 ? 1 : 0
    return { index: frameIndex, stepIndex, label, flip, exposedLayer, checks, newCrushes }
  }

  // 装车后初检（出发朝向），随后逐步推进路线。
  const frames: Frame[] = []
  let flip: 1 | -1 = 1
  frames.push(evaluateFrame(0, null, '装车后初检 · 出发朝向', flip))

  route.steps.forEach((step, i) => {
    if (step.kind === 'seam' || step.seam) flip = (flip * -1) as 1 | -1
    frames.push(evaluateFrame(i + 1, i + 1, step.label, flip))
  })

  const finalFlip = flip
  const orientationOk = route.mailbox.facing === finalFlip
  const exposedLayer: 0 | 1 = finalFlip === 1 ? 1 : 0

  // 卸包顺序：当前露出层优先；同层按货架顺序；再卸另一层。
  const rackOrder = new Map(scenario.racks.map((r, i) => [r.id, i]))
  const ordered = [...scenario.parcels].sort((a, b) => {
    const pa = scheme.placements[a.id]
    const pb = scheme.placements[b.id]
    const ea = pa.layer === exposedLayer ? 0 : 1
    const eb = pb.layer === exposedLayer ? 0 : 1
    if (ea !== eb) return ea - eb
    const ra = rackOrder.get(pa.rackId) ?? 0
    const rb = rackOrder.get(pb.rackId) ?? 0
    if (ra !== rb) return ra - rb
    return pa.layer - pb.layer
  })

  const unload: UnloadEntry[] = ordered.map((p, i) => {
    const pl = scheme.placements[p.id]
    const exposed = pl.layer === exposedLayer
    let state: UnloadEntry['state']
    let reason: string
    if (crushed.has(p.id)) {
      state = 'crushed'
      reason = `途中已压坏（首次压坏见于第 ${crushes.find((c) => c.parcelId === p.id)?.stepIndex ?? '?'} 步），不计交付`
    } else if (!orientationOk) {
      state = 'orientation-blocked'
      reason = `当前朝向 ${finalFlip === 1 ? '+1' : '-1'} 与邮筒要求朝向 ${route.mailbox.facing === 1 ? '+1' : '-1'} 不一致，不能用当前邮筒朝向卸包`
    } else {
      state = 'delivered'
      reason = exposed ? '位于当前露出层，按规则最先卸出并投递' : '露出层卸空后卸出并投递'
    }
    return { order: i + 1, parcelId: p.id, layer: pl.layer, exposed, state, reason }
  })

  const deliveredIds = unload.filter((u) => u.state === 'delivered').map((u) => u.parcelId)
  const crushedIds = [...crushed]

  return {
    scheme,
    route,
    frames,
    crushes,
    firstCrushedId: crushes[0]?.parcelId ?? null,
    finalFlip,
    orientationOk,
    unload,
    deliveredIds,
    crushedIds,
    deliveredCount: deliveredIds.length,
    total: scenario.parcels.length,
  }
}

/** 便捷：按 id 取方案 / 路线。 */
export function pickScheme(scenario: Scenario, id: string): Scheme {
  const s = scenario.schemes.find((x) => x.id === id)
  if (!s) throw new Error(`未知方案 ${id}`)
  return s
}

export function pickRoute(scenario: Scenario, id: string): Route {
  const r = scenario.routes.find((x) => x.id === id)
  if (!r) throw new Error(`未知路线 ${id}`)
  return r
}
