import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroCarousel, ROTATE_MS, ROTATE_MS_REDUCED, type HeroSlide } from "@/components/HeroCarousel";

const preferences = vi.hoisted(() => ({ lowStimulation: false, reduceMotion: "system" }));
vi.mock("@/components/PreferencesProvider", () => ({ usePreferences: () => ({ prefs: preferences }) }));
vi.mock("@/components/EnvironmentCard", () => ({ EnvironmentCard: ({ name }: { name: string }) => <a href="#">{name}</a> }));

const slides: HeroSlide[] = ["A", "B", "C"].map((n) => ({ id: n, name: n, scene: "rain", eyebrow: "", note: "" }));
let systemReduce = false;

beforeEach(() => {
  vi.useFakeTimers();
  preferences.lowStimulation = false;
  preferences.reduceMotion = "system";
  systemReduce = false;
  vi.stubGlobal("matchMedia", () => ({ matches: systemReduce, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const current = () => screen.getAllByRole("button", { name: /^Show / }).find((b) => b.getAttribute("aria-current") === "true")?.getAttribute("aria-label");
const tick = () => act(() => { vi.advanceTimersByTime(ROTATE_MS); });

describe("hero carousel", () => {
  it("advances on its own and wraps around", () => {
    render(<HeroCarousel slides={slides} />);
    expect(current()).toBe("Show A");
    tick();
    expect(current()).toBe("Show B");
    tick();
    tick();
    expect(current()).toBe("Show A");
  });

  it("hides inactive slides from assistive technology", () => {
    render(<HeroCarousel slides={slides} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link")).toHaveTextContent("A");
  });

  it("keeps moving under the pointer, stops when paused, and resumes", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    fireEvent.pointerEnter(container.querySelector("section")!);
    tick();
    expect(current()).toBe("Show B");
    fireEvent.click(screen.getByRole("button", { name: "Pause slideshow" }));
    tick();
    expect(current()).toBe("Show B");
    fireEvent.click(screen.getByRole("button", { name: "Pause slideshow" }));
    tick();
    expect(current()).toBe("Show C");
  });

  it("moves with the previous and next arrows, wrapping at both ends", () => {
    render(<HeroCarousel slides={slides} />);
    fireEvent.click(screen.getByRole("button", { name: "Previous scene" }));
    expect(current()).toBe("Show C");
    fireEvent.click(screen.getByRole("button", { name: "Next scene" }));
    fireEvent.click(screen.getByRole("button", { name: "Next scene" }));
    expect(current()).toBe("Show B");
  });

  it("lets people pick a slide directly", () => {
    render(<HeroCarousel slides={slides} />);
    fireEvent.click(screen.getByRole("button", { name: "Show C" }));
    expect(current()).toBe("Show C");
  });

  it.each([
    ["system reduced motion", () => { systemReduce = true; }],
    ["the reduce-motion preference", () => { preferences.reduceMotion = "on"; }],
  ])("rotates more slowly with %s", (_label, setup) => {
    setup();
    render(<HeroCarousel slides={slides} />);
    tick();
    expect(current()).toBe("Show A");
    act(() => { vi.advanceTimersByTime(ROTATE_MS_REDUCED - ROTATE_MS); });
    expect(current()).toBe("Show B");
    expect(screen.getByRole("button", { name: "Pause slideshow" })).toBeVisible();
  });

  it("stays still in low-stimulation mode", () => {
    preferences.lowStimulation = true;
    render(<HeroCarousel slides={slides} />);
    tick();
    tick();
    expect(current()).toBe("Show A");
    expect(screen.queryByRole("button", { name: /slideshow/ })).toBeNull();
  });
});
