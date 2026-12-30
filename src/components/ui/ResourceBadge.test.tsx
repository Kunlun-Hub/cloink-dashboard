import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ResourceBadge from "@/components/ui/ResourceBadge";
import type { Peer } from "@/interfaces/Peer";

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

describe("ResourceBadge network target", () => {
  it("uses the lucide NetworkIcon for a network destination badge", () => {
    const { container } = render(
      <ResourceBadge network={{ id: "net-1", name: "研發訪問" }} showX />,
    );

    expect(screen.getByTestId("network-badge").textContent).toContain(
      "研發訪問",
    );
    expect(container.querySelector("svg.lucide-network")).toBeTruthy();
  });
});
