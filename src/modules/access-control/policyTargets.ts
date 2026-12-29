import { PolicyRule, PolicyRuleResource } from "@/interfaces/Policy";

export const isPeerRuleResource = (
  resource?: PolicyRuleResource,
): boolean => resource?.type === "peer";

// CLOINK: policy-network-dest — reads a rule's destination resources from both
// the new list and the legacy single `destinationResource` field, deduped by
// resource id, so old policies render and round-trip without losing targets.
export const getRuleDestinationResources = (
  rule?: PolicyRule,
): PolicyRuleResource[] => {
  if (!rule) return [];
  const resources: PolicyRuleResource[] = [];
  const seen = new Set<string>();
  const add = (resource?: PolicyRuleResource) => {
    if (!resource?.id || seen.has(resource.id)) return;
    seen.add(resource.id);
    resources.push(resource);
  };
  (rule.destination_resources ?? []).forEach(add);
  add(rule.destinationResource);
  return resources;
};

export const getRuleDestinationNetworks = (rule?: PolicyRule): string[] => {
  if (!rule) return [];
  return Array.from(
    new Set((rule.destination_networks ?? []).filter(Boolean)),
  );
};

// A non-peer network/resource target is exclusive with destination groups and
// destination users, matching the legacy single-resource rule.
export const hasNonPeerDestinationTarget = (rule?: PolicyRule): boolean => {
  if (!rule) return false;
  if (getRuleDestinationNetworks(rule).length > 0) return true;
  return getRuleDestinationResources(rule).some(
    (resource) => resource.type !== "peer",
  );
};

export const hasRuleDestinationTargets = (rule?: PolicyRule): boolean =>
  getRuleDestinationNetworks(rule).length > 0 ||
  getRuleDestinationResources(rule).length > 0;

export const getRuleDestinationTargetCount = (rule?: PolicyRule): number =>
  getRuleDestinationNetworks(rule).length +
  getRuleDestinationResources(rule).length;

export const mergePolicyRuleResources = (
  ...lists: (PolicyRuleResource[] | undefined)[]
): PolicyRuleResource[] => {
  const resources: PolicyRuleResource[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    for (const resource of list ?? []) {
      if (!resource?.id || seen.has(resource.id)) continue;
      seen.add(resource.id);
      resources.push(resource);
    }
  }
  return resources;
};
