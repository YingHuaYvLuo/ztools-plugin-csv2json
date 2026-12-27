# csv2json

一个 ZTools 插件，用于在本地将 CSV 转换为 JSON，并选择需要导出的字段。

## 功能

- 通过文件选择器、插件页面拖放或 ZTools 文件匹配导入 CSV。
- 自动读取首行字段，支持在数据预览中搜索、筛选和勾选字段，也可批量选择。
- 将每行转换为 JSON 对象，导出为数组，默认保存到 CSV 所在目录；字段值保持为字符串。
- 可将结果发送到已安装的 `json-editor` 插件查看。

仅支持 UTF-8 编码的 CSV。空字段名或重复字段名需要先在源文件中修正。导出使用流式读写；打开 `json-editor` 时需要生成完整文本，因此限制结果不超过 5 MB。ZTools 跳转接口可能将 JSON 内容记录到本机日志，处理敏感数据时请优先使用导出文件。

## 本地开发

需要 Node.js、npm 和 ZTools：

```bash
npm install
npm run dev
```

在 ZTools 开发者工具中导入 `src-ztools/plugin.json`，再通过 `csv2json` 指令打开。开发地址默认为 `http://localhost:5173`；若 Vite 使用其他端口，需同步修改 `plugin.json` 的 `development.main`。

```bash
npm run build
```

该命令会构建页面到 `src-ztools/dist/`，并生成可安装的 `dist/csv2json-<版本号>.zpx`。`src-ztools/` 是包含配置、图标、preload 及页面的完整插件目录。项目安装依赖时会同时安装 preload 所需的 CSV 解析依赖。

## 项目结构

- `src/`：Vue 界面和交互逻辑。
- `src-ztools/plugin.json`：插件入口及文件匹配配置。
- `src-ztools/preload/`：本地文件处理和 CSV 转换。
- `src-ztools/dist/`：构建生成的前端页面。

插件开发规范和 API 说明参见 [ZTools 开发者文档](https://docs.z-tools.top/)。
