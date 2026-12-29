import { describe, expect, it } from "vitest";
import {
  BADGE_LIMITS,
  collapseBadges,
  collapseTargetBadges,
} from "@/components/ui/collapseBadges";

const groups = (count: number) =>
  Array.from({ length: count }, (_, index) => `group-${index + 1}`);
const users = (count: number) =>
  Array.from({ length: count }, (_, index) => `user-${index + 1}`);

describe("collapseBadges", () => {
  it("shows every badge when there is nothing to collapse", () => {
    const result = collapseBadges(groups(2), users(2));

    expect(result.visibleGroups).toHaveLength(2);
    expect(result.visibleUsers).toHaveLength(2);
    expect(result.hiddenCount).toBe(0);
  });

  it("does not add a +N badge for one or two groups", () => {
    expect(collapseBadges(groups(1), []).hiddenCount).toBe(0);
    expect(collapseBadges(groups(2), []).hiddenCount).toBe(0);
  });

  it("collapses groups beyond the group limit", () => {
    const result = collapseBadges(groups(3), []);

    expect(result.visibleGroups).toEqual(groups(2));
    expect(result.hiddenGroups).toEqual(["group-3"]);
    expect(result.hiddenCount).toBe(1);
  });

  it("shows at most three users when there are no groups", () => {
    const result = collapseBadges([], users(7));

    expect(result.visibleUsers).toEqual(users(BADGE_LIMITS.users));
    expect(result.hiddenUsers).toEqual(users(7).slice(BADGE_LIMITS.users));
    expect(result.hiddenCount).toBe(4);
  });

  it("caps groups and users at four badges in total", () => {
    const result = collapseBadges(groups(3), users(7));

    // Two groups first, then users fill the remaining budget of two.
    expect(result.visibleGroups).toEqual(groups(2));
    expect(result.visibleUsers).toEqual(users(2));
    expect(result.hiddenGroups).toEqual(["group-3"]);
    expect(result.hiddenUsers).toEqual(users(7).slice(2));
    expect(result.hiddenCount).toBe(6);
  });

  it("keeps all hidden entries for the +N title", () => {
    const result = collapseBadges(groups(6), users(7));
    const names = [...result.hiddenGroups, ...result.hiddenUsers];

    expect(result.hiddenCount).toBe(9);
    expect(names).toHaveLength(result.hiddenCount);
  });
});

describe("collapseTargetBadges", () => {
  it("shows all targets when there is nothing to collapse", () => {
    expect(collapseTargetBadges(["net-1", "res-1"], 2)).toEqual({
      visible: ["net-1", "res-1"],
      hidden: [],
      hiddenCount: 0,
    });
  });

  it("collapses targets past the limit and keeps the hidden ones", () => {
    expect(collapseTargetBadges(["a", "b", "c", "d"], 2)).toEqual({
      visible: ["a", "b"],
      hidden: ["c", "d"],
      hiddenCount: 2,
    });
  });
});
