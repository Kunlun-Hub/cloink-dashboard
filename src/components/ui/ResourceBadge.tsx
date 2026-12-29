import Badge from "@components/Badge";
import TruncatedText from "@components/ui/TruncatedText";
import { cn } from "@utils/helpers";
import { GlobeIcon, NetworkIcon, WorkflowIcon, XIcon } from "lucide-react";
import * as React from "react";
import NetworkRoutesIcon from "@/assets/icons/NetworkRoutesIcon";
import { Network, NetworkResource } from "@/interfaces/Network";
import { OperatingSystem } from "@/interfaces/OperatingSystem";
import { Peer } from "@/interfaces/Peer";
import { PeerOperatingSystemIcon } from "@/modules/peers/PeerOperatingSystemIcon";
import { getPeerOwnerLabel } from "@/modules/peers/peerOwner";

type Props = {
  resource?: NetworkResource;
  peer?: Peer;
  // CLOINK: policy-network-dest — a whole network selected as a destination.
  network?: Network;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  showX?: boolean;
  children?: React.ReactNode;
  className?: string;
};
export default function ResourceBadge({
  onClick,
  resource,
  peer,
  network,
  showX = false,
  children,
  className,
}: Readonly<Props>) {
  if (!resource && !peer && !network) return;

  const isPeer = !!peer;
  const isNetwork = !isPeer && !resource && !!network;
  const key = isNetwork
    ? network?.id || network?.name
    : resource
      ? resource.id || resource?.name
      : peer?.id || peer?.name;
  const owner = isPeer ? getPeerOwnerLabel(peer) : "";

  return (
    <Badge
      key={key}
      useHover={true}
      data-testid={isNetwork ? "network-badge" : "resource-badge"}
      variant={"gray-ghost"}
      className={cn(
        "transition-all group whitespace-nowrap",
        className,
        isPeer && "px-2",
      )}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
    >
      {isPeer ? (
        <>
          <PeerOperatingSystemIcon os={peer?.os} />
          <TruncatedText text={peer?.name || ""} maxChars={20} />
          {owner && (
            <span
              className={
                "max-w-[140px] truncate text-[10px] font-normal text-nb-gray-500"
              }
            >
              {owner}
            </span>
          )}
        </>
      ) : isNetwork ? (
        <>
          <NetworkRoutesIcon size={12} className={"shrink-0"} />
          <TruncatedText text={network?.name || network?.id || ""} maxChars={20} />
        </>
      ) : (
        <>
          <ResourceIcon type={resource?.type || ""} />
          <TruncatedText text={resource?.name || ""} maxChars={20} />
        </>
      )}

      {children}
      {showX && (
        <XIcon
          size={12}
          className={
            "cursor-pointer group-hover:text-nb-gray-100 transition-all shrink-0"
          }
        />
      )}
    </Badge>
  );
}

const ResourceIcon = ({ type }: { type: string }) => {
  switch (type) {
    case "host":
      return <WorkflowIcon size={12} className={"shrink-0"} />;
    case "domain":
      return <GlobeIcon size={12} className={"shrink-0"} />;
    case "subnet":
      return <NetworkIcon size={12} className={"shrink-0"} />;
    default:
      // Draft resources without an address have no type yet — default icon.
      return <WorkflowIcon size={12} className={"shrink-0"} />;
  }
};
