import {useState,useEffect} from 'react'
import {WifiOff,Copy,ShieldCheck,QrCode,Smartphone,RefreshCw} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {toast} from 'sonner'
import {useStore} from '@/lib/store'
import QRCode from '@/lib/qr'
type Scope='leave'|'duty'
type State={scope?:Scope;enabled:boolean;urls:string[];expiresAt?:string;paired?:boolean;pin?:string;locked?:boolean}
async function request(path:string,init?:RequestInit){
  const response=await fetch('/api/'+path,init)
  const result=await response.json()
  if(!response.ok)throw Error(result.error||'暂时无法连接')
  return result
}
function qr(text:string){
  const q=new QRCode(0,0);q.addData(text);q.make()
  const n=q.getModuleCount()
  let path=''
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))path+='M'+x+' '+y+'h1v1h-1z'
  return <svg viewBox={'-4 -4 '+(n+8)+' '+(n+8)} width="208" role="img" aria-label="班干部临时登录二维码"><path d={path}/></svg>
}
export default function PhoneShare(){
  const {period,state,data}=useStore()
  const [networks,setNetworks]=useState<{address:string;vpn:boolean}[]>([])
  const [share,update]=useState<State>({enabled:false,urls:[]}),[selected,select]=useState(''),[busy,wait]=useState(false)
  const [choice,choose]=useState<Scope>('leave')
  const scope=share.enabled?share.scope||'leave':choice
  const [reveal,show]=useState(false)
  const addr=selected||networks[0]?.address
  useEffect(()=>{
    let mounted=true
    const refresh=()=>request('share').then(s=>{if(mounted)update(s)}).catch(()=>{if(mounted)update({enabled:false,urls:[]})})
    void refresh()
    request('networks').then(n=>{if(mounted)setNetworks(n)}).catch(()=>toast.error('未能检查本机网络。'))
    const t=setInterval(refresh,5000)
    return ()=>{mounted=false;clearInterval(t)}
  },[])
  async function change(enabled:boolean){
    wait(true)
    try{
      const s=await request('share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled,address:addr,workspace:period.id,scope})})
      update(s);show(false)
      toast.success(enabled?'已生成专属邀请，请另行告知配对码':'已断开，原链接与配对码失效')
    }catch(e){toast.error(e instanceof Error?e.message:'请检查网络')}
    finally{wait(false)}
  }
  const link=share.urls[0]
  return <section className="cm-pane" id="sharing">
   <div className="cm-head"><h2><Smartphone size={20}/>班干部手机端</h2><span className={'cm-status '+(share.enabled?'ok':'')}>{!share.enabled?'已关闭':share.locked?'已锁定':share.paired?'已配对':'等待配对'}</span></div>
   <p><b>{data.classInfo.className}</b> · {scope==='leave'?'仅请假 · 可见在读姓名、请假时段与进度。':'综合值勤 · 另可查看座位，登记当天点名和未结作业收交。'}可代录请假，不能审批、销假或查看事由、成绩和家校记录。</p>
   <div className="cm-soft"><strong>选用学校允许的网络</strong>
     <p>同一可信内网能互访即可。手机使用流量时，两端需已接入学校批准的加密专网或 VPN，并选择对应地址。仅开流量无法连接老师电脑。</p>
     <p>链接使用 HTTP，配对码不提供传输加密。请勿在公共 Wi-Fi 上使用，不要做公网端口映射。老师电脑须保持开机。</p>
   </div>
   {!share.enabled?<><label>本次授权范围<select aria-label="本次授权范围" value={choice} onChange={e=>choose(e.target.value as Scope)}>
    <option value="leave">仅请假 · 查看进度与代录</option>
    <option value="duty">综合值勤 · 另含点名和作业</option>
    </select></label><label>仅监听此地址<select disabled={!networks.length} value={addr||''} onChange={e=>select(e.target.value)}>
    {!networks.length&&<option>没有可用的内网地址</option>}
    {networks.map(n=><option key={n.address} value={n.address}>{n.address} · {n.vpn?'受管专网地址，须核实':'内网地址'}</option>)}</select></label>
    <Button disabled={busy||state!=='ready'||period.archived||!addr||!data.students.length} onClick={()=>change(true)}><QrCode/>开启临时分享</Button>
    {period.archived&&<p>只读学期不允许分享。</p>}{!data.students.length&&<p>先导入名册再开启手机协作。</p>}
    {!addr&&<p>请连接校园内网后刷新。没有可用网络时，去「请假与销假」使用离线交接。</p>}
    </>:<>
    {share.locked?<p role="alert">配对失败次数过多，请重新生成邀请。</p>:share.paired?<div className="cm-soft"><ShieldCheck size={20}/><b>已连接一台手机</b><p>请只让经过授权的班干部操作。更换设备请重新生成邀请。</p></div>:
    <div className="cm-share">
      {link&&qr(link)}
      <div><b>扫码，或私发临时链接</b>
      <p>每次邀请限一台设备。配对码请单独当面告知，不要与链接一起发到群里。</p>
      <input aria-label="临时链接" readOnly value={link||''} onFocus={e=>e.target.select()}/>
      <div className="cm-row"><Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(link);toast.success('已复制邀请，不含配对码')}catch{toast('请点选上方链接手动复制')}}}><Copy/>复制链接</Button>
        <Button variant="outline" onClick={()=>show(v=>!v)}>{reveal?'隐藏配对码':'查看配对码'}</Button></div>
      {reveal&&<strong className="cm-pin">{share.pin}</strong>}</div>
    </div>}
    <p>本次分享于 {new Date(share.expiresAt!).toLocaleString('zh-CN',{hour12:false})} 到期。切换班级或学期会断开。</p>
    <div className="cm-row"><Button variant="outline" disabled={busy} onClick={()=>change(true)}><RefreshCw/>换一部手机</Button>
    <Button disabled={busy} onClick={()=>change(false)}><WifiOff/>关闭分享</Button></div>
   </>}
  </section>
}
