import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EnvironmentCard } from "@/components/EnvironmentCard";

const preferences = vi.hoisted(() => ({ lowStimulation: false, reduceMotion: "system" }));
vi.mock("@/components/PreferencesProvider", () => ({ usePreferences: () => ({ prefs: preferences }) }));
vi.mock("@/components/NatureScene", () => ({ NatureScene: ({ running }: { running: boolean }) => <span data-testid="scene" data-running={String(running)} /> }));
vi.mock("@/components/LivingScene", () => ({ LivingScene: ({ running }: { running: boolean }) => <span data-testid="scene" data-running={String(running)} /> }));
beforeEach(() => { preferences.lowStimulation = false; preferences.reduceMotion = "system"; });
afterEach(cleanup);
const card = () => render(<EnvironmentCard id="wl-rain-forest-leaves" name="Rain on forest leaves" scene="rain" hero />);

describe("intentional silent scene previews", () => {
  it("does not start on pointer entry or keyboard focus", () => {
    card();
    const link = screen.getByRole("link", { name: /Tonight's escape/ });
    fireEvent.pointerEnter(link);
    fireEvent.focus(link);
    expect(screen.getByTestId("scene")).toHaveAttribute("data-running", "false");
    expect(link).toHaveAttribute("href", "/session/wl-rain-forest-leaves");
  });

  it("starts only on explicit preview, toggles off and stops on Escape", () => {
    card();
    const button = screen.getByRole("button", { name: "Preview scene for Rain on forest leaves" });
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("scene")).toHaveAttribute("data-running", "true");
    fireEvent.click(button);
    expect(screen.getByTestId("scene")).toHaveAttribute("data-running", "false");
    fireEvent.click(button);
    // Safari can leave focus outside the clicked button.
    fireEvent.keyDown(window, { key: "Escape" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("scene")).toHaveAttribute("data-running", "false");
  });

  it("stops when pointer or keyboard focus leaves the card", () => {
    card();
    const button = screen.getByRole("button");
    const root = button.parentElement!;
    fireEvent.click(button);
    fireEvent.pointerLeave(root);
    expect(screen.getByTestId("scene")).toHaveAttribute("data-running", "false");
    fireEvent.click(button);
    fireEvent.blur(button, { relatedTarget: document.body });
    expect(screen.getByTestId("scene")).toHaveAttribute("data-running", "false");
  });

  it.each(["lowStimulation", "reduceMotion"])("offers no preview control with %s preference", preference => {
    if (preference === "lowStimulation") preferences.lowStimulation = true;
    else preferences.reduceMotion = "on";
    card();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByTestId("scene")).toHaveAttribute("data-running", "false");
    expect(screen.getByRole("link")).toBeInTheDocument();
  });
});
