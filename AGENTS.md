# 项目维护约定

本项目是 ZTools 的 CSV 转 JSON 插件。修改前先阅读相关代码和 [ZTools 开发文档](https://docs.z-tools.top/)，遵循现有架构与用户已确认的需求。

## 目录和构建

- `src/App.vue` 与 `src/main.css` 负责界面和交互；`src/env.d.ts` 声明 preload 接口。
- `src-ztools/plugin.json` 定义入口和功能指令；`src-ztools/preload/services.js` 负责本地文件读写和转换。
- `npm install` 同时安装前端依赖和 preload 的独立依赖；`npm run build` 将页面构建到 `src-ztools/dist/`，并通过 `scripts/package.mjs` 生成 `dist/csv2json-<版本号>.zpx`。`src-ztools/` 是完整插件目录，不能只交付其中的 `dist/`。
- preload 使用 CommonJS，及其 Node.js 依赖保持可读；不要压缩或混淆 preload。

## 数据与交互边界

- CSV 首行是字段名；空或重复字段名报错。JSON 每行生成一个对象，字段值保留为字符串，字段顺序按 CSV 排列。
- 文件在本机处理；导出采用流式读写、同目录临时文件和原文件保护。维护时保留大文件处理和失败清理行为。
- `json-editor` 联动通过 ZTools 跳转传递完整 JSON，当前限制为 5 MB；跳转内容可能出现在 ZTools 本机日志。修改该行为时需保留明确提示。
- 界面应适应 ZTools 透明背景和深色主题；关注多字段场景的搜索、选择及预览体验。

## 验证

- 根据改动执行 `npm run build`，并对涉及的转换逻辑验证字段筛选、引号与换行、错误处理和源文件保护。
- ZTools 宿主中的拖放、文件对话框、插件跳转和窗口行为需要实际运行验证；未验证时如实说明。
- 修改功能后同步更新 README 和 CHANGELOG；未经明确要求不要改变数据语义、引入远程处理或发布插件。
