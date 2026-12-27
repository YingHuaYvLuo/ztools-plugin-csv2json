/// <reference types="vite/client" />
/// <reference types="@ztools-center/ztools-api-types" />

declare global {
  interface Window {
    services: {
      inspect(file: string): Promise<{ headers: string[]; preview: string[][] }>
      convert(file: string, destination: string, headers: string[], selected: number[]): Promise<number>
      editorJson(file: string, headers: string[], selected: number[]): Promise<string>
    }
  }
}
export {}
