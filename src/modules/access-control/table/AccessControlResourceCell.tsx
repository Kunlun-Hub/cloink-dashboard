import ResourceBadge from "@components/ui/ResourceBadge";
import useFetchApi from "@utils/api";
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { useUsers } from "@/contexts/UsersProvider";
import { NetworkResource } from "@/interfaces/Network";
import { Peer } from "@/interfaces/Peer";
import { PolicyRuleResource } from "@/interfaces/Policy";
import { withPeerOwner } from "@/modules/peers/peerOwner";

type Props = {
  resource?: PolicyRuleResource;
};

export const AccessControlResourceCell = ({ resource }: Props) => {
  const { data: resources, isLoading: isLoadingResources } = useFetchApi<
    NetworkResource[]
  >("/networks/resources");
  const { data: peers, isLoading: isLoadingPeers } =
    useFetchApi<Peer[]>("/peers");
  const { users } = useUsers();

  const isPeer = resource?.type === "peer";
  const peer = peers
    ?.map((candidate) => withPeerOwner(candidate, users))
    .find((candidate) => candidate.id === resource?.id);

  if ((isPeer && isLoadingPeers) || (!isPeer && isLoadingResources))
    return <Skeleton height={35} width={"50%"} />;

  return (
    <div className={"flex"}>
      <ResourceBadge
        resource={resources?.find((r) => r.id === resource?.id)}
        peer={peer}
      />
    </div>
  );
};
