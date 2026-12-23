import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LeaderboardPage from "./page";

const mockReplace = vi.fn();
let mockSearchParamsString = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => "/dashboard/leaderboard",
  useSearchParams: () => new URLSearchParams(mockSearchParamsString),
}));

describe("LeaderboardPage filters", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockReplace.mockReset();
    mockSearchParamsString = "";
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders time period and circle filters and keeps current user highlighted", () => {
    render(<LeaderboardPage />);
    act(() => {
      vi.advanceTimersByTime(650);
    });

    expect(screen.getByRole("button", { name: "This month" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "This year" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "All time" })).toBeTruthy();
    expect(screen.getByLabelText("Filter by circle")).toBeTruthy();

    // Current user row highlighted with aria-current="true"
    const currentRows = screen
      .getAllByRole("row")
      .filter((r) => r.getAttribute("aria-current") === "true");
    expect(currentRows.length).toBe(1);
    expect(screen.getByText(/Your rank:/i)).toBeTruthy();
  });

  it("updates URL when filtering by time period and circle", () => {
    const { rerender } = render(<LeaderboardPage />);
    act(() => {
      vi.advanceTimersByTime(650);
    });

    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    expect(mockReplace).toHaveBeenCalledWith(
      "/dashboard/leaderboard?period=month",
      { scroll: false }
    );

    mockSearchParamsString = "period=month";
    rerender(<LeaderboardPage />);
    fireEvent.change(screen.getByLabelText("Filter by circle"), {
      target: { value: "1" },
    });
    expect(mockReplace).toHaveBeenCalledWith(
      "/dashboard/leaderboard?period=month&circle=1",
      { scroll: false }
    );
  });

  it("filters to members of a single circle from URL params while keeping current user highlighted", () => {
    mockSearchParamsString = "period=month&circle=1";
    render(<LeaderboardPage />);
    act(() => {
      vi.advanceTimersByTime(650);
    });

    // Circle 1 has Emeka, Amina, You (3 members)
    expect(screen.getByText(/of 3/i)).toBeTruthy();
    expect(screen.queryByText("Emmanuel")).toBeNull();

    // In This month, Amina (620) > You (540) > Emeka (450), so Your rank is #2
    expect(screen.getByText("#2")).toBeTruthy();

    const currentRows = screen
      .getAllByRole("row")
      .filter((r) => r.getAttribute("aria-current") === "true");
    expect(currentRows.length).toBe(1);
  });
});
