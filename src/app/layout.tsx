import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "TRPG Dice Maker",
  description: "TRPG 세션용 주사위 조합과 표현식을 설계하는 웹앱 기본 골격",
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
              <strong>Starter scaffold ready.</strong>
              <p className="muted">
                다음 단계로는 실제 주사위 파서, 저장 API, 세션별 기록 화면을 붙이면 됩니다.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
