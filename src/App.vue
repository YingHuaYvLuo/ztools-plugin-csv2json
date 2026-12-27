<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

const file = ref('')
const headers = ref<string[]>([])
const preview = ref<string[][]>([])
const selected = ref<number[]>([])
const query = ref('')
const onlySelected = ref(false)
const busy = ref(false)
const dragging = ref(false)
const message = ref('')
const error = ref('')
const filename = computed(() => file.value.split(/[\\/]/).pop() || '')
// 用户可按任意顺序勾选，预览和导出始终沿用 CSV 中的字段顺序。
const selectedInOrder = computed(() => [...selected.value].sort((a, b) => a - b))
const visibleFields = computed(() => {
  const selectedIndices = new Set(selected.value)
  const search = query.value.trim().toLowerCase()
  return headers.value.map((name, index) => ({ name, index })).filter(field =>
    field.name.toLowerCase().includes(search) && (!onlySelected.value || selectedIndices.has(field.index)))
})

async function loadFile(path: string) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    // 新文件解析成功后再替换当前状态，解析失败时保留原有选择。
    const data = await window.services.inspect(path)
    file.value = path
    headers.value = data.headers
    preview.value = data.preview
    selected.value = data.headers.map((_, i) => i)
    query.value = ''
    onlySelected.value = false
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { busy.value = false }
}

function openFile() {
  try {
    const paths = window.ztools.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'CSV 文件', extensions: ['csv'] }] })
    if (paths?.length) void loadFile(paths[0]!)
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
}

function dropFile(event: DragEvent) {
  dragging.value = false
  const files = event.dataTransfer?.files
  if (!files || files.length !== 1) { error.value = '请拖入一个 CSV 文件。'; return }
  try {
    const ztools = window.ztools as typeof window.ztools & { getPathForFile(file: File): string }
    const path = ztools.getPathForFile(files[0]!)
    if (!path) throw new Error('无法获取文件路径，请通过选择文件导入。')
    void loadFile(path)
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
}

function selectVisible(checked: boolean) {
  // 批量操作只影响当前筛选结果，保留被搜索或“只看已选”隐藏的选择。
  const current = new Set(selected.value)
  for (const field of visibleFields.value) checked ? current.add(field.index) : current.delete(field.index)
  selected.value = [...current]
}

async function save() {
  if (!selected.value.length) { error.value = '请至少选择一个字段。'; return }
  try {
    const dest = window.ztools.showSaveDialog({ defaultPath: filename.value.replace(/\.csv$/i, '') + '.json', filters: [{ name: 'JSON 文件', extensions: ['json'] }] })
    if (!dest) return
    busy.value = true
    error.value = ''
    message.value = ''
    const count = await window.services.convert(file.value, dest, headers.value, selectedInOrder.value)
    message.value = `已导出 ${count} 条数据至 ${dest}`
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { busy.value = false }
}

async function openEditor() {
  if (!selected.value.length) return
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const json = await window.services.editorJson(file.value, headers.value, selectedInOrder.value)
    if (!window.ztools.redirect(['json-editor', 'Json'], json)) throw new Error('无法打开 json-editor，请确认插件已安装。')
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { busy.value = false }
}

onMounted(() => {
  // 从 ZTools 搜索框匹配文件进入时，文件路径包含在 payload 数组中。
  window.ztools.onPluginEnter((action) => {
    const payload = action.payload as unknown
    if (action.type === 'files' && Array.isArray(payload) && typeof payload[0]?.path === 'string') void loadFile(payload[0].path)
  })
})
</script>

<template>
  <main class="app" @dragover.prevent="dragging = true" @dragleave.self="dragging = false" @drop.prevent="dropFile">
    <section class="upload" :class="{ dragging, 'upload-compact': file }">
      <div class="upload-icon">↥</div>
      <div class="upload-copy"><h2>{{ filename || '拖入或选择 CSV 文件' }}</h2><p>{{ file ? '已读取首行字段，可在下方选择需要保留的列' : '仅在本机处理 · 支持 UTF-8 编码' }}</p></div>
      <button class="secondary" :disabled="busy" @click="openFile">{{ file ? '更换文件' : '选择文件' }}</button>
    </section>
    <template v-if="file">
      <div class="workspace">
      <section class="panel">
        <div class="section-title"><div><span class="step">01</span><h2>选择字段</h2><span class="muted">已选 {{ selected.length }} / {{ headers.length }}</span></div></div>
        <div class="field-tools"><input v-model="query" class="search" type="search" placeholder="搜索字段名称" aria-label="搜索字段名称"><label class="selected-filter"><input v-model="onlySelected" type="checkbox"> 只看已选</label></div>
        <div class="field-bar"><span>显示 {{ visibleFields.length }} 个字段</span><div class="actions"><button :disabled="busy || !visibleFields.length" @click="selectVisible(true)">全选当前</button><button :disabled="busy || !visibleFields.length" @click="selectVisible(false)">清空当前</button></div></div>
        <div class="fields"><label v-for="field in visibleFields" :key="field.index" class="field" :title="field.name"><input v-model="selected" type="checkbox" :value="field.index" :disabled="busy"><span>{{ field.name }}</span></label><p v-if="!visibleFields.length" class="empty">没有匹配的字段</p></div>
      </section>
      <section class="panel"><div class="section-title"><div><span class="step">02</span><h2>数据预览</h2><span class="muted">按字段查看前 {{ preview.length }} 行</span></div></div><div class="table-wrap"><table><thead><tr><th>字段</th><th v-for="(_, n) in preview" :key="n">第 {{ n + 1 }} 行</th></tr></thead><tbody><tr v-for="i in selectedInOrder" :key="i"><th :title="headers[i]">{{ headers[i] }}</th><td v-for="(row, n) in preview" :key="n" :title="row[i]">{{ row[i] }}</td></tr></tbody></table><p v-if="!preview.length || !selected.length" class="empty">{{ !selected.length ? '选择字段后查看预览' : '文件中没有数据行' }}</p></div></section>
      </div>
      <footer><span>值保留为文本 · 编辑器最多 5 MB，跳转内容可能写入 ZTools 本地日志</span><div class="footer-actions"><button class="secondary" :disabled="busy || !selected.length" @click="openEditor">打开 json-editor</button><button class="primary" :disabled="busy || !selected.length" @click="save">{{ busy ? '处理中…' : '导出 JSON' }} <span>→</span></button></div></footer>
    </template>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p><p v-if="message" class="notice success" role="status">{{ message }}</p>
  </main>
</template>
