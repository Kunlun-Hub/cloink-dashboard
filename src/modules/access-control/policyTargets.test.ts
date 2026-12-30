import { describe, expect, it } from "vitest";
import type { PolicyRule } from "@/interfaces/Policy";
import {
  getRuleDestinationNetworks,
  getRuleDestinationResources,
  hasNonPeerDestinationTarget,
  isPlaceholderResourceTarget,
  mergePolicyRuleResources,
  NEW_RESOURCE_PLACEHOLDER_ID,
  remapCreatedResourceTargets,
  stripPolicyTargets,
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

describe("new resource placeholder remapping", () => {
  const resource = {
    id: "res-created",
    name: "Renamed Resource",
    address: "10.0.0.5",
    type: "host" as const,
  };

  it("remaps the stable placeholder even after the resource was renamed", () => {
    expect(
      isPlaceholderResourceTarget(
        { id: NEW_RESOURCE_PLACEHOLDER_ID, type: "host" },
        resource,
      ),
    ).toBe(true);
    expect(
      remapCreatedResourceTargets(
        [
          { id: NEW_RESOURCE_PLACEHOLDER_ID, type: "host" },
          { id: "other-resource", type: "subnet" },
        ],
        resource,
      ),
    ).toEqual([
      { id: "res-created", type: "host" },
      { id: "other-resource", type: "subnet" },
    ]);
  });

  it("still remaps legacy name/address placeholders", () => {
    expect(
      remapCreatedResourceTargets(
        [{ id: "10.0.0.5", type: "host" }],
        { ...resource, name: "Renamed Again" },
      ),
    ).toEqual([{ id: "res-created", type: "host" }]);
    expect(
      remapCreatedResourceTargets(
        [{ id: "10.0.0.5", type: "host" }],
        { ...resource, name: "Other", address: "10.0.0.5/32" },
      ),
    ).toEqual([{ id: "res-created", type: "host" }]);
  });
});

describe("stripPolicyTargets", () => {
  it("removes a deleted network id from destination_networks", () => {
    const policy = {
      id: "p1",
      name: "P",
      description: "",
      enabled: true,
      source_posture_checks: [],
      rules: [
        rule({
          sources: [{ id: "g1", name: "G" }],
          destination_networks: ["net-1", "net-2"],
        }),
      ],
    };
    const stripped = stripPolicyTargets(policy, { networkIds: ["net-1"] });
    expect(stripped.rules[0].destination_networks).toEqual(["net-2"]);
  });

  it("removes deleted resources from all destination target fields", () => {
    const policy = {
      id: "p1",
      name: "P",
      description: "",
      enabled: true,
      source_posture_checks: [],
      rules: [
        rule({
          destinationResource: { id: "r1", type: "host" },
          destination_resources: [
            { id: "r1", type: "host" },
            { id: "r2", type: "domain" },
          ],
        }),
      ],
    };
    const stripped = stripPolicyTargets(policy, { resourceIds: ["r1"] });
    expect(stripped.rules[0].destinationResource).toBeUndefined();
    expect(stripped.rules[0].destination_resources).toEqual([
      { id: "r2", type: "domain" },
    ]);
  });

  it("returns the same policy when nothing matches", () => {
    const policy = {
      id: "p1",
      name: "P",
      description: "",
      enabled: true,
      source_posture_checks: [],
      rules: [rule({ destination_networks: ["net-1"] })],
    };
    expect(
      stripPolicyTargets(policy, { networkIds: ["other"] }),
    ).toBe(policy);
  });
});
