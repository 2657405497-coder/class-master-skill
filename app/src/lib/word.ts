import { localDate } from './calendar'

// Minimal uncompressed ZIP for three local OOXML parts. No document text is sent off the device.
function archive(files:Record<string,string>){
  const encoder=new TextEncoder()
  const entries:Uint8Array<ArrayBuffer>[]=[]
  const index:Uint8Array<ArrayBuffer>[]=[]
  let at=0
  for(const [path,xml] of Object.entries(files)){
    const name=encoder.encode(path),data=encoder.encode(xml)
    let crc=-1
    for(const byte of data){
      crc^=byte
      for(let b=0;b<8;b++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    const header=new Uint8Array(30)
    const h=new DataView(header.buffer)
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true)
    h.setUint32(14,~crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true)
    h.setUint16(26,name.length,true)
    const record=new Uint8Array(46),v=new DataView(record.buffer)
    v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);record.set(header.subarray(4),6)
    v.setUint32(42,at,true)
    entries.push(header,name,data); index.push(record,name)
    at+=header.length+name.length+data.length
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer)
  v.setUint32(0,0x06054b50,true);v.setUint16(8,index.length/2,true);v.setUint16(10,index.length/2,true)
  v.setUint32(12,index.reduce((n,b)=>n+b.length,0),true);v.setUint32(16,at,true)
  return new Blob([...entries,...index,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}
function escape(text:string){
  return Array.from(text).filter(c=>c==='\t'||c.charCodeAt(0)>=32).join('').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
}
export function wordFile(text:string){
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const paragraphs=text.trim().split(/\r?\n/).filter(line=>!/^─+$/.test(line)).map((line,i)=>{
    const title=i===0, heading=/^[一二三四五六七八九十]+、/.test(line)&&line.length<=18
    const font=title||heading?'黑体':'宋体'
    const size=title?36:heading?30:26
    const p='<w:pPr>'+(title||heading?'<w:keepNext/>':'')+'<w:spacing w:before="'+(heading?180:0)+'" w:after="'+(title?260:45)+'" w:line="370" w:lineRule="auto"/>'+(title?'<w:jc w:val="center"/>':'')+'</w:pPr>'
    const r='<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="'+font+'"/>'+(title||heading?'<w:b/>':'')+'<w:sz w:val="'+size+'"/></w:rPr>'
    return '<w:p>'+p+'<w:r>'+r+'<w:t xml:space="preserve">'+escape(line)+'</w:t></w:r></w:p>'
  }).join('')
  return archive({
    '[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels':xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml':xml+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+paragraphs+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1450" w:bottom="1440" w:left="1450" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>'
  })
}
export function exportWord(text:string,title:string){
  const link=document.createElement('a')
  link.download=title.replace(/[\\/:*?"<>|]/g,'_')+'_'+localDate()+'.docx'
  link.href=URL.createObjectURL(wordFile(text))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
