import Link from "next/link";
export default function NotFound() {
  return (
    <div className="prose">
      <h1>Page not found</h1>
      <p>This page doesn&apos;t exist or hasn&apos;t been published.</p>
      <p><Link href="/">Go to the home page</Link></p>
    </div>
  );
}
