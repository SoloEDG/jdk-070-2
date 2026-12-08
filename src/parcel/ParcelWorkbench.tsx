import { useEffect, useMemo, useState } from 'react'
import { SCENARIO, faceDirLabel, facingLabel } from './scenario'
import { pickScheme, simulate } from './engine'
import type { Frame, SimResult } from './types'
import './parcel.css'

type SchemeId = 'JIA' | 'YI'
type RouteId = 'SHORT' | 'MAIN'

const schemeName = (id: SchemeId) => SCENARIO.schemes.find((s) => s.id === id)!.name
const routeName = (id: RouteId) => SCENARIO.routes.find((r) => r.id === id)!.name

function ParcelCard({ parcelId, schemeId, broken }: { parcelId: string; schemeId: SchemeId; broken: boolean }) {
  const p = SCENARIO.parcels.find((x) => x.id === parcelId)!
  const pl = pickScheme(SCENARIO, schemeId).placements[parcelId]
  const capText =
    p.kind === 'soft' ? `软包 · 固定承重上限 ${p.softCap}` : `重量 ${p.weight} · 承重面 ${p.markCap} / 反面 ${p.reverseCap}`
  return (
    <div className={`parcelCard${broken ? ' broken' : ''}`} style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}cc)` }}>
      <div className="parcelSwatch" style={{ background: p.color, border: '1px solid #18243d33' }}>{p.id}</div>
      <div className="parcelMeta">
        <b>{p.name} <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>{p.kind === 'soft' ? 'SOFT' : 'BLOCK'}</span></b>
        <small>{capText}；重 {p.weight}</small>
      </div>
      <div className="faceArrow" title={`装车时指定的原始承重面朝向：${faceDirLabel(pl.markDir)}`}>
        <span className="ar">{pl.markDir === 1 ? '▲' : '▼'}</span>
        原始承重面
      </div>
      {broken && <span className="crushStamp">已压坏</span>}
    </div>
  )
}

function RackView({ result, frame }: { result: SimResult; frame: Frame }) {
  const schemeId = result.scheme.id as SchemeId
  const baseLayer = frame.checks[0]?.baseLayer
  const layerInfo: { layer: 0 | 1; title: string }[] = [
    { layer: 1, title: '车架上层（layer 1）' },
    { layer: 0, title: '车架下层（layer 0）' },
  ]
  const pidAt = (layer: 0 | 1) =>
    Object.entries(result.scheme.placements).find(([, pl]) => pl.layer === layer)?.[0]
  return (
    <div className="rack">
      {layerInfo.map(({ layer, title }) => {
        const pid = pidAt(layer)
        const isExposed = frame.exposedLayer === layer
        const isBase = baseLayer === layer
        const over = frame.checks.find((c) => c.baseLayer === layer && c.overload && !c.alreadyBroken)
        return (
          <div
            key={layer}
            className={`layer${isExposed ? ' exposed' : ''}${isBase ? ' base' : ''}`}
            data-over={over ? 'true' : undefined}
          >
            <span className="layerTag">
              {title}
              {isExposed ? ' · 当前露出层（到站先卸）' : ''}
              {isBase ? ` · 当前重力受载底位（${frame.flip === 1 ? '朝 -y 压向本层' : '朝 +y 压向本层'}）` : ''}
            </span>
            {pid && <ParcelCard parcelId={pid} schemeId={schemeId} broken={result.crushedIds.includes(pid)} />}
          </div>
        )
      })}
      <p className="rackNote">
        整车朝向：<b>{facingLabel(frame.flip)}</b>。跨接缝只翻转整车与车架，包的身份和层位沿车架不动；
        翻转后受载底位与实际受载面方向按新一侧重算。绿框＝当前可卸的露出层，红框＝当前承压底位。
      </p>
    </div>
  )
}

function FrameInspector({ result, frame, fi, last, setFi }: {
  result: SimResult; frame: Frame; fi: number; last: number; setFi: (n: number) => void
}) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    if (fi >= last) { setPlaying(false); return }
    const t = window.setTimeout(() => setFi(fi + 1), 460)
    return () => window.clearTimeout(t)
  }, [playing, fi, last, setFi])
  const seamFrames = result.frames.filter(
    (f) => f.stepIndex !== null && result.route.steps[(f.stepIndex as number) - 1]?.seam,
  )
  return (
    <section className="panel">
      <h2>逐帧核算 <span className={`badge${frame.flip === -1 ? ' flipNeg' : ''}`}>{facingLabel(frame.flip)}</span></h2>
      <div className="frameBar">
        <button onClick={() => { setPlaying(false); setFi(0) }} disabled={fi === 0}>⏮ 初态</button>
        <button onClick={() => { setPlaying(false); setFi(Math.max(0, fi - 1)) }} disabled={fi === 0}>◀ 上一步</button>
        <button onClick={() => { if (fi >= last) setFi(0); setPlaying(true) }}>{playing ? '播放中…' : '▶ 播放'}</button>
        <button onClick={() => { setPlaying(false); setFi(Math.min(last, fi + 1)) }} disabled={fi >= last}>下一步 ▶</button>
        <button onClick={() => { setPlaying(false); setFi(last) }} disabled={fi >= last}>末帧 ⏭</button>
        <span className="stepLabel">{frame.index} / {last} · {frame.label}</span>
      </div>
      <label className="timeline"><span>步序</span>
        <input aria-label="帧步序" type="range" min={0} max={last} value={fi}
          onChange={(e) => { setPlaying(false); setFi(+e.target.value) }} />
      </label>

      {result.firstCrushedId && fi >= result.crushes[0].stepIndex && (
        <div className="crushBanner">
          首次压坏：<b>{result.firstCrushedId} {SCENARIO.parcels.find((p) => p.id === result.firstCrushedId)?.name}</b>
          ，发生在第 {result.crushes[0].stepIndex} 步（{result.crushes[0].stepLabel}）：
          载荷 {result.crushes[0].load} ＞ 受载面上限 {result.crushes[0].cap}。
        </div>
      )}
      {!result.firstCrushedId && (
        <div className="safeBanner">本方案在该路线全部帧均无超重，没有包被压坏。</div>
      )}

      {frame.checks.map((c) => (
        <div key={c.rackId} className={`checkRow${c.overload ? ' over' : ''}`}>
          <div>{c.formula}</div>
          <div className="nums">
            <span className={`chip ${c.overload ? 'bad' : 'ok'}`}>载荷 {c.load}</span>
            <span className={`chip ${c.faceUsed === 'reverse' ? 'warn' : 'ok'}`}>
              受载面：{c.faceUsed === 'soft-fixed' ? '软包固定面' : c.faceUsed === 'marked' ? '原始承重面' : '非承重反面'}
            </span>
            <span className="chip">上限 {c.cap}</span>
            <span className={`chip ${c.overload ? 'bad' : 'ok'}`}>{c.overload ? (c.alreadyBroken ? '仍超重（已压坏）' : '超重 → 压坏') : '未超重'}</span>
          </div>
        </div>
      ))}

      <h2 style={{ marginTop: 18 }}>接缝回看（点击跳到翻面帧）</h2>
      <div className="seamBtns">
        {seamFrames.length === 0 && <span className="muted" style={{ fontSize: 12 }}>本路线没有接缝。</span>}
        {seamFrames.map((f: Frame) => (
          <button key={f.index} aria-pressed={f.index === fi} onClick={() => { setPlaying(false); setFi(f.index) }}>
            第 {f.stepIndex} 步 · {f.label.replace(/ · .*$/, '')} → {f.flip === 1 ? '出发朝向' : '翻面朝向'}
          </button>
        ))}
      </div>
    </section>
  )
}

function ReviewTable({ result }: { result: SimResult }) {
  const frame = result.frames[result.frames.length - 1]
  return (
    <section className="panel">
      <h2>回看 · 装车时各包的原始承重面</h2>
      <table className="reviewTable">
        <thead><tr><th>包</th><th>重量 / 承重参数</th><th>装车层位</th><th>原始承重面朝向（装车指定）</th><th>终帧受载核对</th></tr></thead>
        <tbody>
          {SCENARIO.parcels.map((p) => {
            const pl = result.scheme.placements[p.id]
            const check = frame.checks.find((c) => c.baseId === p.id)
            const isBase = !!check
            const match = check ? pl.markDir === check.faceDir : null
            return (
              <tr key={p.id}>
                <td><b style={{ color: p.color === '#ffe395' ? '#18243d' : p.color }}>{p.id}</b> {p.name}<br /><span className="muted" style={{ fontSize: 11 }}>{p.kind === 'soft' ? '软包' : '硬质积木'}</span></td>
                <td style={{ fontSize: 12 }}>重 {p.weight}<br />{p.kind === 'soft' ? `固定上限 ${p.softCap}` : `额定面 ${p.markCap} / 反面 ${p.reverseCap}`}</td>
                <td>{pl.layer === 0 ? '车架下层' : '车架上层'}</td>
                <td><span className="chip warn">{pl.markDir === 1 ? '▲ 朝车架上层(+1)' : '▼ 朝车架下层(-1)'}</span></td>
                <td style={{ fontSize: 12 }}>
                  {isBase ? (
                    match ? <span className="deliverOk">终帧由原始承重面受载 ✓</span>
                      : <span className="deliverBad">终帧由反面受载 ✗（方向 {check!.faceDir === 1 ? '+1' : '-1'}）</span>
                  ) : <span className="muted">终帧为上方载荷包，不直接承压</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="rackNote">
        原始承重面是<b>装货时指定并随车架固定</b>的属性，不因途中翻面而改写；翻面改变的是“哪一面当前在受载”。
        甲案中 B 的原始面始终朝车架上层，第一次翻面后 B 成为底位、实际受载方向为 -1，于是反面（上限 4）承受 C 的重量 5。
      </p>
    </section>
  )
}

function UnloadPanel({ result }: { result: SimResult }) {
  return (
    <section className="panel">
      <h2>到站卸包序列 <span className="badge">{result.orientationOk ? '邮筒朝向匹配' : '朝向不匹配'}</span></h2>
      <dl className="kv">
        <dt>终点邮筒朝向</dt><dd>{result.route.mailbox.facing === 1 ? '+1 出发朝向' : '-1 翻面朝向'}</dd>
        <dt>到站当前朝向</dt><dd>{result.finalFlip === 1 ? '+1 出发朝向' : '-1 翻面朝向'}（{result.route.name}）</dd>
        <dt>规则</dt><dd>从当前露出层开始，并用当前邮筒朝向；压坏包不计交付</dd>
      </dl>
      <ul className="unloadList" style={{ marginTop: 10 }}>
        {result.unload.map((u) => (
          <li key={u.parcelId} className={u.state === 'crushed' ? 'crushed' : u.state === 'orientation-blocked' ? 'blocked' : ''}>
            <span className="ord">{u.order}</span>
            <span>
              <b>{u.parcelId} {SCENARIO.parcels.find((p) => p.id === u.parcelId)?.name}</b>
              {' '}<span className="muted">（{u.layer === 1 ? '车架上层' : '车架下层'}{u.exposed ? ' · 当前露出层' : ''}）</span><br />
              {u.reason}
            </span>
          </li>
        ))}
      </ul>
      <p style={{ marginTop: 10, fontSize: 13 }}>
        交付 <b className="deliverOk">{result.deliveredCount} / {result.total}</b>：
        <span className="deliverOk">{result.deliveredIds.join('、') || '无'}</span>
        {result.crushedIds.length > 0 && <>；压坏不计：<span className="deliverBad">{result.crushedIds.join('、')}</span></>}
      </p>
    </section>
  )
}

export function ParcelWorkbench() {
  const [schemeId, setSchemeId] = useState<SchemeId>('JIA')
  const [routeId, setRouteId] = useState<RouteId>('MAIN')
  const [frameSeed, setFrameSeed] = useState(1e9)

  const results = useMemo(() => {
    const map: Record<string, SimResult> = {}
    for (const s of SCENARIO.schemes) for (const r of SCENARIO.routes) {
      map[`${s.id}:${r.id}`] = simulate(SCENARIO, s, r)
    }
    return map
  }, [])

  const result = results[`${schemeId}:${routeId}`]
  const last = result.frames.length - 1
  const fi = Math.min(frameSeed, last)
  const frame = result.frames[fi]
  const setFi = (n: number) => setFrameSeed(n)

  const selectCombo = (s: SchemeId, r: RouteId, frameAt?: number) => {
    setSchemeId(s); setRouteId(r)
    setFrameSeed(frameAt ?? 1e9)
  }

  const jiaShort = results['JIA:SHORT']
  const jiaMain = results['JIA:MAIN']
  const yiMain = results['YI:MAIN']
  const seamFrameIndex = jiaShort.frames.find((f) => f.stepIndex === 2)?.index ?? 2

  return (
    <main className="lab">
      <header className="labMast">
        <div>
          <div className="sub">环带邮政 / PARCEL LOADING LAB · jdk-070</div>
          <h1>两层积木邮包 · 翻面试装比较</h1>
        </div>
        <a href="./index.html">← 返回折返邮路（环带行走版）</a>
      </header>

      <div className="ctrlBar">
        <div className="ctrlGroup">
          <b>两种初装方案（点击切换）</b>
          <div className="seg">
            {SCENARIO.schemes.map((s) => (
              <button key={s.id} aria-pressed={schemeId === s.id} onClick={() => selectCombo(s.id as SchemeId, routeId)}>
                {s.name}<small>{s.tagline}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="ctrlGroup">
          <b>邮路（点击切换）</b>
          <div className="seg">
            {SCENARIO.routes.map((r) => (
              <button key={r.id} aria-pressed={routeId === r.id} onClick={() => selectCombo(schemeId, r.id as RouteId)}>
                {r.name}<small>{r.short ? '3 步 · 仅 1 次接缝，用于核对首次压坏' : '7 步 · 3 次接缝，终点邮筒要求翻面朝向 -1'}</small>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="board">
        <RackView result={result} frame={frame} />
        <FrameInspector result={result} frame={frame} fi={fi} last={last} setFi={setFi} />
      </div>

      <div className="grid2">
        <UnloadPanel result={result} />
        <ReviewTable result={result} />
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>四组合总览（方案 × 路线）</h2>
        <table className="matrix">
          <thead><tr><th>组合</th><th>首次压坏</th><th>到站朝向 / 邮筒</th><th>卸包顺序</th><th>交付</th><th></th></tr></thead>
          <tbody>
            {SCENARIO.routes.map((r) => SCENARIO.schemes.map((s) => {
              const rr = results[`${s.id}:${r.id}`]
              const sel = s.id === schemeId && r.id === routeId
              return (
                <tr key={`${s.id}-${r.id}`} className={sel ? 'sel' : ''}>
                  <td><b>{s.name}</b><br /><span className="muted" style={{ fontSize: 11 }}>{r.name}</span></td>
                  <td>{rr.firstCrushedId
                    ? <span className="deliverBad">{rr.firstCrushedId} {SCENARIO.parcels.find((p) => p.id === rr.firstCrushedId)?.name}（第 {rr.crushes[0].stepIndex} 步）</span>
                    : <span className="deliverOk">无</span>}</td>
                  <td style={{ fontSize: 12 }}>{rr.finalFlip === 1 ? '+1' : '-1'} / {r.mailbox.facing === 1 ? '+1' : '-1'} {rr.orientationOk ? '✓' : '✗'}</td>
                  <td style={{ fontSize: 12 }}>{rr.unload.map((u) => u.parcelId + (u.state === 'crushed' ? '✗' : '✓')).join(' → ')}</td>
                  <td className={rr.deliveredCount === rr.total ? 'deliverOk' : 'deliverBad'}>{rr.deliveredCount}/{rr.total}</td>
                  <td><button onClick={() => selectCombo(s.id as SchemeId, r.id as RouteId)}>{sel ? '当前查看' : '查看'}</button></td>
                </tr>
              )
            }))}
          </tbody>
        </table>
      </section>

      <section className="verdict">
        <h2>核对结论</h2>
        <p className="big">
          短路线 S（只在第一次翻面后超重）在<b>方案甲</b>下：翻面前 C 软包以固定上限 9 承 B 的重量 4，全部安全；
          第 2 步第一次翻面后受力角色互换，<b className="deliverBad">B 蓝梁块成为底位</b>，由其非承重反面（上限 4）承受 C 的重量 5，
          <b className="deliverBad"> 5 ＞ 4，B 即首次压坏的包</b>。回看装车原始承重面：B 指定的承重面始终朝车架上层(+1)，
          而翻面后实际受载方向为 -1，根因闭环。
          <button style={{ marginLeft: 10, fontSize: 12 }} onClick={() => selectCombo('JIA', 'SHORT', seamFrameIndex)}>
            跳到短路线首次翻面帧核对
          </button>
        </p>
        <p>
          主邮路 M 上比较两案：<b>方案甲</b>首次翻面即压坏 B，到站从露出层先卸 C，B 不计交付 →
          <span className="deliverBad"> 交付 1/2（仅 C）</span>；
          <b>方案乙</b>把 B 放在下层、使其原始承重面在正置时正对 C 的载荷方向（9 ≥ 5），翻面后则由固定上限 9 的软包 C 承 B 的重量 4，
          三个翻面帧全程不超重 → <span className="deliverOk">交付 2/2（先卸 B、再卸 C）</span>。
          <b>推荐初装方案：{schemeName('YI')}。</b>
          <button style={{ marginLeft: 10, fontSize: 12 }} onClick={() => selectCombo('YI', 'MAIN')}>查看方案乙主路</button>
        </p>
      </section>

      <footer>
        核算口径：载荷＝同层位另一包重量；仅当 载荷 ＞ 受载面上限 判压坏（等于上限不压坏）；软包上限固定；
        每跨一次接缝 flip 取反，包身份与层位沿车架不变；到站须朝向匹配邮筒，并自当前露出层起卸；压坏包不计交付。
        本页数据为满足题面全部线索的最小完备实例，引擎（src/parcel/engine.ts）数据驱动，替换 src/parcel/scenario.ts 即可重算真实清单；
        命令行核对与断言见 /workspace/parcel-lab/check.ts（全部通过）。
      </footer>
    </main>
  )
}
