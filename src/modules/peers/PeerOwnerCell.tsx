import useFetchApi from "@utils/api";
import { cn } from "@utils/helpers";
import * as React from "react";
import { useMemo } from "react";
import { idpIcon } from "@/assets/icons/IdentityProviderIcons";
import { useUsers } from "@/contexts/UsersProvider";
import type { SSOIdentityProvider } from "@/interfaces/IdentityProvider";
import type { Peer } from "@/interfaces/Peer";
import { findPeerOwner } from "@/modules/peers/peerOwner";
import { SmallUserAvatar } from "@/modules/users/SmallUserAvatar";

type Props = {
  peer?: Peer;
  className?: string;
};

export const PeerOwnerCell = ({ peer, className }: Props) => {
  const { users } = useUsers();
  const owner = useMemo(() => findPeerOwner(peer, users), [peer, users]);
  const name = owner?.name?.trim() || "";
  const email = owner?.email?.trim() || "";
  const label = name || email || peer?.user_id?.trim() || "";
  const secondaryLabel = name && email && name !== email ? email : "";

  const { data: identityProviders } = useFetchApi<SSOIdentityProvider[]>(
    "/identity-providers",
    true,
    true,
    !!owner?.idp_id,
  );

  const identityProvider = useMemo(() => {
    if (!owner?.idp_id || !identityProviders) return undefined;
    return identityProviders.find((provider) => provider.id === owner.idp_id);
  }, [identityProviders, owner?.idp_id]);

  if (!label) {
    return (
      <span className={cn("block px-3 text-sm text-nb-gray-400", className)}>
        —
      </span>
    );
  }

  return (
    <div
      className={cn("flex min-w-0 items-center gap-3 px-3 py-1", className)}
      data-testid="peer-owner-cell"
    >
      <span className={"relative shrink-0"}>
        <span aria-hidden={true}>
          <SmallUserAvatar
            name={name || email || label}
            email={owner?.email}
            id={owner?.id || peer?.user_id}
            className={"h-10 w-10 text-sm"}
          />
        </span>
        {identityProvider && (
          <span
            role={"img"}
            aria-label={identityProvider.name}
            className={
              "absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center overflow-hidden rounded-full border-2 border-nb-gray-950 bg-white shadow-sm"
            }
            title={identityProvider.name}
          >
            {idpIcon(identityProvider.type, 11)}
          </span>
        )}
      </span>
      <span className={"flex min-w-0 flex-col justify-center"}>
        <span
          className={"truncate text-sm font-medium text-nb-gray-100"}
          title={label}
        >
          {label}
        </span>
        {secondaryLabel && (
          <span
            className={"truncate text-xs text-nb-gray-400"}
            title={secondaryLabel}
          >
            {secondaryLabel}
          </span>
        )}
      </span>
    </div>
  );
};
