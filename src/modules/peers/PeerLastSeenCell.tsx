import { History } from "lucide-react";
import * as React from "react";
import { Peer } from "@/interfaces/Peer";
import LastTimeRow from "@/modules/common-table-rows/LastTimeRow";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  peer: Peer;
};
export default function PeerLastSeenCell({ peer }: Props) {
  const { t } = useI18n();
  return !peer.connected ? (
    <LastTimeRow date={peer.last_seen} />
  ) : (
    <div
      className={
        "flex items-center whitespace-nowrap gap-2 text-nb-gray-300 dark:text-neutral-300 hover:text-nb-gray-100 dark:hover:text-neutral-100 transition-all py-2 px-3 rounded-md"
      }
    >
      <>
        <History size={14} />
        {t("peers.justNow")}
      </>
    </div>
  );
}
