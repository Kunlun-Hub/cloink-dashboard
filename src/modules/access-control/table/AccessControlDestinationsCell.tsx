import { TransparentEditIconButton } from "@components/ui/MultipleGroups";
import { cn } from "@utils/helpers";
import React, { useMemo } from "react";
import { usePermissions } from "@/contexts/PermissionsProvider";
import { Group } from "@/interfaces/Group";
import { Policy } from "@/interfaces/Policy";
import {
  getRuleDestinationNetworks,
  getRuleDestinationResources,
  hasNonPeerDestinationTarget,
} from "@/modules/access-control/policyTargets";
import { AccessControlResourceCell } from "@/modules/access-control/table/AccessControlResourceCell";
import { AccessControlSideBadges } from "@/modules/access-control/table/AccessControlSideBadges";
import EmptyRow from "@/modules/common-table-rows/EmptyRow";

type Props = {
  policy: Policy;
};

export default function AccessControlDestinationsCell({
  policy,
}: Readonly<Props>) {
  const { permission } = usePermissions();
  const canUpdate = permission?.policies?.update;

  const firstRule = useMemo(() => {
    if (policy.rules.length > 0) return policy.rules[0];
    return undefined;
  }, [policy]);

  const resources = getRuleDestinationResources(firstRule);
  const networks = getRuleDestinationNetworks(firstRule);
  // CLOINK: user-acl — a non-peer network resource still occupies the side by
  // itself; a peer device combines with groups and users.
  // CLOINK: policy-network-dest — whole networks and multiple resources also
  // occupy the destination exclusively (no group/user mix).
  if (hasNonPeerDestinationTarget(firstRule)) {
    return <AccessControlResourceCell resources={resources} networkIds={networks} />;
  }

  const groups = (firstRule?.destinations ?? []) as Group[];
  // CLOINK: user-acl — older servers do not send the field; treat it as empty.
  const users = firstRule?.destinations_users ?? [];
  const isEmpty =
    resources.length === 0 && networks.length === 0 && groups.length === 0 && users.length === 0;

  return firstRule && !isEmpty ? (
    <div className={cn("flex items-center gap-1", canUpdate && "group")}>
      {resources.length > 0 && (
        <AccessControlResourceCell
          resources={resources}
          networkIds={networks}
        />
      )}
      <AccessControlSideBadges groups={groups} userIds={users} />
      {canUpdate && <TransparentEditIconButton />}
    </div>
  ) : (
    <EmptyRow />
  );
}
