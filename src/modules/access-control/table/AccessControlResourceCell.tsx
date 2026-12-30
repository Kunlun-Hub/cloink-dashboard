import { collapseTargetBadges } from "@components/ui/collapseBadges";
import { CollapsedBadge } from "@components/ui/CollapsedBadge";
import ResourceBadge from "@components/ui/ResourceBadge";
import useFetchApi from "@utils/api";
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { useUsers } from "@/contexts/UsersProvider";
import { Network, NetworkResource } from "@/interfaces/Network";
import { Peer } from "@/interfaces/Peer";
import { PolicyRuleResource } from "@/interfaces/Policy";
import { withPeerOwner } from "@/modules/peers/peerOwner";

type Props = {
  resource?: PolicyRuleResource;
  // CLOINK: policy-network-dest — multiple destination resources / networks.
  resources?: PolicyRuleResource[];
  networkIds?: string[];
};

type Target =
  | { kind: "network"; id: string; network?: Network }
  | { kind: "resource"; id: string; ruleResource: PolicyRuleResource };

export const AccessControlResourceCell = ({
  resource,
  resources,
  networkIds = [],
}: Props) => {
  const { data: networkResources, isLoading: isLoadingResources } =
    useFetchApi<NetworkResource[]>("/networks/resources");
  const { data: networks, isLoading: isLoadingNetworks } =
    useFetchApi<Network[]>("/networks");
  const { data: peers, isLoading: isLoadingPeers } =
    useFetchApi<Peer[]>("/peers");
  const { users } = useUsers();

  const ruleResources = resources ?? (resource ? [resource] : []);
  const needsPeers = ruleResources.some((r) => r.type === "peer");
  const needsResources = ruleResources.some((r) => r.type !== "peer");
  const needsNetworks = networkIds.length > 0;

  if (
    (needsPeers && isLoadingPeers) ||
    (needsResources && isLoadingResources) ||
    (needsNetworks && isLoadingNetworks)
  )
    return <Skeleton height={35} width={"50%"} />;

  const targets: Target[] = [
    ...networkIds.map((id) => ({
      kind: "network" as const,
      id,
      network: networks?.find((network) => network.id === id),
    })),
    ...ruleResources.map((ruleResource) => ({
      kind: "resource" as const,
      id: ruleResource.id,
      ruleResource,
    })),
  ];
  if (targets.length === 0) return null;

  const peerFor = (id: string) =>
    peers
      ?.map((candidate) => withPeerOwner(candidate, users))
      .find((candidate) => candidate.id === id);
  const resourceFor = (id: string) => {
    const found = networkResources?.find((candidate) => candidate.id === id);
    if (found) return found;
    return {
      id,
      name: id,
      address: "",
      enabled: true,
      type: ruleResources.find((r) => r.id === id)?.type,
    } as NetworkResource;
  };
  const labelFor = (target: Target) =>
    target.kind === "network"
      ? target.network?.name ?? target.id
      : target.ruleResource.type === "peer"
        ? peerFor(target.id)?.name ?? target.id
        : resourceFor(target.id).name ?? target.id;

  const collapsed = collapseTargetBadges(targets, 2);
  const hiddenNames = collapsed.hidden.map(labelFor);

  return (
    <div className={"flex items-center gap-1"}>
      {collapsed.visible.map((target) => (
        <ResourceBadge
          key={`${target.kind}-${target.id}`}
          network={
            target.kind === "network"
              ? target.network ?? ({ id: target.id, name: target.id } as Network)
              : undefined
          }
          resource={
            target.kind === "resource" && target.ruleResource.type !== "peer"
              ? resourceFor(target.id)
              : undefined
          }
          peer={
            target.kind === "resource" && target.ruleResource.type === "peer"
              ? peerFor(target.id) ??
                ({ id: target.id, name: target.id } as Peer)
              : undefined
          }
        />
      ))}
      <CollapsedBadge count={collapsed.hiddenCount} names={hiddenNames} />
    </div>
  );
};
