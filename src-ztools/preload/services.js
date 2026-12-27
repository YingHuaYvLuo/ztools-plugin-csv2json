const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const { once } = require('node:events')
const { randomUUID } = require('node:crypto')
const { parse } = require('csv-parse')

function reader(file) {
  if (typeof file !== 'string' || !file || path.extname(file).toLowerCase() !== '.csv') {
    throw new Error('请选择 CSV 文件。')
  }
  const source = fs.createReadStream(file)
  const parser = parse({ bom: true, skip_empty_lines: true })
  // 文件读取失败时将错误传给解析器；提前结束预览时关闭文件流。
  source.on('error', error => parser.destroy(error))
  parser.on('close', () => source.destroy())
  return source.pipe(parser)
}

function validateHeaders(headers) {
  if (!headers || !headers.length || headers.some(h => !h.trim())) {
    throw new Error('首行包含空字段名，请修正 CSV 后重试。')
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error('首行包含重复字段名，请修正 CSV 后重试。')
  }
}

async function inspect(file) {
  const parser = reader(file)
  let headers
  const preview = []
  for await (const row of parser) {
    if (!headers) {
      headers = row
      validateHeaders(headers)
      continue
    }
    preview.push(row)
    if (preview.length === 5) break
  }
  if (!headers) validateHeaders(headers)
  return { headers, preview }
}

async function* selectedRows(file, headers, selected) {
  validateHeaders(headers)
  if (!Array.isArray(selected) || !selected.length || selected.some(i => !Number.isInteger(i) || i < 0 || i >= headers.length)) {
    throw new Error('请选择有效的字段。')
  }
  let first = true
  for await (const row of reader(file)) {
    if (first) {
      first = false
      validateHeaders(row)
      // 导出前重新读取表头，确保字段选择仍对应当前文件。
      if (JSON.stringify(row) !== JSON.stringify(headers)) throw new Error('CSV 表头已变化，请重新选择文件。')
      continue
    }
    // 字段名来自文件，使用无原型对象以原样保留特殊字段名。
    const obj = Object.create(null)
    for (const i of selected) obj[headers[i]] = row[i]
    yield JSON.stringify(obj)
  }
  if (first) throw new Error('CSV 文件为空。')
}

async function convert(file, destination, headers, selected) {
  if (typeof destination !== 'string' || !destination) throw new Error('请选择输出文件。')
  const sourceStat = await fsp.stat(file)
  try {
    const targetStat = await fsp.stat(destination)
    // 比较文件身份而非路径文本，防止通过硬链接或符号链接覆盖源文件。
    if (sourceStat.dev === targetStat.dev && sourceStat.ino === targetStat.ino) throw new Error('输出文件不能与原 CSV 相同。')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  // 先写到同目录临时文件，转换成功后再替换目标，避免失败时留下不完整的 JSON。
  const temporary = path.join(path.dirname(destination), `.csv2json-${randomUUID()}.tmp`)
  const output = fs.createWriteStream(temporary, { flags: 'wx' })
  let streamError
  output.on('error', error => { streamError = error })
  const write = async text => {
    if (streamError) throw streamError
    // 等待写入缓冲区排空，控制大文件转换时的内存占用。
    if (!output.write(text)) await once(output, 'drain')
  }
  let count = 0
  try {
    await write('[\n')
    for await (const row of selectedRows(file, headers, selected)) {
      await write((count ? ',\n' : '') + row)
      count++
    }
    await write('\n]\n')
    output.end()
    await once(output, 'finish')
    await fsp.rename(temporary, destination)
    return count
  } catch (error) {
    output.destroy()
    await new Promise(resolve => output.closed ? resolve() : output.once('close', resolve))
    await fsp.rm(temporary, { force: true })
    throw error
  }
}

async function editorJson(file, headers, selected) {
  const rows = []
  let bytes = 2
  // 插件跳转需要完整文本，限制大小以防大文件占用过多内存。
  for await (const row of selectedRows(file, headers, selected)) {
    bytes += Buffer.byteLength(row) + (rows.length ? 1 : 0)
    if (bytes > 5 * 1024 * 1024) throw new Error('JSON 超过 5 MB，请使用导出文件。')
    rows.push(row)
  }
  return `[${rows.join(',')}]`
}

window.services = { inspect, convert, editorJson }
