/** A QR code of `text`, for an <img>. Its library only loads here. */
export async function qrImage(text: string) {
  const QRCode = await import('qrcode')
  return await QRCode.toDataURL(text, { width: 320, margin: 2 })
}
