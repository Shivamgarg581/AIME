"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
export default function QrCode({ value, size = 180 }: { value: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(value, { width: size, margin: 1 }).then(setSrc).catch(() => setSrc("")); }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt="Referral QR code" className="rounded-xl bg-white p-1" /> : <div className="glass flex items-center justify-center rounded-xl" style={{ width: size, height: size }}>QR…</div>;
}
