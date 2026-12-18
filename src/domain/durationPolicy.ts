/**
 * Duration policy. The protocol, not the UI, decides what
 * durations are offered. The engine's capabilities are a superset.
 */
import type { ProtocolRecord } from "./schemas";

export const ENGINE_DURATIONS_MIN = [5, 10, 15, 20, 30, 45, 60, 90, 120] as const;

export type DurationChoice = { kind: "minutes"; minutes: number } | { kind: "continuous" };

/** Choices the user may see: protocol-approved values the engine can actually deliver. */
export function allowedChoices(protocol: Pick<ProtocolRecord, "allowedDurationsMin" | "continuousAllowed">): DurationChoice[] {
  const minutes = [...new Set(protocol.allowedDurationsMin)]
    .filter((m) => Number.isFinite(m) && m > 0)
    .sort((a, b) => a - b)
    .map((m): DurationChoice => ({ kind: "minutes", minutes: m }));
  // Continuous is offered only when the protocol explicitly permits it; engine capability never implies it.
  return protocol.continuousAllowed === true ? [...minutes, { kind: "continuous" }] : minutes;
}

export function isChoiceAllowed(protocol: Pick<ProtocolRecord, "allowedDurationsMin" | "continuousAllowed">, choice: DurationChoice): boolean {
  return allowedChoices(protocol).some((c) =>
    c.kind === "continuous" ? choice.kind === "continuous" : choice.kind === "minutes" && choice.minutes === c.minutes,
  );
}

export function formatChoice(choice: DurationChoice): string {
  if (choice.kind === "continuous") return "Until you stop it";
  const m = choice.minutes;
  if (m >= 60 && m % 60 === 0) return `${m / 60} hour${m === 60 ? "" : "s"}`;
  return `${m} minutes`;
}
