// Only the call the server makes; avoids pulling @types/qrcode for one function.
declare module 'qrcode' {
  export function create(text: string, options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' }): { modules: { size: number; data: Uint8Array } };
  const QRCode: { create: typeof create };
  export default QRCode;
}
