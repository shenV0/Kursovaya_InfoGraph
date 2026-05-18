import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InfoGraph — Автоматическое формирование инфографики",
  description: "Автоматическое формирование инфографики из табличных данных с соблюдением когнитивно-эргономических стандартов визуализации.",
  keywords: ["инфографика", "визуализация данных", "Next.js", "TypeScript"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body
        className="antialiased bg-background text-foreground"
      >
        {children}
      </body>
    </html>
  );
}
