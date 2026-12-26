export const draftCode=(id:number)=>'generic-'+id

export function periodDefaults<T extends {year:number;term:string}>(value:T,label:string){
 const year=Number(label.match(/(?:19|20|21)\d{2}/)?.[0])
 const part=label.match(/第?([一二12])学期/)?.[1]
 return {...value,year:year||value.year,term:part?(['一','1'].includes(part)?'一':'二'):value.term}
}
