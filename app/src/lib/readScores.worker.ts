import { parseScores } from './readScores'

self.onmessage=(event:MessageEvent<ArrayBuffer>)=>{
  try{self.postMessage({sheets:parseScores(event.data)})}
  catch(e){self.postMessage({error:e instanceof Error?e.message:'无法读取表格，请检查文件格式。'})}
}
