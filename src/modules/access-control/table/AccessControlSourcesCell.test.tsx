import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Group } from "@/interfaces/Group";
import type { Policy } from "@/interfaces/Policy";
import type { User } from "@/interfaces/User";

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

const peer = {
  id: "peer-1",
  name: "laptop-1",
  ip: "100.64.0.1",
  os: "Linux",
};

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
  default: (url: string) => ({
    data: url === "/peers" ? [peer] : [],
    isLoading: false,
  }),
}));

const { default: AccessControlSourcesCell } = await import(
  "@/modules/access-control/table/AccessControlSourcesCell"
);

const policy = (
  rule: Partial<Policy["rules"][number]> = {},
): Policy => ({
  id: "pol-1",
  name: "Policy",
  description: "",
  enabled: true,
  source_posture_checks: [],
  rules: [
    {
      name: "Policy",
      description: "",
      enabled: true,
      action: "accept",
      bidirectional: false,
      protocol: "all",
      ports: [],
      sources: [],
      destinations: [],
      ...rule,
    },
  ],
});

afterEach(cleanup);

describe("AccessControlSourcesCell user badges", () => {
  it("collapses groups and users into a +N badge listing every hidden name", () => {
    render(
      <AccessControlSourcesCell
        policy={policy({ sources: groups, sources_users: userIds })}
      />,
    );

    expect(screen.getAllByTestId("user-badge")).toHaveLength(2);
    const collapsed = screen.getByTestId("collapsed-badges");
    expect(collapsed.textContent).toBe("+6");
    const title = collapsed.getAttribute("title") ?? "";
    expect(title).toContain("Group 3");
    expect(title).toContain("User 3");
    expect(title).toContain("User 7");
  });

  it("renders a peer resource alongside groups and users", () => {
    render(
      <AccessControlSourcesCell
        policy={policy({
          sources: [groups[0]],
          sources_users: [userIds[0]],
          sourceResource: { id: "peer-1", type: "peer" },
        })}
      />,
    );

    expect(screen.getByTestId("resource-badge").textContent).toContain(
      "laptop-1",
    );
    expect(screen.getByTestId("group-badge").textContent).toContain("Group 1");
    expect(screen.getByTestId("user-badge").textContent).toContain("User 1");
  });

  it("shows a users-only side instead of an empty row", () => {
    render(
      <AccessControlSourcesCell policy={policy({ sources_users: [userIds[0]] })} />,
    );

    expect(screen.getByTestId("user-badge").textContent).toContain("User 1");
  });
});
