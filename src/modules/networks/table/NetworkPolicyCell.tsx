import Badge from "@components/Badge";
import { ShieldIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Network } from "@/interfaces/Network";
import {
  getRuleDestinationNetworks,
  getRuleDestinationResources,
} from "@/modules/access-control/policyTargets";
import EmptyRow from "@/modules/common-table-rows/EmptyRow";
import { useOptionalNetworkAccessControl } from "@/modules/networks/NetworkAccessControlProvider";

type Props = {
  network: Network;
};

export const NetworkPolicyCell = ({ network }: Props) => {
  const router = useRouter();
  const accessControl = useOptionalNetworkAccessControl();

  // CLOINK: policy-network-dest — include policies that target the network
  // directly (destination_networks) or its resources (destination_resources),
  // even when the server-computed list predates those fields.
  const policyIds = new Set(network?.policies ?? []);
  const resourceIds = new Set(network?.resources ?? []);
  (accessControl?.policies ?? []).forEach((policy) => {
    if (!policy.id || !policy.enabled) return;
    const targeted = policy.rules?.some((rule) => {
      if (!rule || rule.enabled === false) return false;
      if (getRuleDestinationNetworks(rule).includes(network.id)) return true;
      return getRuleDestinationResources(rule).some((target) =>
        resourceIds.has(target.id),
      );
    });
    if (targeted) policyIds.add(policy.id);
  });

  const hasPolicies = policyIds.size > 0;
  const count = policyIds.size;

  if (!hasPolicies) return <EmptyRow />;

  return (
    <Badge
      variant={"gray"}
      useHover={true}
      className={"cursor-pointer w-fit"}
      onClick={() => router.push(`/network?id=${network.id}`)}
    >
      <ShieldIcon size={14} className={"text-green-700 dark:text-green-500"} />
      <div>
        <span className={"font-medium text-xs"}>{count}</span>
      </div>
    </Badge>
  );
};
