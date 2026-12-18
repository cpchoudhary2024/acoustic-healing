import type { Metadata } from "next";
import { ComfortSettings } from "@/components/ComfortSettings";
export const metadata: Metadata = { title: "Display and comfort" };
export default function Settings() {
  return (
    <div className="prose">
      <h1>Display and comfort</h1>
      <ComfortSettings />
    </div>
  );
}
