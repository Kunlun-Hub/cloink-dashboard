import {
  SelectDropdown,
  SelectOption,
} from "@components/select/SelectDropdown";
import { getOperatingSystem } from "@hooks/useOperatingSystem";
import useFetchApi from "@utils/api";
import { cn } from "@utils/helpers";
import { Handle, type Node, Position } from "@xyflow/react";
import { sortBy } from "lodash";
import { ChevronsUpDown } from "lucide-react";
import { useTheme } from "@/contexts/ThemeProvider";
import { useUsers } from "@/contexts/UsersProvider";
import { useI18n } from "@/i18n/I18nProvider";
import * as React from "react";
import { OperatingSystem } from "@/interfaces/OperatingSystem";
import type { Peer } from "@/interfaces/Peer";
import { useCloseOnCanvasClick } from "@/modules/control-center/hooks/useCloseOnCanvasClick";
import { DeviceCard } from "@/modules/control-center/nodes/DeviceCard";
import { getPeerOwnerLabel, withPeerOwner } from "@/modules/peers/peerOwner";
import { OSLogo } from "@/modules/peers/PeerOSCell";

type PeerNodeProps = Node<
  {
    currentPeer: string;
    onPeerChange: (peerId: string) => void;
    userId?: string;
    placeholder?: string;
  },
  "selectPeerNode"
>;

export const SelectPeerNode = ({ data, id }: PeerNodeProps) => {
  const { resolvedTheme } = useTheme();
  const { t } = useI18n();
  const { data: peers, isLoading: isPeersLoading } =
    useFetchApi<Peer[]>("/peers");
  const { users } = useUsers();

  const userId = data?.userId;
  const peersWithUsers = React.useMemo(
    () => peers?.map((peer) => withPeerOwner(peer, users)),
    [peers, users],
  );

  const peerSelectOptions: SelectOption[] = sortBy(
    peersWithUsers?.filter((p) => !userId || p.user_id === userId),
    ["name", "id"],
  ).map((p) => {
    const owner = getPeerOwnerLabel(p);
    return {
      value: p.id,
      label: (
        <span className={"flex min-w-0 flex-col leading-tight"}>
          <span className={"truncate text-nb-gray-200"}>{p.name}</span>
          {owner && (
            <span
              className={"truncate text-[10px] font-normal text-nb-gray-500"}
            >
              {owner}
            </span>
          )}
        </span>
      ),
      searchValue: `${p.name} ${p.ip} ${owner}`,
      icon: () => {
        const os = getOperatingSystem(p.os);
        return (
          <div
            className={cn(
              "flex items-center justify-center grayscale brightness-[100%] contrast-[40%]",
              "w-4 h-4 shrink-0",
              os === OperatingSystem.WINDOWS && "p-[2.5px]",
              os === OperatingSystem.APPLE && "p-[2.7px]",
              os === OperatingSystem.FREEBSD && "p-[1.5px]",
            )}
          >
            <OSLogo os={p.os} />
          </div>
        );
      },
    } as SelectOption;
  });

  const peer = peersWithUsers?.find((p) => p.id === data.currentPeer);

  const [open, setOpen] = React.useState(false);
  useCloseOnCanvasClick(open, () => setOpen(false));

  return (
    <div
      className={
        "bg-nb-gray-930 border hover:bg-nb-gray-910 cursor-pointer border-nb-gray-800 rounded-lg overflow-hidden transition-all"
      }
    >
      <SelectDropdown
        variant={"secondary"}
        deferChange
        value={data.currentPeer}
        onChange={data.onPeerChange}
        options={peerSelectOptions}
        showSearch={true}
        searchPlaceholder={
          data?.placeholder ?? t("controlCenter.draft.searchPeers")
        }
        open={open}
        onOpenChange={setOpen}
        popoverWidth={280}
        className={"!bg-nb-gray-920  !hover:bg-nb-gray-925 !text-nb-gray-300"}
        size={"xs"}
        maxHeight={300}
      >
        <div
          className={
            "flex items-center justify-between gap-8 pr-3 pl-4 h-[64px]"
          }
        >
          {peer && <DeviceCard device={peer} className={"p-0"} />}
          <ChevronsUpDown size={18} className={"shrink-0"} />
        </div>
      </SelectDropdown>
      <Handle
        type="source"
        position={Position.Right}
        id={"sr"}
        style={{
          height: 20,
          width: "1px",
          border: "none",
          backgroundColor: "rgb(var(--nb-gray-800))",
          borderRadius: "0px 4px 4px 0px",
          right: -2,
        }}
      />
      <Handle
        type="target"
        position={Position.Left}
        id={"tl"}
        className={"opacity-0"}
      />
    </div>
  );
};
