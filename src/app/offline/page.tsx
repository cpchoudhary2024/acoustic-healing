import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Offline" };
export default function Offline() {
  return (
    <div className="prose">
      <h1>You&apos;re offline</h1>
      <p>This page is not available offline. Some previously visited pages may still open, depending on your browser&apos;s storage.</p>
      <p>Recordings and scene footage need a network connection unless your browser already has the required media. Opening a sound once does not guarantee it is available offline.</p>
      <p><Link href="/">Try the home page</Link></p>
    </div>
  );
}
