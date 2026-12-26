const current=new URL(location.href)
const cadre=!['localhost','127.0.0.1','[::1]'].includes(current.hostname)||current.searchParams.get('mode')==='cadre'
const invitation=new URLSearchParams(current.hash.slice(1)).get('invite')
let auth='',invite=''
if(cadre){
  try{
    if(invitation){
      sessionStorage.removeItem('class-access')
      sessionStorage.setItem('class-invite',invitation)
    }
    auth=sessionStorage.getItem('class-access')||''
    invite=sessionStorage.getItem('class-invite')||''
  }catch{invite=invitation||''}
  if(invitation||current.searchParams.has('token')){
    current.hash=''
    current.searchParams.delete('token')
    history.replaceState(null,'',current.href)
  }
}
export function isCadreMode(){return cadre}
export function needsPair(){return cadre&&!auth}
export function hasInvitation(){return Boolean(invite)}
export function forgetPhone(){
  auth=''
  try{sessionStorage.removeItem('class-access')}catch{ /* no storage */ }
}
export async function pairPhone(pin:string){
  const res=await fetch('/api/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({invite,pin}),signal:AbortSignal.timeout(9000)})
  const result=await res.json()
  if(!res.ok||!result.token)throw Error(result.error||'配对失败，请核对链接。')
  auth=result.token
  invite=''
  try{sessionStorage.setItem('class-access',auth);sessionStorage.removeItem('class-invite')}catch{ /* memory only */ }
}
export function accessHeaders():Record<string,string>{
  return cadre?{Authorization:'Bearer '+(auth||'missing')}:{}
}
