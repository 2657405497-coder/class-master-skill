export function localDate(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}
export function term(d = new Date()){
  const m=d.getMonth()+1, year=d.getFullYear()-(m<9?1:0)
  return year+'—'+(year+1)+' 学年'+((m>=9||m===1)?'第一学期':'第二学期')
}
