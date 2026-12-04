import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Peer } from "@/interfaces/Peer";

vi.mock("@/contexts/UsersProvider", () => ({
  useUsers: () => ({
    users: [
      {
        id: "user-1",
        name: "王小明",
        email: "wang@example.com",
        idp_id: "idp-1",
      },
    ],
  }),
}));

vi.mock("@utils/api", () => ({
  default: () => ({
    data: [
      {
        id: "idp-1",
        type: "wechatwork",
        name: "企业微信",
      },
    ],
  }),
}));

const { PeerOwnerCell } = await import("@/modules/peers/PeerOwnerCell");

afterEach(cleanup);

describe("PeerOwnerCell", () => {
  it("shows the avatar, owner name, email and identity provider", () => {
    render(<PeerOwnerCell peer={{ user_id: "user-1" } as Peer} />);

    expect(screen.getByText("王小明")).toBeTruthy();
    expect(screen.getByText("wang@example.com")).toBeTruthy();
    expect(screen.getByTitle("企业微信")).toBeTruthy();
  });
});
