import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "DecentDraw x MoleDAO 画画猜",
  description: "支持实时联机、MoleDAO XP/CUBER 奖励与测试网 NFT 的中文画画猜 Demo"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="noise-overlay" />
        {children}
      </body>
    </html>
  );
}
