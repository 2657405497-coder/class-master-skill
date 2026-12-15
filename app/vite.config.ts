import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
export default defineConfig({
  plugins:[react()],
  resolve:{ alias:{'@':path.resolve(__dirname,'src')} },
  server:{host:'127.0.0.1',proxy:{'/api':'http://127.0.0.1:4526'}},
  build:{license:{fileName:'THIRD-PARTY.txt'},target:'es2022',sourcemap:false}
})
