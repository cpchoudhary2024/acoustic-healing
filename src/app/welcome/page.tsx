import type { Metadata } from "next";
import { Onboarding } from "@/components/Onboarding";
export const metadata: Metadata = { title: "Set up your listening" };
export default function Welcome() {
  return (
    <div className="prose">
      <h1>Set up your listening</h1>
      <p className="muted">Two optional questions. We never ask about diagnoses.</p>
      <Onboarding />
    </div>
  );
}
