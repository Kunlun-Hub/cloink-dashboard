import useFetchApi from "@utils/api";
import React, { useMemo } from "react";
import { useUsers } from "@/contexts/UsersProvider";
import type { Peer } from "@/interfaces/Peer";
import { withPeerOwner } from "@/modules/peers/peerOwner";

type Props = {
  children: React.ReactNode;
};

export const PeerContext = React.createContext(
  {} as {
    peers: Peer[] | undefined;
    isLoading: boolean;
  },
);

export default function PeersProvider({ children }: Readonly<Props>) {
  const { data: peers, isLoading } = useFetchApi<Peer[]>("/peers");
  const { users } = useUsers();

  const peersWithUsers = useMemo(() => {
    if (!peers) return undefined;
    return peers.map((peer) => withPeerOwner(peer, users));
  }, [peers, users]);

  const data = useMemo(() => {
    return {
      peers: peersWithUsers,
      isLoading,
    };
  }, [peersWithUsers, isLoading]);

  return <PeerContext.Provider value={data}>{children}</PeerContext.Provider>;
}

export const usePeers = () => React.useContext(PeerContext);
