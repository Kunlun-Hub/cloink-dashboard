import { cn } from "@utils/helpers";
import * as React from "react";
import { useMemo } from "react";
import { useUsers } from "@/contexts/UsersProvider";
import type { Peer } from "@/interfaces/Peer";
import { findPeerOwner } from "@/modules/peers/peerOwner";

type Props = {
  peer?: Peer;
  className?: string;
  fallback?: string;
  hideWhenEmpty?: boolean;
};

export const PeerOwnerName = ({
  peer,
  className,
  fallback = "",
  hideWhenEmpty = true,
}: Props) => {
  const { users } = useUsers();
  const owner = useMemo(() => findPeerOwner(peer, users), [peer, users]);
  const label =
    owner?.name?.trim() ||
    owner?.email?.trim() ||
    peer?.user_id?.trim() ||
    fallback;

  if (!label && hideWhenEmpty) return null;

  return (
    <span
      className={cn("min-w-0 truncate", className)}
      title={label || undefined}
      data-testid="peer-owner-name"
    >
      {label || "—"}
    </span>
  );
};
