// CLOINK: user-acl — limits used when a rule side (or the editor trigger)
// renders a long list of group/user badges.
export const BADGE_LIMITS = {
  groups: 2,
  users: 3,
  total: 4,
} as const;

type CollapseOptions = {
  groupLimit?: number;
  userLimit?: number;
  totalLimit?: number;
};

export type CollapsedBadges<TGroup, TUser> = {
  visibleGroups: TGroup[];
  visibleUsers: TUser[];
  hiddenGroups: TGroup[];
  hiddenUsers: TUser[];
  hiddenCount: number;
};

// CLOINK: user-acl — splits a rule side into the badges to show inline and the
// ones summarised by a +N badge. Groups are shown first (at most two), then
// users fill the remaining budget (at most three, never more than four badges
// in total), so a side with 7 users and 3 groups shows 2 groups + 2 users and
// a "+6" badge.
export function collapseBadges<TGroup, TUser>(
  groups: TGroup[],
  users: TUser[],
  options: CollapseOptions = {},
): CollapsedBadges<TGroup, TUser> {
  const groupLimit = Math.max(0, options.groupLimit ?? BADGE_LIMITS.groups);
  const userLimit = Math.max(0, options.userLimit ?? BADGE_LIMITS.users);
  const totalLimit = Math.max(0, options.totalLimit ?? BADGE_LIMITS.total);

  const visibleGroupCount = Math.min(groups.length, groupLimit, totalLimit);
  const remainingBudget = Math.max(totalLimit - visibleGroupCount, 0);
  const visibleUserCount = Math.min(users.length, userLimit, remainingBudget);

  return {
    visibleGroups: groups.slice(0, visibleGroupCount),
    visibleUsers: users.slice(0, visibleUserCount),
    hiddenGroups: groups.slice(visibleGroupCount),
    hiddenUsers: users.slice(visibleUserCount),
    hiddenCount:
      groups.length + users.length - visibleGroupCount - visibleUserCount,
  };
}

export type CollapsedItems<T> = {
  visible: T[];
  hidden: T[];
  hiddenCount: number;
};

// CLOINK: policy-network-dest — collapses the networks/resources selected on
// a destination side so the trigger stays one row with a +N summary.
export function collapseTargetBadges<T>(
  items: T[],
  limit = 2,
): CollapsedItems<T> {
  const visibleCount = Math.min(items.length, Math.max(0, limit));
  return {
    visible: items.slice(0, visibleCount),
    hidden: items.slice(visibleCount),
    hiddenCount: items.length - visibleCount,
  };
}
