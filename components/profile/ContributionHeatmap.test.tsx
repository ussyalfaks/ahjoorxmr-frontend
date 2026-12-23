import { fireEvent, render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { describe, expect, it, vi } from "vitest";
import ContributionHeatmap from "./ContributionHeatmap";
import * as reducedMotionHook from "@/hooks/usePrefersReducedMotion";

const REFERENCE_DATE = new Date(2025, 6, 15); // Jul 15, 2025

const SAMPLE_CONTRIBUTIONS: Record<string, number> = {
  "2025-07-01": 100,
  "2025-06-15": 25,
  "2025-05-10": 50,
  "2025-01-20": 75,
};

describe("ContributionHeatmap", () => {
  it("renders a 12-month GitHub-style grid with cell intensities based on amount", () => {
    render(
      <ContributionHeatmap
        contributionsByDate={SAMPLE_CONTRIBUTIONS}
        referenceDate={REFERENCE_DATE}
      />
    );

    const grid = screen.getByRole("grid", {
      name: /12-month contribution calendar/i,
    });
    expect(grid).toBeTruthy();

    const maxCell = screen.getByRole("button", {
      name: /Jul 1, 2025: \$100/i,
    });
    expect(maxCell.getAttribute("data-level")).toBe("4");

    const lowCell = screen.getByRole("button", {
      name: /Jun 15, 2025: \$25/i,
    });
    expect(lowCell.getAttribute("data-level")).toBe("1");

    const emptyCell = screen.getByRole("button", {
      name: /Jul 14, 2025: No contributions/i,
    });
    expect(emptyCell.getAttribute("data-level")).toBe("0");
  });

  it("shows a tooltip with date and amount on hover and focus", () => {
    render(
      <ContributionHeatmap
        contributionsByDate={SAMPLE_CONTRIBUTIONS}
        referenceDate={REFERENCE_DATE}
      />
    );

    const cell = screen.getByRole("button", {
      name: /Jul 1, 2025: \$100/i,
    });

    fireEvent.mouseEnter(cell);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toContain("$100");
    expect(tooltip.textContent).toContain("Jul 1, 2025");

    fireEvent.mouseLeave(cell);
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.focus(cell);
    expect(screen.getByRole("tooltip").textContent).toContain("$100");
  });

  it("includes an accessible screen-reader summary", () => {
    render(
      <ContributionHeatmap
        contributionsByDate={SAMPLE_CONTRIBUTIONS}
        referenceDate={REFERENCE_DATE}
      />
    );

    expect(
      screen.getByText(
        /Contribution activity over the last 12 months.*\$250 contributed across 4 active days/i
      )
    ).toBeTruthy();
  });

  it("respects prefers-reduced-motion", () => {
    const spy = vi
      .spyOn(reducedMotionHook, "usePrefersReducedMotion")
      .mockReturnValue(true);

    render(
      <ContributionHeatmap
        contributionsByDate={SAMPLE_CONTRIBUTIONS}
        referenceDate={REFERENCE_DATE}
      />
    );

    const cell = screen.getByRole("button", {
      name: /Jul 1, 2025: \$100/i,
    });
    expect(cell.className).not.toContain("transition-transform");
    spy.mockRestore();
  });

  it("has no axe accessibility violations", async () => {
    const { container } = render(
      <ContributionHeatmap
        contributionsByDate={SAMPLE_CONTRIBUTIONS}
        referenceDate={REFERENCE_DATE}
      />
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
