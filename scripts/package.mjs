import * as asar from '@electron/asar'
import { createReadStream, createWriteStream } from 'node:fs'
import { access, cp, mkdir, mkdtemp, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { constants, createBrotliCompress } from 'node:zlib'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'src-ztools')
const output = path.join(root, 'dist')
const manifest = JSON.parse(await readFile(path.join(source, 'plugin.json'), 'utf8'))
const destination = path.join(output, `csv2json-${manifest.version}.zpx`)

await access(path.join(source, 'preload/node_modules/csv-parse/dist/cjs/index.cjs'))
await mkdir(output, { recursive: true })
const work = await mkdtemp(path.join(output, '.package-'))
try {
  const plugin = path.join(work, 'plugin')
  await mkdir(plugin)
  for (const item of ['plugin.json', 'logo.png', 'preload', 'dist']) {
    await cp(path.join(source, item), path.join(plugin, item), {
      recursive: true,
      filter: entry => path.basename(entry) !== '.DS_Store',
    })
  }
  const archive = path.join(work, 'plugin.asar')
  const compressed = path.join(work, 'plugin.zpx')
  await asar.createPackage(plugin, archive)
  // ZTools 的 ZPX 格式是经过 Brotli 压缩的 ASAR。
  await pipeline(createReadStream(archive), createBrotliCompress({
    params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
  }), createWriteStream(compressed))
  await rename(compressed, destination)
  console.log(`安装包已生成：${destination}`)
} finally {
  await rm(work, { recursive: true, force: true })
}
