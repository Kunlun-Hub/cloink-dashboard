import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TrafficEvent } from "@/cloud/traffic-events/interfaces/TrafficEvent";
import { TrafficEventsReporterCell } from "@/cloud/traffic-events/table/TrafficEventsReporterCell";
import { PeerContext } from "@/contexts/PeersProvider";
import type { Peer } from "@/interfaces/Peer";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

const reporter = {
  id: "peer-1",
  name: "macbook",
  connected: true,
  user_id: "user-1",
  user: { id: "user-1", name: "王小明", email: "wang@example.com" },
} as Peer;

const event = {
  reporter_id: reporter.id,
  source: { id: "source-1" },
  destination: { id: "destination-1" },
  user: { email: "wang@example.com" },
} as TrafficEvent;

afterEach(cleanup);

describe("TrafficEventsReporterCell owner", () => {
  it("shows the reporter's user name and email", () => {
    render(
      <PeerContext.Provider
        value={{ peers: [reporter], isLoading: false } as never}
      >
        <TrafficEventsReporterCell event={event} />
      </PeerContext.Provider>,
    );

    expect(screen.getByText("macbook")).toBeTruthy();
    expect(screen.getByText("王小明 · wang@example.com")).toBeTruthy();
  });
});
