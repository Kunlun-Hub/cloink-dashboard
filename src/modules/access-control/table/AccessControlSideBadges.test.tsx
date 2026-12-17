import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Group } from "@/interfaces/Group";
import type { User } from "@/interfaces/User";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as typeof ResizeObserver;

const groups = Array.from(
  { length: 3 },
  (_, index) =>
    ({
      id: `group-${index + 1}`,
      name: `Group ${index + 1}`,
      peers_count: 1,
      resources_count: 0,
      issued: "api",
    }) as Group,
);

const userIds = Array.from({ length: 7 }, (_, index) => `user-${index + 1}`);
const users = userIds.map(
  (id, index) =>
    ({
      id,
      name: `User ${index + 1}`,
      email: `${id}@example.com`,
      auto_groups: [],
    }) as unknown as User,
);

vi.mock("@/contexts/PermissionsProvider", () => ({
  usePermissions: () => ({
    permission: { policies: { update: true }, groups: { update: true } },
  }),
}));
vi.mock("@/contexts/UsersProvider", () => ({
  useUsers: () => ({ users }),
}));
vi.mock("@/contexts/GroupsProvider", () => ({
  useGroups: () => ({ groups, dropdownOptions: groups }),
}));
vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ t: (key: string) => key, locale: "en" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@utils/api", () => ({
  default: () => ({
    data: [],
    isLoading: false,
  }),
}));

const { AccessControlSideBadges } = await import(
  "@/modules/access-control/table/AccessControlSideBadges"
);

const openHoverCard = async (trigger: HTMLElement) => {
  fireEvent.pointerEnter(trigger);
  fireEvent.pointerOver(trigger);
  // HoverCard has a 200ms open delay.
  await waitFor(
    () => {
      expect(
        document.querySelector("[data-radix-popper-content-wrapper]"),
      ).toBeTruthy();
    },
    { timeout: 2000 },
  );
};

afterEach(cleanup);

describe("AccessControlSideBadges", () => {
  it("uses one hover trigger for the visible groups, users and +N badge", () => {
    render(<AccessControlSideBadges groups={groups} userIds={userIds} />);

    const trigger = screen.getByTestId("side-badges-trigger");
    expect(within(trigger).getAllByTestId("group-badge")).toHaveLength(2);
    expect(within(trigger).getAllByTestId("user-badge")).toHaveLength(2);
    expect(within(trigger).getByTestId("collapsed-badges").textContent).toBe(
      "+6",
    );
    expect(
      screen.queryByTestId("assigned-groups-section"),
    ).toBeNull();
    expect(screen.queryByTestId("assigned-users-section")).toBeNull();

    const triggers = document.querySelectorAll(
      "[data-testid='side-badges-trigger']",
    );
    expect(triggers).toHaveLength(1);
  });

  it("shows assigned groups and every assigned user in one hover card", async () => {
    render(<AccessControlSideBadges groups={groups} userIds={userIds} />);

    await openHoverCard(screen.getByTestId("side-badges-trigger"));

    const groupsSection = await screen.findByTestId("assigned-groups-section");
    expect(within(groupsSection).getByText("groups.assignedGroups")).toBeTruthy();
    expect(within(groupsSection).getAllByTestId("group-badge")).toHaveLength(3);

    const usersSection = screen.getByTestId("assigned-users-section");
    expect(within(usersSection).getByText("accessControl.assignedUsers")).toBeTruthy();
    expect(within(usersSection).getAllByTestId("assigned-user-row")).toHaveLength(
      7,
    );
    for (let index = 1; index <= 7; index += 1) {
      expect(within(usersSection).getByText(`User ${index}`)).toBeTruthy();
      expect(
        within(usersSection).getByText(`user-${index}@example.com`),
      ).toBeTruthy();
    }
  });

  it("opens the combined card when hovering the +N badge", async () => {
    render(<AccessControlSideBadges groups={groups} userIds={userIds} />);

    await openHoverCard(screen.getByTestId("collapsed-badges"));

    expect(await screen.findByTestId("assigned-groups-section")).toBeTruthy();
    expect(screen.getByTestId("assigned-users-section")).toBeTruthy();
  });

  it("opens the combined card when hovering a user badge", async () => {
    render(<AccessControlSideBadges groups={groups} userIds={userIds} />);

    await openHoverCard(screen.getAllByTestId("user-badge")[0]);

    expect(await screen.findByTestId("assigned-groups-section")).toBeTruthy();
    expect(screen.getByTestId("assigned-users-section")).toBeTruthy();
  });

  it("shows only the groups section when the side has no users", async () => {
    render(<AccessControlSideBadges groups={groups} userIds={[]} />);

    await openHoverCard(screen.getByTestId("side-badges-trigger"));

    expect(await screen.findByTestId("assigned-groups-section")).toBeTruthy();
    expect(screen.queryByTestId("assigned-users-section")).toBeNull();
    expect(screen.queryByText("accessControl.assignedUsers")).toBeNull();
  });

  it("shows only the users section when the side has no groups", async () => {
    render(<AccessControlSideBadges groups={[]} userIds={userIds} />);

    await openHoverCard(screen.getByTestId("side-badges-trigger"));

    expect(await screen.findByTestId("assigned-users-section")).toBeTruthy();
    expect(screen.queryByTestId("assigned-groups-section")).toBeNull();
    expect(screen.queryByText("groups.assignedGroups")).toBeNull();
  });

  it("falls back to the user id when the user is missing from context", async () => {
    render(
      <AccessControlSideBadges
        groups={[]}
        userIds={[userIds[0], "user-unknown"]}
      />,
    );

    await openHoverCard(screen.getByTestId("side-badges-trigger"));

    const usersSection = await screen.findByTestId("assigned-users-section");
    const rows = within(usersSection).getAllByTestId("assigned-user-row");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("User 1");
    expect(rows[0].textContent).toContain("user-1@example.com");
    expect(rows[1].textContent).toContain("user-unknown");
  });

  it("keeps the All group last and orders groups by peer count", async () => {
    const orderedGroups = [
      { ...groups[0], name: "All", peers_count: 10 },
      { ...groups[1], name: "Beta", peers_count: 5 },
      { ...groups[2], name: "Alpha", peers_count: 5 },
    ] as Group[];

    render(<AccessControlSideBadges groups={orderedGroups} userIds={[]} />);

    await openHoverCard(screen.getByTestId("side-badges-trigger"));

    const groupsSection = await screen.findByTestId("assigned-groups-section");
    expect(
      within(groupsSection)
        .getAllByTestId("group-badge")
        .map((badge) => badge.textContent?.trim()),
    ).toEqual(["Alpha", "Beta", "groups.allGroupName"]);
  });
});
