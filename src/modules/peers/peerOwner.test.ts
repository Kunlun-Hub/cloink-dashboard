import { describe, expect, it } from "vitest";
import type { Peer } from "@/interfaces/Peer";
import type { User } from "@/interfaces/User";
import {
  findPeerOwner,
  getPeerOwnerLabel,
  getPeerOwnerSearchText,
  withPeerOwner,
} from "@/modules/peers/peerOwner";

const owner = {
  id: "user-1",
  name: "王小明",
  email: "wang@example.com",
} as User;

const peer = {
  id: "peer-1",
  name: "macbook",
  ip: "100.64.0.2",
  user_id: owner.id,
} as Peer;

describe("peerOwner", () => {
  it("resolves the owner returned by the users endpoint", () => {
    expect(findPeerOwner(peer, [owner])).toEqual(owner);
    expect(withPeerOwner(peer, [owner])).toMatchObject({ user: owner });
  });

  it("fills missing owner fields from the users list", () => {
    const partialPeer = {
      ...peer,
      user: { id: owner.id, name: owner.name },
    } as Peer;

    expect(withPeerOwner(partialPeer, [owner]).user).toMatchObject({
      name: owner.name,
      email: owner.email,
    });
  });

  it("prefers a name, then email, then the user id", () => {
    expect(getPeerOwnerLabel({ ...peer, user: owner })).toBe("王小明");
    expect(
      getPeerOwnerLabel({
        ...peer,
        user: { ...owner, name: "" },
      }),
    ).toBe("wang@example.com");
    expect(getPeerOwnerLabel(peer)).toBe(owner.id);
  });

  it("makes the Chinese name searchable alongside email and user id", () => {
    const enriched = withPeerOwner(peer, [owner]);
    expect(getPeerOwnerSearchText(enriched)).toContain("王小明");
    expect(getPeerOwnerSearchText(enriched)).toContain("wang@example.com");
    expect(getPeerOwnerSearchText(enriched)).toContain(owner.id);
  });
});
