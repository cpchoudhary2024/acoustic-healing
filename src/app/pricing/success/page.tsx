import type { Metadata } from "next";
import Link from "next/link";
import { QUICK_CALM_ID } from "@/domain/registry";

export const metadata: Metadata = { title: "Welcome to Premium", robots: { index: false } };

export default function CheckoutSuccess() {
  return (
    <div className="stack pricing-hero">
      <p className="small-label">Thank you</p>
      <h1 className="m-0">Welcome to Premium.</h1>
      <p className="lead m-0">Your sanctuary is ready. Take a slow breath and press play.</p>
      <div className="row">
        <Link className="btn btn-primary btn-large" href={`/session/${QUICK_CALM_ID}?quick=1`}>Start listening</Link>
        <Link className="btn btn-secondary" href="/library">Browse the library</Link>
      </div>
    </div>
  );
}
