import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Peer } from "@/interfaces/Peer";
import { DeviceCard } from "@/modules/control-center/nodes/DeviceCard";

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

describe("control-center DeviceCard owner", () => {
  it("shows the owner name beneath the device", () => {
    render(<DeviceCard device={peer} />);

    expect(screen.getByText("macbook")).toBeTruthy();
    expect(screen.getByText("100.64.0.2")).toBeTruthy();
    expect(screen.getByTestId("peer-owner-name").textContent).toBe("王小明");
  });

  it("does not add an empty owner row for a server without a user", () => {
    render(<DeviceCard device={{ ...peer, user_id: undefined, user: undefined }} />);

    expect(screen.queryByTestId("peer-owner-name")).toBeNull();
  });
});
