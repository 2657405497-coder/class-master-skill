const current = new URL(location.href)
const remote = !['localhost','127.0.0.1','[::1]'].includes(current.hostname)
const token = current.searchParams.get('token')
const cadre = remote || current.searchParams.get('mode') === 'cadre'
let auth = token || ''
if (cadre) {
  try {
    if(token) sessionStorage.setItem('class-access',token)
    else auth = sessionStorage.getItem('class-access') || ''
  } catch { /* on private browsers the token stays in memory */ }
  if(token) {
    current.searchParams.delete('token')
    history.replaceState(null,'',current.href)
  }
}
export function isCadreMode(){ return cadre }
export function accessHeaders():Record<string,string>{
  return cadre ? {Authorization:'Bearer '+(auth || 'missing')} : {}
}
