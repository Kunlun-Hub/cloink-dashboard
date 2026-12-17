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
import type { Peer } from "@/interfaces/Peer";
import type { User } from "@/interfaces/User";

const users = [
  {
    id: "user-1",
    name: "Dana Developer",
    email: "dana@example.com",
    auto_groups: [],
    is_service_user: false,
  },
  {
    id: "user-2",
    name: "Adam Admin",
    email: "adam@example.com",
    auto_groups: [],
    is_service_user: false,
  },
  {
    id: "user-service",
    name: "CI Pipeline",
    email: "",
    auto_groups: [],
    is_service_user: true,
  },
] as unknown as User[];

const groups = [
  { id: "group-1", name: "Developers", peers_count: 1 },
  { id: "group-2", name: "Servers", peers_count: 1 },
] as Group[];

const peers = [
  {
    id: "peer-1",
    name: "laptop-1",
    ip: "100.64.0.1",
    os: "Linux",
  },
] as Peer[];

vi.mock("@utils/api", () => ({
  default: (url: string) => ({
    data: url === "/peers" ? peers : [],
    isLoading: false,
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/contexts/PermissionsProvider", () => ({
  usePermissions: () => ({ permission: { networks: { read: true } } }),
}));
vi.mock("@/contexts/UsersProvider", () => ({
  useUsers: () => ({ users, isLoading: false }),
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
  vi.stubGlobal("IntersectionObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  });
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

const setup = (overrides: Partial<Parameters<typeof PeerGroupSelector>[0]> = {}) => {
  const onChange = vi.fn();
  const onResourceChange = vi.fn();
  const onSelectedUsersChange = vi.fn();
  const utils = render(
    <PeerGroupSelector
      data-testid={"selector"}
      values={[groups[0]]}
      onChange={onChange}
      showUsersTab
      showPeers
      showResources={false}
      selectedUsers={[]}
      onSelectedUsersChange={onSelectedUsersChange}
      resource={undefined}
      onResourceChange={onResourceChange}
      {...overrides}
    />,
  );
  return { ...utils, onChange, onResourceChange, onSelectedUsersChange };
};

const openSelector = async () => {
  fireEvent.click(screen.getByTestId("selector"));
  await waitFor(() =>
    expect(screen.getByTestId("selector-search")).toBeTruthy(),
  );
};

const openUsersTab = async () => {
  const tab = await screen.findByText("users.title");
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
  await waitFor(() => expect(screen.getByText("Dana Developer")).toBeTruthy());
};

describe("PeerGroupSelector users tab and three-way union", () => {
  it("lists selectable users without service users and toggles them without touching groups or resource", async () => {
    const { onChange, onResourceChange, onSelectedUsersChange } = setup({
      resource: { id: "peer-1", type: "peer" },
    });

    await openSelector();
    await openUsersTab();

    expect(screen.queryByText("CI Pipeline")).toBeNull();
    fireEvent.click(screen.getByText("Dana Developer"));

    expect(onSelectedUsersChange).toHaveBeenCalledTimes(1);
    const updater = onSelectedUsersChange.mock.calls[0][0] as (
      users: string[],
    ) => string[];
    expect(updater([])).toEqual(["user-1"]);
    expect(onChange).not.toHaveBeenCalled();
    expect(onResourceChange).not.toHaveBeenCalled();
  });

  it("keeps a peer resource and selected users when a group is selected", async () => {
    const { onChange, onResourceChange, onSelectedUsersChange } = setup({
      values: [],
      resource: { id: "peer-1", type: "peer" },
      selectedUsers: ["user-1"],
    });

    await openSelector();
    const groupsTab = await screen.findByText("groups.title");
    fireEvent.mouseDown(groupsTab);
    fireEvent.click(groupsTab);
    fireEvent.click(await screen.findByText("Servers"));

    expect(onChange).toHaveBeenCalledTimes(1);
    const updater = onChange.mock.calls[0][0] as (g: Group[]) => Group[];
    expect(updater([]).map((g) => g.id)).toEqual(["group-2"]);
    expect(onResourceChange).not.toHaveBeenCalled();
    expect(onSelectedUsersChange).not.toHaveBeenCalled();
  });

  it("keeps groups and users when a peer device is selected", async () => {
    const { onChange, onResourceChange, onSelectedUsersChange } = setup({
      selectedUsers: ["user-1"],
    });

    await openSelector();
    const tab = await screen.findByText("peers.title");
    fireEvent.mouseDown(tab);
    fireEvent.click(tab);
    const peerOption = await screen.findByText("laptop-1");
    fireEvent.click(screen.getByTestId("vsl-peer-1"));

    expect(onResourceChange).toHaveBeenCalledWith({
      id: "peer-1",
      type: "peer",
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(onSelectedUsersChange).not.toHaveBeenCalled();
  });

  it("removes a peer badge without clearing groups or users", async () => {
    const { onChange, onResourceChange, onSelectedUsersChange } = setup({
      selectedUsers: ["user-1"],
      resource: { id: "peer-1", type: "peer" },
    });

    const resourceBadge = screen.getByTestId("resource-badge");
    fireEvent.click(resourceBadge);

    expect(onResourceChange).toHaveBeenCalledWith(undefined);
    expect(onChange).not.toHaveBeenCalled();
    expect(onSelectedUsersChange).not.toHaveBeenCalled();
  });

  it("shows selected users as removable badges next to group and resource badges", async () => {
    const onSelectedUsersChange = vi.fn();
    render(
      <PeerGroupSelector
        data-testid={"selector"}
        values={[groups[0]]}
        onChange={vi.fn()}
        showUsersTab
        selectedUsers={["user-1"]}
        onSelectedUsersChange={onSelectedUsersChange}
        resource={{ id: "peer-1", type: "peer" }}
        onResourceChange={vi.fn()}
      />,
    );

    expect(screen.getByTestId("resource-badge")).toBeTruthy();
    expect(screen.getByTestId("group-badge")).toBeTruthy();
    const userBadge = screen.getByTestId("user-badge");
    expect(userBadge.textContent).toContain("Dana Developer");

    fireEvent.click(userBadge);
    expect(onSelectedUsersChange).toHaveBeenCalledTimes(1);
    const updater = onSelectedUsersChange.mock.calls[0][0] as (
      users: string[],
    ) => string[];
    expect(updater(["user-1", "user-2"])).toEqual(["user-2"]);
  });
});
