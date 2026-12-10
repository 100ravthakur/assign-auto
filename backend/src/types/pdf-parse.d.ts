declare module 'pdf-parse' {
  interface PDFData {
    numpages: number;
    text: string;
    info: Record<string, unknown>;
  }
  function parse(buffer: Buffer): Promise<PDFData>;
  export = parse;
}
