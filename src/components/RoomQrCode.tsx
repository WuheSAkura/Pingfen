import { QRCodeSVG } from "qrcode.react";

export function RoomQrCode({ code }: { code: string }) {
  const url = `${window.location.origin}/room/${code}/judge`;
  return <div className="qr"><QRCodeSVG value={url} size={132} bgColor="transparent" /><div><strong>扫码进入评委席</strong><code>{code}</code><button className="text-button" onClick={() => void navigator.clipboard.writeText(url)}>复制评委链接</button></div></div>;
}
