import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Network, NetworkResource } from "@/interfaces/Network";
import type { Policy } from "@/interfaces/Policy";

const networks = [
  { id: "net-1", name: "Berlin Office", resources: ["res-1", "res-2"] },
  { id: "net-2", name: "AWS Production", resources: [] },
] as Network[];

const resources = [
  {
    id: "res-1",
    name: "Office Printer",
    address: "192.168.1.20",
    type: "host",
    enabled: true,
  },
  {
    id: "res-2",
    name: "Internal Wiki",
    address: "wiki.office.example.com",
    type: "domain",
    enabled: true,
  },
  {
    id: "res-3",
    name: "Production VPC",
    address: "10.0.0.0/16",
    type: "subnet",
    enabled: true,
  },
] as NetworkResource[];

vi.mock("@/contexts/PermissionsProvider", () => ({
  usePermissions: () => ({
    permission: { policies: { update: true }, groups: { update: true } },
  }),
}));
vi.mock("@/contexts/UsersProvider", () => ({
  useUsers: () => ({ users: [] }),
}));
vi.mock("@/contexts/GroupsProvider", () => ({
  useGroups: () => ({ groups: [], dropdownOptions: [] }),
}));
vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ t: (key: string) => key, locale: "en" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@utils/api", () => ({
  default: (url: string) => ({
    data:
      url === "/peers"
        ? []
        : url === "/networks"
          ? networks
          : url === "/networks/resources"
            ? resources
            : [],
    isLoading: false,
  }),
}));

const { default: AccessControlDestinationsCell } = await import(
  "@/modules/access-control/table/AccessControlDestinationsCell"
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

describe("AccessControlDestinationsCell destination targets", () => {
  it("renders network targets and multiple resource targets", () => {
    render(
      <AccessControlDestinationsCell
        policy={policy({
          destination_networks: ["net-1"],
          destination_resources: [
            { id: "res-1", type: "host" },
            { id: "res-2", type: "domain" },
          ],
        })}
      />,
    );

    const networkBadge = screen.getByTestId("network-badge");
    expect(networkBadge.textContent).toContain("Berlin Office");
    const resourceBadges = screen.getAllByTestId("resource-badge");
    expect(resourceBadges.map((badge) => badge.textContent).join(" ")).not.toContain(
      "Production VPC",
    );
    // Network + one resource fit; the second resource collapses into +1.
    expect(resourceBadges).toHaveLength(1);
    expect(screen.getByTestId("collapsed-badges").textContent).toBe("+1");
  });

  it("keeps legacy single destinationResource rendering unchanged", () => {
    render(
      <AccessControlDestinationsCell
        policy={policy({
          destinationResource: { id: "res-3", type: "subnet" },
        })}
      />,
    );

    expect(screen.getByTestId("resource-badge").textContent).toContain(
      "Production VPC",
    );
  });

  it("collapses multiple resources with names on the +N badge", () => {
    render(
      <AccessControlDestinationsCell
        policy={policy({
          destination_resources: [
            { id: "res-1", type: "host" },
            { id: "res-2", type: "domain" },
            { id: "res-3", type: "subnet" },
          ],
        })}
      />,
    );

    expect(screen.getAllByTestId("resource-badge")).toHaveLength(2);
    const collapsed = screen.getByTestId("collapsed-badges");
    expect(collapsed.textContent).toBe("+1");
    expect(collapsed.getAttribute("title")).toContain("Production VPC");
  });
});
