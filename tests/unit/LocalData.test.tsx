import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalData } from "@/components/LocalData";

const state = vi.hoisted(() => ({
  ready: true,
  store: null as null | { history: ReturnType<typeof vi.fn>; favorites: ReturnType<typeof vi.fn>; setFavorite: ReturnType<typeof vi.fn>; clearAll: ReturnType<typeof vi.fn>; exportAll: ReturnType<typeof vi.fn> },
}));
vi.mock("@/storage/useLocalStore", () => ({ useLocalStore: () => state }));
const names = { "wl-calm-rain": "Calm rain", "wl-pink-noise": "Pink noise" };
const entry = (id: string, sessionId: string, endReason = "timer") => ({ id, sessionId, startedAt: Date.now(), plannedSec: 600, listenedSec: 60, endReason });

beforeEach(() => {
  state.ready = true;
  state.store = { history: vi.fn().mockResolvedValue([]), favorites: vi.fn().mockResolvedValue([]), setFavorite: vi.fn().mockResolvedValue(undefined), clearAll: vi.fn().mockResolvedValue(undefined), exportAll: vi.fn().mockResolvedValue({}) };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("personal collection", () => {
  it("does not recommend replaying a session stopped for discomfort or link to removed content", async () => {
    state.store!.history.mockResolvedValue([entry("a", "wl-calm-rain"), entry("b", "wl-pink-noise", "discomfort"), entry("c", "removed")]);
    state.store!.favorites.mockResolvedValue([{ sessionId: "removed", savedAt: 1 }]);
    render(<LocalData names={names} />);
    expect(await screen.findByRole("link", { name: "Listen again to Calm rain" })).toHaveAttribute("href", "/session/wl-calm-rain");
    expect(screen.queryByRole("link", { name: "Listen again to Pink noise" })).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/session/removed"]')).toBeNull();
    expect(screen.getByRole("button", { name: /Remove unavailable sound/ })).toBeEnabled();
  });

  it("keeps a favorite until removal commits, then restores keyboard focus", async () => {
    let complete!: () => void;
    state.store!.favorites.mockResolvedValue([{ sessionId: "wl-calm-rain", savedAt: 1 }]);
    state.store!.setFavorite.mockReturnValue(new Promise<void>(resolve => { complete = resolve; }));
    render(<LocalData names={names} />);
    const button = await screen.findByRole("button", { name: /Remove Calm rain/ });
    fireEvent.click(button);
    expect(screen.getByRole("link", { name: /Calm rain/ })).toBeInTheDocument();
    expect(button).toBeDisabled();
    complete();
    await waitFor(() => expect(screen.queryByRole("button", { name: /Remove Calm rain/ })).not.toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "Saved sounds" })).toHaveFocus();
    expect(state.store!.setFavorite).toHaveBeenCalledWith("wl-calm-rain", false);
  });

  it("preserves a favorite and explains a failed removal", async () => {
    state.store!.favorites.mockResolvedValue([{ sessionId: "wl-calm-rain", savedAt: 1 }]);
    state.store!.setFavorite.mockRejectedValue(new Error("storage failed"));
    render(<LocalData names={names} />);
    fireEvent.click(await screen.findByRole("button", { name: /Remove Calm rain/ }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("could not be removed"));
    expect(screen.getByRole("link", { name: /Calm rain/ })).toBeInTheDocument();
  });

  it("offers retry after read failure rather than showing an empty collection", async () => {
    state.store!.history.mockRejectedValueOnce(new Error("read failed"));
    render(<LocalData names={names} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("have not been deleted");
    expect(screen.queryByText("A little space for your favorites.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try loading again" }));
    expect(await screen.findByText("A little space for your favorites.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains unavailable storage and keeps discovery usable", () => {
    state.store = null;
    render(<LocalData names={names} />);
    expect(screen.getByText(/saving and history are unavailable/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore the sounds" })).toHaveAttribute("href", "/library");
    expect(screen.getByRole("button", { name: "Download my data" })).toBeDisabled();
  });

  it("reports export failure instead of claiming success", async () => {
    state.store!.exportAll.mockRejectedValue(new Error("export failed"));
    render(<LocalData names={names} />);
    fireEvent.click(await screen.findByRole("button", { name: "Download my data" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("could not be downloaded"));
  });

  it("clears visible data only after confirmed successful deletion", async () => {
    state.store!.favorites.mockResolvedValue([{ sessionId: "wl-calm-rain", savedAt: 1 }]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<LocalData names={names} />);
    await screen.findByRole("button", { name: /Remove Calm rain/ });
    fireEvent.click(screen.getByRole("button", { name: "Delete everything" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /Remove Calm rain/ })).not.toBeInTheDocument());
    expect(state.store!.clearAll).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("was deleted");
  });
});
