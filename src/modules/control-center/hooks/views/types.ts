import { Edge, Node } from "@xyflow/react";
import { Network, NetworkResource } from "@/interfaces/Network";
import { Peer } from "@/interfaces/Peer";
import { Policy, PolicyRuleResource } from "@/interfaces/Policy";
import {
  getRuleDestinationNetworks,
  getRuleDestinationResources,
} from "@/modules/access-control/policyTargets";

export interface ViewResult {
  updatedNodes: Node[];
  updatedEdges: Edge[];
}

export function addDestinationResourceNodes(
  policy: Policy,
  nodes: Node[],
  edges: Edge[],
  // A failed /peers request resolves to undefined; the view degrades to
  // resource lookups instead of crashing.
  peers: Peer[] | undefined,
  networkResources: NetworkResource[],
  networks?: Network[],
) {
  const rule = policy?.rules?.[0];
  const destinationPolicyResources = getRuleDestinationResources(rule);
  const enabled = policy.enabled;

  if (
    destinationPolicyResources.length === 0 &&
    getRuleDestinationNetworks(rule).length === 0
  )
    return;

  // CLOINK: policy-network-dest — explicit resource targets plus the enabled
  // resources of any whole-network target. Explicit targets keep their type.
  const targets: PolicyRuleResource[] = [...destinationPolicyResources];
  const seen = new Set(targets.map((target) => target.id));
  const destinationNetworkIds = new Set(getRuleDestinationNetworks(rule));
  (networks ?? [])
    .filter((network) => !!network.id && destinationNetworkIds.has(network.id))
    .forEach((network) => {
      (network.resources ?? []).forEach((resourceId) => {
        if (seen.has(resourceId)) return;
        const resource = networkResources.find((r) => r.id === resourceId);
        if (!resource || resource.enabled === false) return;
        seen.add(resourceId);
        targets.push({ id: resourceId, type: resource.type });
      });
    });

  targets.forEach((target) => {
    const type = target.type;
    const peer = peers?.find((p) => p.id === target.id);
    const resource = networkResources.find((r) => r.id === target.id);
    const nodeId = `destination-resource-${target.id}`;
    const nodeExists = nodes.some((n) => n.id === nodeId);

    if (!nodeExists) {
      if (type === "peer" && peer) {
        nodes.push({
          id: nodeId,
          type: "destinationResourceNode",
          data: { peer, enabled, standalone: true },
          position: { x: 0, y: 0 },
        });
      } else if (type !== "peer" && resource) {
        // Without the network ref the card shows no network at all.
        const net = networks?.find((n) => n.resources?.includes(resource.id));
        nodes.push({
          id: nodeId,
          type: "destinationResourceNode",
          // standalone selects the card look, not the transparent DeviceCard.
          data: {
            resource,
            enabled,
            standalone: true,
            ...(net?.id
              ? { draftNetwork: { networkId: net.id, name: net.name } }
              : {}),
          },
          position: { x: 0, y: 0 },
        });
      }
    } else {
      nodes.forEach((n) => {
        if (n.id === nodeId) {
          n.data = { ...n.data, enabled };
        }
      });
    }

    const edgeId = `policy-dest-resource-${policy.id}-${nodeId}`;
    const edgeExists = edges.some((e) => e.id === edgeId);
    if (!edgeExists && nodes.some((n) => n.id === nodeId)) {
      edges.push({
        id: edgeId,
        source: `policy-${policy.id}`,
        target: nodeId,
        type: "smart",
        data: { enabled, policy },
      });
    }
  });
}
