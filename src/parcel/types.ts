// 积木邮包 · 两层试装 —— 领域类型
// 坐标约定：
//   车架纵轴 y：layer 0 = 车架下层（装车时的底位），layer 1 = 车架上层。
//   flip（朝向）：+1 = 出发朝向（整车正置，重力指向车架 -y，下层受力）；
//                -1 = 翻面朝向（跨过扭转接缝后整车局部上下翻转，重力指向车架 +y，上层受力）。
//   FaceDir：沿车架 y 轴的方向，+1 指向车架上层，-1 指向车架下层。

export type Facing = 1 | -1
export type FaceDir = 1 | -1
export type Layer = 0 | 1
export type ParcelKind = 'rigid' | 'soft'

/** 一个邮包（积木块 / 软包）的固有属性。 */
export interface Parcel {
  id: string
  name: string
  kind: ParcelKind
  color: string
  /** 重量（统一重量单位）。 */
  weight: number
  /** 硬质积木：装车时指定的“承重面”本身的额定最大承重。 */
  markCap?: number
  /** 硬质积木：与指定承重面相对的另一侧面的承重上限（翻面后可能由它受载）。 */
  reverseCap?: number
  /** 软包：最大承重固定，与朝向/受载面无关。 */
  softCap?: number
  /** 一句话说明，供报告与界面展示。 */
  spec: string
}

/** 一个两层货架位（本实例只有一个 Rack，含上下两个层位）。 */
export interface Rack {
  id: string
  name: string
}

/** 某一初装方案中，一个包的摆放：所在货架、层位，以及装车时指定的原始承重面朝向。 */
export interface Placement {
  rackId: string
  layer: Layer
  /** 装车时指定：该包的额定承重面指向车架的哪个方向（原始承重面，回看可查）。 */
  markDir: FaceDir
}

export interface Scheme {
  id: string
  name: string
  tagline: string
  /** parcelId -> 摆放方式（两种初装方案的全部差异都在这里）。 */
  placements: Record<string, Placement>
}

export type StepKind = 'move' | 'seam'

export interface RouteStep {
  kind: StepKind
  label: string
  /** 跨接缝的步骤会令整车朝向翻转一次。 */
  seam?: boolean
}

export interface Mailbox {
  id: string
  name: string
  /** 邮筒当前要求的朝向（到站卸包必须与之相同）。 */
  facing: Facing
}

export interface Route {
  id: string
  name: string
  /** 核对用短路线：只含一次翻面，且翻面之前不超重。 */
  short?: boolean
  mailbox: Mailbox
  steps: RouteStep[]
}

export interface Scenario {
  title: string
  unit: string
  parcels: Parcel[]
  racks: Rack[]
  schemes: Scheme[]
  routes: Route[]
}

export type FaceUsed = 'marked' | 'reverse' | 'soft-fixed'

/** 单个货架在某一帧的承重核算。 */
export interface LoadCheck {
  rackId: string
  /** 当前处于重力受载侧（“底位”）的包。 */
  baseId: string
  baseLayer: Layer
  /** 压在底位包上的另一个包。 */
  mateId: string
  mateLayer: Layer
  /** 底位包实际承受的载荷 = 上方包重量。 */
  load: number
  /** 当前实际受载面沿车架的方向（等于该帧 flip）。 */
  faceDir: FaceDir
  /** 实际受载的是哪种面。 */
  faceUsed: FaceUsed
  /** 该受载面在当前朝向下的承重上限。 */
  cap: number
  /** load > cap 即压坏（等于上限不算超重）。 */
  overload: boolean
  /** 该包在此前帧已经压坏。 */
  alreadyBroken: boolean
  /** 给人看的核算式。 */
  formula: string
}

export interface CrushEvent {
  seq: number
  /** 发生在第几步之后（0 = 装车初态检查）。 */
  stepIndex: number
  stepLabel: string
  flip: Facing
  parcelId: string
  rackId: string
  load: number
  cap: number
  faceUsed: FaceUsed
  formula: string
}

export interface Frame {
  /** 0 = 装车后初检；其后与 route.steps 一一对应。 */
  index: number
  stepIndex: number | null
  label: string
  flip: Facing
  /** 当前世界朝上、可开始卸包的“露出层”（车架层位）。 */
  exposedLayer: Layer
  checks: LoadCheck[]
  newCrushes: CrushEvent[]
}

export type UnloadState = 'delivered' | 'crushed' | 'orientation-blocked'

export interface UnloadEntry {
  order: number
  parcelId: string
  layer: Layer
  exposed: boolean
  state: UnloadState
  reason: string
}

export interface SimResult {
  scheme: Scheme
  route: Route
  frames: Frame[]
  crushes: CrushEvent[]
  firstCrushedId: string | null
  finalFlip: Facing
  orientationOk: boolean
  unload: UnloadEntry[]
  deliveredIds: string[]
  crushedIds: string[]
  deliveredCount: number
  total: number
}
