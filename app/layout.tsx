import type { Metadata } from "next";
import Link from "next/link";
import "./style.css";
import { Credit } from "./ui";

export const metadata: Metadata = {
  title: "Ringgit Weekly | Your crypto week in MYR",
  description:
    "A weekly crypto briefing and read-only Solana wallet digest in Malaysian ringgit.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          <div className="wrap nav">
            <Link href="/" className="brand">
              <span className="mark" aria-hidden="true">
                ↗
              </span>
              Ringgit<span>Weekly</span>
            </Link>
            <nav aria-label="Main navigation">
              <Link href="/">Market</Link>
              <Link href="/wallet">
                Solana wallet <span aria-hidden="true">↗</span>
              </Link>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="wrap footer">
          <div>
            <b>Ringgit Weekly</b>
            <p>A weekly crypto briefing in Malaysian ringgit.</p>
          </div>
          <Credit />
        </footer>
      </body>
    </html>
  );
}
