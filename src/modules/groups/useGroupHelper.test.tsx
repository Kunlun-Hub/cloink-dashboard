import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Group } from "@/interfaces/Group";

const mocks = vi.hoisted(() => ({
  groups: Array.from(
    { length: 7 },
    (_, index) =>
      ({
        id: `group-${index + 1}`,
        name: `Group ${index + 1}`,
        peers_count: index,
      }) as Group,
  ),
}));

vi.mock("@utils/api", () => ({
  useApiCall: () => ({ put: vi.fn(), post: vi.fn() }),
}));
vi.mock("swr", () => ({ useSWRConfig: () => ({ mutate: vi.fn() }) }));
vi.mock("@/contexts/GroupsProvider", () => ({
  useGroups: () => ({ groups: mocks.groups }),
}));
vi.mock("@/contexts/PeerProvider", () => ({
  usePeerGroups: () => ({ peerGroups: [] }),
}));

const { default: useGroupHelper } = await import(
  "@/modules/groups/useGroupHelper"
);

afterEach(cleanup);

describe("useGroupHelper initial selection", () => {
  it("starts empty when a users-only rule has no source groups", () => {
    const { result } = renderHook(() => useGroupHelper({ initial: [] }));

    expect(result.current[0]).toEqual([]);
  });

  it("treats a null sources field as empty", () => {
    const { result } = renderHook(() =>
      useGroupHelper({ initial: null as unknown as Group[] }),
    );

    expect(result.current[0]).toEqual([]);
  });

  it("keeps only the group ids stored on the rule", () => {
    const { result } = renderHook(() =>
      useGroupHelper({ initial: ["group-2", "group-5"] }),
    );

    expect(result.current[0].map((group) => group.id)).toEqual([
      "group-2",
      "group-5",
    ]);
  });
});
