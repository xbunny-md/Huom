declare module 'qrcode' {
  export function toCanvas(
    canvasElement: HTMLCanvasElement,
    text: string,
    options?: any
  ): Promise<any>;
  export function toDataURL(text: string, options?: any): Promise<string>;
  export function toString(text: string, options?: any): Promise<string>;
}
