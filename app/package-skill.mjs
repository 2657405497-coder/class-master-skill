// Run from app/ after a Vite production build.
import { unlinkSync, existsSync, cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { resolve, join } from 'node:path'

const base = resolve('../skills/class-master')
const web = join(base, 'assets/web')
mkdirSync(web,{recursive:true})
const bundle = await build({
  entryPoints:['scores.ts'],bundle:true,platform:'node',format:'cjs',target:'node22',
  minify:true,metafile:true,outfile: join(base,'scripts/scores.cjs'),
})
const extras = new Set()
for (const file of Object.keys(bundle.metafile.inputs)) {
  const dep = file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]
  if (!dep) continue
  const dir='node_modules/'+dep
  const license=readdirSync(dir).find(v=>/^licen[sc]e(\.txt|\.md)?$/i.test(v))
  if (license) extras.add(dep+'\n'+readFileSync(join(dir,license),'utf8'))
}
// Vite changes the filenames when a chunk changes. Drop only obsolete generated chunks.
const assets=join(web,'assets')
if (existsSync(assets)) {
  for (const file of readdirSync(assets)) {
    if (/^[a-zA-Z0-9_.-]+-[a-zA-Z0-9_-]{8}\.(css|js)$/.test(file) && !existsSync(join('dist/assets',file))) unlinkSync(join(assets,file))
  }
}
cpSync('dist', web, { recursive:true })
writeFileSync(join(base,'assets/CLI-NOTICES.txt'),Array.from(extras).join('\n\n'))
console.log('Built offline runtime and score workbook CLI.')
