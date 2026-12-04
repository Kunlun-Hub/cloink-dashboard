import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Peer } from "@/interfaces/Peer";
import ResourceBadge from "@/components/ui/ResourceBadge";

vi.mock("@/modules/peers/PeerOSCell", () => ({ OSLogo: () => null }));

const peer = {
  id: "peer-1",
  name: "macbook",
  ip: "100.64.0.2",
  os: "darwin",
  user_id: "user-1",
  user: { id: "user-1", name: "王小明", email: "wang@example.com" },
} as Peer;

afterEach(cleanup);

describe("ResourceBadge peer owner", () => {
  it("shows the owner name in policy resource badges", () => {
    render(<ResourceBadge peer={peer} />);

    expect(screen.getByText("macbook")).toBeTruthy();
    expect(screen.getByText("王小明")).toBeTruthy();
  });
});
