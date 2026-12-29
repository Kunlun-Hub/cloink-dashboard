import { normalizeHostCIDR } from "@utils/ip";
import { Policy, PolicyRule, PolicyRuleResource } from "@/interfaces/Policy";

// CLOINK: policy-network-dest — stable placeholder used while a new network
// resource has no API id yet (its name/address can still change before save).
export const NEW_RESOURCE_PLACEHOLDER_ID = "__pending_resource__";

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

export const isPlaceholderResourceTarget = (
  target: PolicyRuleResource,
  resource: {
    id: string;
    name?: string;
    address?: string;
  },
): boolean =>
  target.id === NEW_RESOURCE_PLACEHOLDER_ID ||
  target.id === resource.name ||
  target.id === resource.address ||
  (!!resource.address && normalizeHostCIDR(target.id) === resource.address);

export const remapCreatedResourceTargets = <
  T extends PolicyRuleResource,
>(
  targets: T[],
  resource: {
    id: string;
    name?: string;
    address?: string;
    type?: PolicyRuleResource["type"];
  },
): PolicyRuleResource[] =>
  targets.map((target) =>
    isPlaceholderResourceTarget(target, resource)
      ? { id: resource.id, type: resource.type ?? target.type }
      : target,
  );

// Removes deleted network/resource references from every rule of a policy.
// Returns the same policy object when nothing matched so callers can skip it.
export const stripPolicyTargets = (
  policy: Policy,
  strip: { networkIds?: string[]; resourceIds?: string[] },
): Policy => {
  const networkIds = new Set(strip.networkIds ?? []);
  const resourceIds = new Set(strip.resourceIds ?? []);
  if (networkIds.size === 0 && resourceIds.size === 0) return policy;

  let changed = false;
  const rules = policy.rules?.map((rule) => {
    let next = rule;
    let ruleChanged = false;

    if (
      networkIds.size > 0 &&
      (rule.destination_networks ?? []).some((id) => networkIds.has(id))
    ) {
      ruleChanged = true;
      next = {
        ...next,
        destination_networks: (rule.destination_networks ?? []).filter(
          (id) => !networkIds.has(id),
        ),
      };
    }

    const sourceHit =
      !!rule.sourceResource && resourceIds.has(rule.sourceResource.id);
    const legacyDestHit =
      !!rule.destinationResource && resourceIds.has(rule.destinationResource.id);
    const listDestHit =
      rule.destination_resources?.some((target) =>
        resourceIds.has(target.id),
      ) ?? false;
    if (sourceHit || legacyDestHit || listDestHit) {
      ruleChanged = true;
      next = {
        ...next,
        ...(sourceHit ? { sourceResource: undefined } : {}),
        ...(legacyDestHit ? { destinationResource: undefined } : {}),
        ...(rule.destination_resources !== undefined && listDestHit
          ? {
              destination_resources: rule.destination_resources.filter(
                (target) => !resourceIds.has(target.id),
              ),
            }
          : {}),
      };
    }

    if (!ruleChanged) return rule;
    changed = true;
    return next;
  });

  return changed ? { ...policy, rules } : policy;
};

export const stripNetworkTargetsFromPolicy = (
  policy: Policy,
  networkIds: string[],
): Policy => stripPolicyTargets(policy, { networkIds });
