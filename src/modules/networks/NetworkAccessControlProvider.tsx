import useFetchApi from "@utils/api";
import { orderBy } from "lodash";
import * as React from "react";
import { useCallback, useContext } from "react";
import { Group } from "@/interfaces/Group";
import { Network, NetworkResource } from "@/interfaces/Network";
import { Policy, PolicyRule } from "@/interfaces/Policy";
import {
  getRuleDestinationNetworks,
  getRuleDestinationResources,
} from "@/modules/access-control/policyTargets";

type NetworkAccessControlContextValue = {
  policies?: Policy[];
  policiesLoading: boolean;
  resources?: NetworkResource[];
  assignedPolicies: (
    resource?: NetworkResource,
    groups?: Group[],
  ) => {
    policies: Policy[];
    enabledPolicies: Policy[];
    isLoading: boolean;
    policyCount: number;
  };
  resourceExists: (name: string, excludeId?: string) => boolean;
  getPolicyDestinationResources: (policy: Policy) => NetworkResource[];
};

const NetworkAccessControlContext =
  React.createContext<NetworkAccessControlContextValue | null>(null);

type Props = {
  children: React.ReactNode;
};

const toGroupId = (g: Group | string): string | undefined =>
  typeof g === "string" ? g : g?.id;

export const NetworkAccessControlProvider = ({ children }: Props) => {
  const { data: policies, isLoading: policiesLoading } =
    useFetchApi<Policy[]>("/policies");
  const { data: resources } = useFetchApi<NetworkResource[]>(
    "/networks/resources",
  );
  const { data: networks } = useFetchApi<Network[]>("/networks");

  const networkIdForResource = useCallback(
    (resource?: NetworkResource): string | undefined => {
      if (!resource) return undefined;
      const direct = (resource as NetworkResource & { network_id?: string })
        .network_id;
      if (direct) return direct;
      return networks?.find((network) =>
        network.resources?.some((rid) => rid === resource.id),
      )?.id;
    },
    [networks],
  );

  const ruleTargetsResource = useCallback(
    (
      rule: PolicyRule,
      resource: NetworkResource,
      resourceGroupIds: Set<string>,
      networkId?: string,
    ) => {
      const directResources = getRuleDestinationResources(rule);
      if (directResources.some((target) => target.id === resource.id)) {
        return true;
      }
      // CLOINK: policy-network-dest — destination networks cover their
      // resources dynamically.
      if (
        networkId &&
        getRuleDestinationNetworks(rule).includes(networkId)
      ) {
        return true;
      }
      const destinations = (rule.destinations ?? []) as (Group | string)[];
      return destinations.some((destination) => {
        const destinationId = toGroupId(destination);
        return !!destinationId && resourceGroupIds.has(destinationId);
      });
    },
    [],
  );

  const resourceExists = useCallback(
    (name: string, excludeId?: string) => {
      if (!name) return false;
      return !!resources?.find(
        (r) =>
          r.name.toLowerCase() === name.toLowerCase() && r.id !== excludeId,
      );
    },
    [resources],
  );

  const assignedPolicies = useCallback(
    (resource?: NetworkResource, groups?: Group[]) => {
      const resourceGroups = (groups || resource?.groups) as
        | (Group | string)[]
        | undefined;
      if (!resource && !resourceGroups?.length) {
        return {
          policies: [],
          enabledPolicies: [],
          isLoading: policiesLoading,
          policyCount: 0,
        };
      }
      const resourceGroupIds = new Set<string>(
        resourceGroups
          ?.map(toGroupId)
          .filter((id): id is string => !!id) ?? [],
      );
      const resourceNetworkId = networkIdForResource(resource);
      const resourcePolicies = orderBy(
        policies?.filter((policy) => {
          const rule = policy.rules?.[0];
          if (!rule) return false;
          if (
            resource &&
            ruleTargetsResource(
              rule,
              resource,
              resourceGroupIds,
              resourceNetworkId,
            )
          )
            return true;
          // Group-only callers (no resource yet) still match destination groups.
          if (!resource) {
            const destinations = (rule.destinations ?? []) as (
              | Group
              | string
            )[];
            return destinations.some((d) => {
              const destId = toGroupId(d);
              return !!destId && resourceGroupIds.has(destId);
            });
          }
          return false;
        }),
        "enabled",
        "desc",
      );
      const enabledPolicies = resourcePolicies?.filter(
        (policy) => policy?.enabled,
      );
      return {
        policies: resourcePolicies,
        enabledPolicies,
        isLoading: policiesLoading,
        policyCount: resourcePolicies?.length || 0,
      };
    },
    [policies, policiesLoading, networkIdForResource, ruleTargetsResource],
  );

  const getPolicyDestinationResources = useCallback(
    (policy: Policy): NetworkResource[] => {
      const rule = policy?.rules?.[0];
      if (!rule) return [];
      const destinationGroups = rule.destinations as
        | (Group | string)[]
        | undefined;
      const destinationGroupIds = new Set(
        destinationGroups?.map(toGroupId).filter(Boolean),
      );
      const directDestinationIds = new Set(
        getRuleDestinationResources(rule).map((resource) => resource.id),
      );
      const destinationNetworks = new Set(getRuleDestinationNetworks(rule));

      return (
        resources?.filter((resource) => {
          if (directDestinationIds.has(resource.id)) return true;
          const networkId = networkIdForResource(resource);
          if (networkId && destinationNetworks.has(networkId)) return true;
          const resourceGroups = resource.groups as
            | (Group | string)[]
            | undefined;
          return resourceGroups?.some((g) => {
            const groupId = toGroupId(g);
            return !!groupId && destinationGroupIds.has(groupId);
          });
        }) ?? []
      );
    },
    [resources, networkIdForResource],
  );

  return (
    <NetworkAccessControlContext.Provider
      value={{
        policies,
        policiesLoading,
        resources,
        assignedPolicies,
        resourceExists,
        getPolicyDestinationResources,
      }}
    >
      {children}
    </NetworkAccessControlContext.Provider>
  );
};

export const useOptionalNetworkAccessControl = () =>
  useContext(NetworkAccessControlContext);

export const useNetworkAccessControl =
  (): NetworkAccessControlContextValue => {
    const context = useContext(NetworkAccessControlContext);
    if (!context) {
      throw new Error(
        "useNetworkAccessControl must be used within a NetworkAccessControlProvider",
      );
    }
    return context;
  };
