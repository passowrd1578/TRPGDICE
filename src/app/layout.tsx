import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "TRPG Dice Maker",
  description: "TRPG 세션용 주사위 판정식 제작 및 저장",
};

const navItems = [
  { href: "/", label: "Home" },
  { href: "/maker", label: "Maker" },
  { href: "/library", label: "Library" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>
        <header className="site-header">
          <div className="shell site-header-inner">
            <Link href="/" className="brand">
              <div className="brand-mark">d20</div>
              <div className="brand-copy">
                <strong>TRPG Dice Maker</strong>
                <span>세션용 주사위 설계 워크벤치</span>
              </div>
            </Link>

            <nav className="site-nav" aria-label="Main navigation">
              {navItems.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>

        <main className="page">
          <div className="shell">{children}</div>
        </main>

        <footer className="site-footer">
          <div className="shell">
            <div className="panel soft">
              <strong>브라우저 로컬 저장</strong>
              <p className="muted">
                프리셋과 최근 굴림 기록은 현재 브라우저에만 저장됩니다.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
