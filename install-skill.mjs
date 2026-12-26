import { existsSync, cpSync, mkdirSync, mkdtempSync, renameSync, rmSync, readFileSync, lstatSync, readdirSync } from 'node:fs'
import { join, resolve, dirname, basename } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const source=fileURLToPath(new URL('./skills/class-master/',import.meta.url))
const home=process.env.CODEX_HOME || join(homedir(),'.codex')
const dest=resolve(home,'skills','class-master')
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
let staging
try{
  const files=readdirSync(source,{recursive:true})
  for (const f of files) {
    if (lstatSync(join(source,f)).isSymbolicLink())throw Error('技能包含外部链接。')
  }
  for(const f of ['SKILL.md','agents/openai.yaml','scripts/workbench.mjs','scripts/server.mjs','scripts/leave-service.mjs','scripts/workspaces.mjs','assets/web/leave-slip.html','scripts/scores.cjs','assets/web/index.html']){
    if(!lstatSync(join(source,f)).isFile())throw Error('请先完整解压下载包。')
  }
  if(existsSync(dest))throw Error('已存在 '+dest+'。为避免覆盖本地修改，请先将原技能移到 skills 文件夹外备份。')
  mkdirSync(dirname(dest),{recursive:true,mode:0o700})
  staging=mkdtempSync(join(dirname(dest),'.install-class-master-'))
  const next=join(staging,'class-master')
  cpSync(source,next,{recursive:true,force:false,errorOnExist:true})
  for(const f of files) {
    if(lstatSync(join(source,f)).isFile()&&hash(join(source,f))!==hash(join(next,f)))throw Error('校验未通过，请检查解压文件。')
  }
  if(existsSync(dest))throw Error('已存在同名技能，本次未覆盖。')
  renameSync(next,dest)
  console.log('已安装并校验班主任工作台 Skill。\n'+dest+'\n请重启 Codex，在新会话中输入 $class-master 打开演示班。')
}catch(e){ console.error('未完成安装。'+e.message);process.exitCode=1 }

finally{
  if(staging&&dirname(staging)===dirname(dest)&&basename(staging).startsWith('.install-class-master-')){
    rmSync(staging,{recursive:true,force:true,maxRetries:3})
  }
}
