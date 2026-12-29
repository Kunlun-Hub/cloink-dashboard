import { describe, expect, it } from "vitest";
import type { PolicyRule } from "@/interfaces/Policy";
import {
  getRuleDestinationNetworks,
  getRuleDestinationResources,
  hasNonPeerDestinationTarget,
  mergePolicyRuleResources,
} from "@/modules/access-control/policyTargets";

const rule = (over: Partial<PolicyRule> = {}): PolicyRule => ({
  name: "P",
  description: "",
  enabled: true,
  sources: [],
  destinations: [],
  bidirectional: false,
  action: "accept",
  protocol: "all",
  ports: [],
  ...over,
});

describe("policy destination targets", () => {
  it("merges legacy destinationResource and destination_resources without duplicates", () => {
    const resources = getRuleDestinationResources(
      rule({
        destinationResource: { id: "r1", type: "host" },
        destination_resources: [
          { id: "r1", type: "host" },
          { id: "r2", type: "subnet" },
        ],
      }),
    );
    expect(resources.map((r) => r.id)).toEqual(["r1", "r2"]);
  });

  it("returns destination network ids deduped", () => {
    expect(
      getRuleDestinationNetworks(
        rule({ destination_networks: ["n1", "n1", "n2"] }),
      ),
    ).toEqual(["n1", "n2"]);
  });

  it("treats non-peer resources and networks as exclusive with groups/users", () => {
    expect(hasNonPeerDestinationTarget(rule())).toBe(false);
    expect(
      hasNonPeerDestinationTarget(
        rule({ destinationResource: { id: "peer-1", type: "peer" } }),
      ),
    ).toBe(false);
    expect(
      hasNonPeerDestinationTarget(
        rule({ destination_resources: [{ id: "host-1", type: "host" }] }),
      ),
    ).toBe(true);
    expect(
      hasNonPeerDestinationTarget(rule({ destination_networks: ["net-1"] })),
    ).toBe(true);
  });

  it("merges resource lists by id", () => {
    expect(
      mergePolicyRuleResources(
        [{ id: "r1", type: "host" }],
        [{ id: "r1", type: "host" }, { id: "r2", type: "domain" }],
      ),
    ).toEqual([
      { id: "r1", type: "host" },
      { id: "r2", type: "domain" },
    ]);
  });
});
