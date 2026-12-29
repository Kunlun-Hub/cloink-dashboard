import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Group } from "@/interfaces/Group";
import type { Network, NetworkResource } from "@/interfaces/Network";
import type { PolicyRuleResource } from "@/interfaces/Policy";

const groups = [
  { id: "group-1", name: "Developers", peers_count: 1 },
  { id: "group-2", name: "Servers", peers_count: 1 },
] as Group[];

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
] as NetworkResource[];

const networks = [
  { id: "net-1", name: "Berlin Office", resources: ["res-1", "res-2"] },
  { id: "net-2", name: "AWS VPC", resources: ["res-3"] },
] as Network[];

vi.mock("@utils/api", () => ({
  default: (url: string) => ({
    data:
      url === "/networks"
        ? networks
        : url === "/networks/resources"
          ? resources
          : [],
    isLoading: false,
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/contexts/PermissionsProvider", () => ({
  usePermissions: () => ({
    permission: { networks: { read: true }, policies: { update: true } },
  }),
}));
vi.mock("@/contexts/UsersProvider", () => ({
  useUsers: () => ({ users: [], isLoading: false }),
}));
vi.mock("@/contexts/GroupsProvider", () => ({
  useGroups: () => ({
    groups,
    dropdownOptions: groups,
    setDropdownOptions: vi.fn(),
    addDropdownOptions: vi.fn(),
  }),
}));
vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ t: (key: string) => key, locale: "en" }),
}));
vi.mock("@/hooks/useElementSize", () => ({
  useElementSize: () => [() => {}, { width: 500, height: 40 }],
}));
vi.mock("@components/VirtualScrollAreaList", () => ({
  VirtualScrollAreaList: ({
    items,
    onSelect,
    renderItem,
  }: {
    items: { id?: string }[];
    onSelect: (item: { id?: string }) => void;
    renderItem: (item: { id?: string }) => React.ReactNode;
  }) => (
    <div>
      {items.map((item) => (
        <div
          key={item.id}
          data-testid={`vsl-${item.id}`}
          onClick={() => onSelect(item)}
        >
          {renderItem(item)}
        </div>
      ))}
    </div>
  ),
}));

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});

afterEach(cleanup);

const { PeerGroupSelector } = await import("./PeerGroupSelector");

const openSelector = async () => {
  fireEvent.click(screen.getByTestId("selector"));
  await waitFor(() =>
    expect(screen.getByTestId("selector-search")).toBeTruthy(),
  );
};

const openTab = async (label: string) => {
  const tab = await screen.findByText(label);
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
};

describe("PeerGroupSelector destination multi-select and networks", () => {
  it("toggles multiple destination resources and keeps existing selections", async () => {
    const onSelectedResourcesChange = vi.fn();
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[]}
        onChange={vi.fn()}
        showResources
        selectedResources={[{ id: "res-1", type: "host" }]}
        onSelectedResourcesChange={onSelectedResourcesChange}
      />,
    );
    await openSelector();
    await openTab("networkDetails.resources");
    await waitFor(() =>
      expect(screen.getByTestId("vsl-res-2")).toBeTruthy(),
    );

    fireEvent.click(screen.getByTestId("vsl-res-2"));

    expect(onSelectedResourcesChange).toHaveBeenCalledTimes(1);
    const updater = onSelectedResourcesChange.mock.calls[0][0] as (
      previous: PolicyRuleResource[],
    ) => PolicyRuleResource[];
    expect(updater([{ id: "res-1", type: "host" }])).toEqual([
      { id: "res-1", type: "host" },
      { id: "res-2", type: "domain" },
    ]);
  });

  it("clears groups and users when adding a non-peer destination resource", async () => {
    const onChange = vi.fn();
    const onSelectedUsersChange = vi.fn();
    const onSelectedResourcesChange = vi.fn();
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[groups[0]]}
        onChange={onChange}
        showResources
        showUsersTab
        selectedUsers={["user-1"]}
        onSelectedUsersChange={onSelectedUsersChange}
        selectedResources={[]}
        onSelectedResourcesChange={onSelectedResourcesChange}
      />,
    );
    await openSelector();
    await openTab("networkDetails.resources");
    fireEvent.click(await screen.findByTestId("vsl-res-1"));

    expect(onChange).toHaveBeenCalledWith([]);
    expect(onSelectedUsersChange).toHaveBeenCalledWith([]);
    expect(onSelectedResourcesChange).toHaveBeenCalledTimes(1);
  });

  it("lets users select whole networks and explains the coverage", async () => {
    const onChange = vi.fn();
    const onSelectedUsersChange = vi.fn();
    const onSelectedNetworksChange = vi.fn();
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[groups[0]]}
        onChange={onChange}
        showUsersTab
        showNetworks
        selectedUsers={["user-1"]}
        onSelectedUsersChange={onSelectedUsersChange}
        selectedNetworks={[]}
        onSelectedNetworksChange={onSelectedNetworksChange}
      />,
    );
    await openSelector();
    await openTab("networks.title");
    expect(screen.getByTestId("networks-target-hint").textContent).toContain(
      "networkTargetHint",
    );
    fireEvent.click(await screen.findByTestId("vsl-net-1"));

    expect(onChange).toHaveBeenCalledWith([]);
    expect(onSelectedUsersChange).toHaveBeenCalledWith([]);
    expect(onSelectedNetworksChange).toHaveBeenCalledTimes(1);
    const updater = onSelectedNetworksChange.mock.calls[0][0] as (
      previous: string[],
    ) => string[];
    expect(updater([])).toEqual(["net-1"]);
  });

  it("allows networks and non-peer resources to stack together", async () => {
    const onSelectedResourcesChange = vi.fn();
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[]}
        onChange={vi.fn()}
        showResources
        showNetworks
        selectedNetworks={["net-1"]}
        onSelectedNetworksChange={vi.fn()}
        selectedResources={[]}
        onSelectedResourcesChange={onSelectedResourcesChange}
      />,
    );
    await openSelector();
    await openTab("networkDetails.resources");
    fireEvent.click(await screen.findByTestId("vsl-res-1"));

    expect(onSelectedResourcesChange).toHaveBeenCalledTimes(1);
  });

  it("shows selected networks and resources as removable badges and collapses overflow", async () => {
    const onSelectedNetworksChange = vi.fn();
    const onSelectedResourcesChange = vi.fn();
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[]}
        onChange={vi.fn()}
        showResources
        showNetworks
        selectedNetworks={["net-1", "net-2"]}
        onSelectedNetworksChange={onSelectedNetworksChange}
        selectedResources={[
          { id: "res-1", type: "host" },
          { id: "res-2", type: "domain" },
        ]}
        onSelectedResourcesChange={onSelectedResourcesChange}
      />,
    );

    // Only the first two targets (networks) are visible before expanding.
    expect(screen.getAllByTestId("network-badge")).toHaveLength(2);
    expect(screen.queryAllByTestId("resource-badge")).toHaveLength(0);
    const collapsed = screen.getByTestId("collapsed-badges");
    expect(collapsed.textContent).toBe("+2");

    fireEvent.click(collapsed);
    expect(screen.getAllByTestId("network-badge")).toHaveLength(2);
    expect(screen.getAllByTestId("resource-badge")).toHaveLength(2);

    fireEvent.click(screen.getAllByTestId("network-badge")[0]);
    expect(onSelectedNetworksChange).toHaveBeenCalledTimes(1);
    const updater = onSelectedNetworksChange.mock.calls[0][0] as (
      previous: string[],
    ) => string[];
    expect(updater(["net-1", "net-2"])).toEqual(["net-2"]);
  });

  it("clears destination networks and non-peer resources when a group is selected", async () => {
    const onChange = vi.fn();
    const onSelectedNetworksChange = vi.fn();
    const onSelectedResourcesChange = vi.fn();
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[]}
        onChange={onChange}
        showNetworks
        selectedNetworks={["net-1"]}
        onSelectedNetworksChange={onSelectedNetworksChange}
        selectedResources={[{ id: "res-1", type: "host" }]}
        onSelectedResourcesChange={onSelectedResourcesChange}
      />,
    );
    await openSelector();
    await openTab("groups.title");
    fireEvent.click(await screen.findByText("Servers"));

    expect(onSelectedNetworksChange).toHaveBeenCalledWith([]);
    expect(onSelectedResourcesChange).toHaveBeenCalledTimes(1);
    const updater = onSelectedResourcesChange.mock.calls[0][0] as (
      previous: PolicyRuleResource[],
    ) => PolicyRuleResource[];
    expect(updater([{ id: "res-1", type: "host" }])).toEqual([]);
  });

  it("hides networks pending deletion from the networks tab", async () => {
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[]}
        onChange={vi.fn()}
        showNetworks
        hiddenNetworkIds={["net-1"]}
        selectedNetworks={[]}
        onSelectedNetworksChange={vi.fn()}
      />,
    );
    await openSelector();
    await openTab("networks.title");
    await waitFor(() =>
      expect(screen.getByTestId("vsl-net-2")).toBeTruthy(),
    );
    expect(screen.queryByTestId("vsl-net-1")).toBeNull();
  });

  it("uses the lucide NetworkIcon for the Networks tab, rows and badges", async () => {
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[]}
        onChange={vi.fn()}
        showNetworks
        selectedNetworks={["net-1"]}
        onSelectedNetworksChange={vi.fn()}
      />,
    );

    const badge = screen.getByTestId("network-badge");
    expect(badge.querySelector("svg.lucide-network")).toBeTruthy();

    await openSelector();
    const tab = await screen.findByText("networks.title");
    expect(
      tab.closest("[role='tab']")?.querySelector("svg.lucide-network"),
    ).toBeTruthy();
    const row = await screen.findByTestId("vsl-net-1");
    expect(row.querySelector("svg.lucide-network")).toBeTruthy();
  });
});
