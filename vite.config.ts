import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

export default defineConfig({
  base: './',
  build: { target: 'safari16', rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
  plugins: [
    {
      name: 'playday-offline',
      writeBundle({ dir }) {
        const root = resolve(dir || 'dist')
        const paths = readdirSync(root, { recursive: true, withFileTypes: true })
          .filter((f) => f.isFile() && f.name !== 'sw.js')
          .map((f) => resolve(f.parentPath, f.name).slice(root.length + 1))
          .sort()
        const hash = createHash('sha256')
        for (const p of paths) hash.update(p).update(readFileSync(resolve(root, p)))
        const worker = readFileSync('offline.js', 'utf8')
        writeFileSync(
          resolve(root, 'sw.js'),
          'const revision="' +
            hash.update(worker).digest('hex').slice(0, 16) +
            '", files=' +
            JSON.stringify(paths) +
            ';\n' +
            worker,
        )
      },
    },
  ],
})
