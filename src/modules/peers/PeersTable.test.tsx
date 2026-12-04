import { TooltipProvider } from "@radix-ui/react-tooltip";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Peer } from "@/interfaces/Peer";

vi.mock("next/navigation", () => ({ usePathname: () => "/peers" }));
vi.mock("swr", () => ({ useSWRConfig: () => ({ mutate: vi.fn() }) }));
vi.mock("@utils/api", () => ({
  default: () => ({ data: [] }),
  useApiCall: () => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
  }),
}));
vi.mock("@/cloud/edr/useBypass", () => ({
  useBypassedPeers: () => ({
    bypassedPeerIds: new Set<string>(),
    isBypassed: () => false,
  }),
}));
vi.mock("@/modules/integrations/edr/useIntegrations", () => ({
  useIntegrations: () => ({ isAnyIntegrationEnabled: false }),
}));
vi.mock("@/contexts/PermissionsProvider", () => ({
  usePermissions: () => ({
    permission: {
      peers: { read: true, update: false },
      groups: { read: false },
    },
  }),
}));
vi.mock("@/contexts/UsersProvider", () => ({
  useUsers: () => ({ users: [] }),
  useLoggedInUser: () => ({ isUser: false, isOwnerOrAdmin: true }),
}));
vi.mock("@/contexts/PeerProvider", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/modules/peers/PeerMultiSelect", () => ({
  PeerMultiSelect: () => null,
}));
vi.mock("@/modules/peers/PeerNameCell", () => ({
  default: ({ peer }: { peer: Peer }) => <span>{peer.name}</span>,
}));
vi.mock("@/modules/peers/PeerAddressCell", () => ({ default: () => null }));
vi.mock("@/modules/peers/PeerLastSeenCell", () => ({ default: () => null }));
vi.mock("@/modules/peers/PeerVersionCell", () => ({ default: () => null }));
vi.mock("@/modules/peers/PeerActionCell", () => ({ default: () => null }));
vi.mock("@/modules/peers/PeerGroupCell", () => ({ default: () => null }));
vi.mock("@/modules/peers/PeerOSCell", () => ({ PeerOSCell: () => null }));
vi.mock("@components/ui/AddPeerDropdown", () => ({ default: () => null }));
vi.mock("@components/NoPeersGettingStarted", () => ({
  NoPeersGettingStarted: () => null,
}));

const { default: PeersTable } = await import("@/modules/peers/PeersTable");

vi.stubGlobal(
  "ResizeObserver",
  class ResizeObserver {
    observe() {}
    disconnect() {}
  },
);

const renderTable = () =>
  render(
    <TooltipProvider>
      <PeersTable peers={peers} isLoading={false} />
    </TooltipProvider>,
  );

const peers = [
  {
    id: "peer-1",
    name: "macbook",
    ip: "100.64.0.2",
    connected: true,
    os: "darwin",
    user_id: "user-1",
    user: { id: "user-1", name: "王小明", email: "wang@example.com" },
  },
  {
    id: "peer-2",
    name: "thinkpad",
    ip: "100.64.0.3",
    connected: true,
    os: "windows",
    user_id: "user-2",
    user: { id: "user-2", name: "Ada Lovelace", email: "ada@example.com" },
  },
] as Peer[];

const search = async (query: string) => {
  const input = screen.getByTestId("table-search-input");
  fireEvent.change(input, { target: { value: query } });
  act(() => vi.advanceTimersByTime(1000));
  await waitFor(() => expect((input as HTMLInputElement).value).toBe(query));
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PeersTable user name", () => {
  it("shows a dedicated user name column", async () => {
    renderTable();

    expect(await screen.findByText("macbook")).toBeTruthy();
    expect(screen.getByText("User Name")).toBeTruthy();
    expect(screen.getByText("王小明")).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("wang@example.com")).toBeTruthy();
    expect(screen.getByText("ada@example.com")).toBeTruthy();
    expect(
      document.querySelectorAll(
        '[data-testid="peer-owner-cell"] .initials-avatar',
      ),
    ).toHaveLength(2);
  });

  it("finds a device by its Chinese owner name", async () => {
    renderTable();
    expect(await screen.findByText("macbook")).toBeTruthy();

    await search("王小明");

    expect(screen.getByText("macbook")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("thinkpad")).toBeNull());
  });

  it("still finds a device by its owner email", async () => {
    renderTable();
    expect(await screen.findByText("macbook")).toBeTruthy();

    await search("ada@example.com");

    expect(await screen.findByText("thinkpad")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("macbook")).toBeNull());
  });
});
