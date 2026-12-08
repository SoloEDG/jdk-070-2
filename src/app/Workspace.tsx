import {BandMap,boxes,budget,gates} from '../features/band'
import {GateList} from '../features/gates'
import {Manifest,routeStatus} from '../features/mail'
import {faceName,RouteReview} from '../features/review'
import {WalkControls} from '../features/walk'
import {useRoute} from './useRoute'
export function Workspace() {
  const session=useRoute()
  const {route,view,index,spend}=session
  const status=routeStatus(view.delivered.length,boxes.length,view.spent,budget)
  const disabled=index!==null||status!=='配送中'
  return <main className="workspace">
    <header className="mast"><div><span className="subtitle">环带邮政 / POSTAL ROUTE</span><h1>折返邮路</h1></div><div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}><a href="./parcel.html" style={{border:'1px solid var(--line)',background:'#243353',color:'var(--mint)',borderRadius:6,padding:'9px 13px',textDecoration:'none',fontSize:14}}>积木邮包试装比较 →</a><button onClick={session.reset}>重开邮路</button></div></header>
    <div className="board">
      <div className="mapColumn"><BandMap pose={view.pose} route={view.history} delivered={view.delivered}/>
        <div className="walkBar"><div><b>{String(view.pose.column+1).padStart(2,'0')} 区 · {['外侧','中央','内侧'][view.pose.lane+1]}</b><small data-facing={view.pose.facing}>{faceName(view.pose.facing)}</small></div>
          <p aria-live="polite">{view.history.at(-1)?.message || (view.history.at(-1)?.seam?'通过扭转接缝，朝向和车道已翻转':'用方向键行走，空格投信')}</p>
          <WalkControls spend={spend} disabled={disabled}/>
        </div>
      </div>
      <aside><div className="budget"><div><small>剩余步数</small><strong data-testid="remaining">{budget-view.spent}</strong></div><span className="badge" role="status">{status}</span></div>
        <Manifest boxes={boxes} delivered={view.delivered} post={()=>spend('mail')} disabled={disabled}/>
        <GateList gates={gates} delivered={view.delivered}/>
      </aside>
    </div>
    <RouteReview history={route.history} index={index} setIndex={session.setIndex} playing={session.playing} play={session.play}/>
  </main>
}
