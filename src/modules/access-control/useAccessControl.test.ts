import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Group } from "@/interfaces/Group";
import type { Policy } from "@/interfaces/Policy";

const mocks = vi.hoisted(() => ({
  post: vi.fn().mockResolvedValue({ id: "pol-created" }),
  updatePolicy: vi.fn(),
  notify: vi.fn(),
}));

vi.mock("@utils/api", () => ({
  default: () => ({ data: [], isLoading: false }),
  useApiCall: () => ({
    post: mocks.post,
    put: vi.fn(),
    del: vi.fn(),
  }),
}));
vi.mock("swr", () => ({ useSWRConfig: () => ({ mutate: vi.fn() }) }));
vi.mock("@components/Notification", () => ({ notify: mocks.notify }));
vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock("@/contexts/PoliciesProvider", () => ({
  usePolicies: () => ({ updatePolicy: mocks.updatePolicy }),
}));
vi.mock("@/modules/groups/useGroupHelper", () => ({
  default: (props?: { initial?: unknown }) => {
    const groups = Array.isArray(props?.initial) ? props.initial : [];
    return [
      groups,
      vi.fn(),
      {
        getGroupsToUpdate: () =>
          (groups as { name?: string }[]).map((group) => ({
            name: group.name,
            promise: () => Promise.resolve(group),
          })),
      },
    ];
  },
}));
vi.mock("@/modules/posture-checks/usePostureCheck", () => ({
  usePostureCheck: () => ({ updateOrCreateAndNotify: vi.fn() }),
}));

const { duplicatePolicy } = await import(
  "@/modules/access-control/policyDuplicate"
);
const { useAccessControl } = await import(
  "@/modules/access-control/useAccessControl"
);

const policyWithUsers: Policy = {
  id: "pol-1",
  name: "Developers to Servers",
  description: "",
  enabled: true,
  source_posture_checks: [],
  rules: [
    {
      name: "Developers to Servers",
      description: "",
      enabled: true,
      action: "accept",
      bidirectional: false,
      protocol: "all",
      ports: [],
      sources: [],
      destinations: [],
      sources_users: ["user-developer"],
      destinations_users: ["user-admin"],
    },
  ],
};

const policyWithoutUsers: Policy = {
  ...policyWithUsers,
  rules: policyWithUsers.rules.map((rule) => {
    const { sources_users, destinations_users, ...rest } = rule;
    return rest;
  }),
};

const sevenUsers = [
  "user-owner",
  "user-admin",
  "user-developer",
  "user-auditor",
  "user-blocked",
  "user-pending",
  "user-invited",
];

const usersOnlyPolicy: Policy = {
  ...policyWithUsers,
  rules: [
    {
      ...policyWithUsers.rules[0],
      sources: [],
      destinations: [],
      sources_users: sevenUsers,
      destinations_users: undefined,
    },
  ],
};

describe("useAccessControl user based sides", () => {
  beforeEach(() => {
    mocks.post.mockClear();
    mocks.updatePolicy.mockClear();
    mocks.notify.mockClear();
  });
  afterEach(cleanup);

  it("pre-selects the users stored on the rule", () => {
    const { result } = renderHook(() =>
      useAccessControl({ policy: policyWithUsers }),
    );

    expect(result.current.sourceUsers).toEqual(["user-developer"]);
    expect(result.current.destinationUsers).toEqual(["user-admin"]);
  });

  it("saving with selected users includes sources_users and destinations_users", async () => {
    const { result } = renderHook(() => useAccessControl());

    act(() => {
      result.current.setSourceUsers(["user-developer"]);
      result.current.setDestinationUsers(["user-admin"]);
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(mocks.post).toHaveBeenCalledTimes(1);
    const payload = mocks.post.mock.calls[0][0] as Policy;
    expect(payload.rules[0].sources_users).toEqual(["user-developer"]);
    expect(payload.rules[0].destinations_users).toEqual(["user-admin"]);
  });

  it("swaps user sides for an outbound rule", async () => {
    const { result } = renderHook(() => useAccessControl());

    act(() => {
      result.current.setDirection("out");
      result.current.setSourceUsers(["user-developer"]);
      result.current.setDestinationUsers(["user-admin"]);
    });

    await act(async () => {
      await result.current.submit();
    });

    const payload = mocks.post.mock.calls[0][0] as Policy;
    expect(payload.rules[0].sources_users).toEqual(["user-admin"]);
    expect(payload.rules[0].destinations_users).toEqual(["user-developer"]);
  });

  it("clears stored users on update when the selection is emptied", async () => {
    const { result } = renderHook(() =>
      useAccessControl({ policy: policyWithUsers }),
    );

    act(() => {
      result.current.setSourceUsers([]);
      result.current.setDestinationUsers([]);
    });

    await act(async () => {
      await result.current.submit();
    });

    const [, payload] = mocks.updatePolicy.mock.calls[0] as [Policy, Policy];
    expect(payload.rules[0].sources_users).toEqual([]);
    expect(payload.rules[0].destinations_users).toEqual([]);
  });

  it("keeps today's payload for servers without the user fields", async () => {
    const { result } = renderHook(() =>
      useAccessControl({ policy: policyWithoutUsers }),
    );

    await act(async () => {
      await result.current.submit();
    });

    const [, payload] = mocks.updatePolicy.mock.calls[0] as [Policy, Policy];
    expect(payload.rules[0]).not.toHaveProperty("sources_users");
    expect(payload.rules[0]).not.toHaveProperty("destinations_users");
  });

  it("does not expand a users-only rule into groups or extra users", async () => {
    const { result } = renderHook(() =>
      useAccessControl({ policy: usersOnlyPolicy }),
    );

    // Opening the editor keeps exactly the stored users and no groups.
    expect(result.current.sourceGroups).toEqual([]);
    expect(result.current.sourceUsers).toEqual(sevenUsers);

    await act(async () => {
      await result.current.submit();
    });

    const [, payload] = mocks.updatePolicy.mock.calls[0] as [Policy, Policy];
    expect(payload.rules[0].sources).toEqual([]);
    expect(payload.rules[0].sources_users).toEqual(sevenUsers);
    expect(payload.rules[0].destinations_users).toEqual([]);
  });

  it("keeps groups, users and a peer resource together on the same side", async () => {
    const sourceGroup = { id: "grp-devs", name: "Developers" } as Group;
    const destinationGroup = { id: "grp-servers", name: "Servers" } as Group;
    const { result } = renderHook(() =>
      useAccessControl({
        policy: {
          ...policyWithUsers,
          rules: [
            {
              ...policyWithUsers.rules[0],
              sources: [sourceGroup],
              destinations: [destinationGroup],
              sources_users: ["user-developer"],
              destinations_users: ["user-admin"],
              sourceResource: { id: "peer-1", type: "peer" },
              destinationResource: { id: "peer-2", type: "peer" },
            },
          ],
        },
      }),
    );

    const draft = result.current.getPolicyData();
    expect(draft.rules[0].sources).toEqual([sourceGroup]);
    expect(draft.rules[0].destinations).toEqual([destinationGroup]);
    expect(draft.rules[0].sourceResource).toEqual({
      id: "peer-1",
      type: "peer",
    });
    expect(draft.rules[0].destinations_users).toEqual(["user-admin"]);

    await act(async () => {
      await result.current.submit();
    });

    const [, payload] = mocks.updatePolicy.mock.calls[0] as [Policy, Policy];
    expect(payload.rules[0].sources).toEqual(["grp-devs"]);
    expect(payload.rules[0].destinations).toEqual(["grp-servers"]);
    expect(payload.rules[0].sources_users).toEqual(["user-developer"]);
    expect(payload.rules[0].sourceResource).toEqual({
      id: "peer-1",
      type: "peer",
    });
    expect(payload.rules[0].destinationResource).toEqual({
      id: "peer-2",
      type: "peer",
    });
  });

  it("pre-fills users on a duplicated policy and saves them on create", async () => {
    const duplicate = duplicatePolicy(policyWithUsers, []);
    const { result } = renderHook(() =>
      useAccessControl({ policy: duplicate }),
    );

    expect(result.current.sourceUsers).toEqual(["user-developer"]);
    expect(result.current.destinationUsers).toEqual(["user-admin"]);

    await act(async () => {
      await result.current.submit();
    });

    expect(mocks.updatePolicy).not.toHaveBeenCalled();
    const payload = mocks.post.mock.calls[0][0] as Policy;
    expect(payload.rules[0].sources_users).toEqual(["user-developer"]);
    expect(payload.rules[0].destinations_users).toEqual(["user-admin"]);
  });

  it("does not send user fields for a netbird-ssh rule", async () => {
    const { result } = renderHook(() => useAccessControl());

    act(() => {
      result.current.setProtocol("netbird-ssh");
      result.current.setSourceUsers(["user-developer"]);
      result.current.setDestinationUsers(["user-admin"]);
      result.current.setSourceGroups([
        { id: "grp-devs", name: "Developers" } as Group,
      ]);
      result.current.setDestinationGroups([
        { id: "grp-servers", name: "Servers" } as Group,
      ]);
    });

    await act(async () => {
      await result.current.submit();
    });

    const payload = mocks.post.mock.calls[0][0] as Policy;
    expect(payload.rules[0]).not.toHaveProperty("sources_users");
    expect(payload.rules[0]).not.toHaveProperty("destinations_users");
  });
});
