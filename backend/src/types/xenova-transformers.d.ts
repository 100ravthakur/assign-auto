declare module '@xenova/transformers' {
  export interface Pipeline {
    (text: string, options?: Record<string, unknown>): Promise<{ data: Float32Array }>;
  }
  export function pipeline(task: string, model: string): Promise<Pipeline>;
}
