import type { Peer } from "@/interfaces/Peer";
import type { User } from "@/interfaces/User";

export function findPeerOwner(peer?: Peer, users?: User[]): User | undefined {
  if (!peer) return undefined;
  const ownerId = peer.user_id || peer.user?.id;
  if (!ownerId) return peer.user;
  const listedUser = users?.find((user) => user.id === ownerId);
  if (peer.user && listedUser) return { ...listedUser, ...peer.user };
  return peer.user || listedUser;
}

export function getPeerOwnerLabel(peer?: Peer): string {
  const owner = peer?.user;
  return (
    owner?.name?.trim() || owner?.email?.trim() || peer?.user_id?.trim() || ""
  );
}

export function getPeerOwnerSearchText(peer?: Peer): string {
  const owner = peer?.user;
  return [owner?.name, owner?.email, peer?.user_id].filter(Boolean).join(" ");
}

export function withPeerOwner(peer: Peer, users?: User[]): Peer {
  const user = findPeerOwner(peer, users);
  if (!user || user === peer.user) return peer;
  return { ...peer, user };
}
