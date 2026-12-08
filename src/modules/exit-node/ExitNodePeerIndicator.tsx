import FullTooltip from "@components/FullTooltip";
import { IconDirectionSign } from "@tabler/icons-react";
import * as React from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { Peer } from "@/interfaces/Peer";
import { useHasExitNodes } from "@/modules/exit-node/useHasExitNodes";

type Props = {
  peer: Peer;
};
export const ExitNodePeerIndicator = ({ peer }: Props) => {
  const exitNodeInfo = useHasExitNodes(peer);
  const { t } = useI18n();

  if (!exitNodeInfo.hasExitNode) {
    return null;
  }

  const tooltipContent = exitNodeInfo.skipAutoApply === false
    ? t("exitNodes.autoAppliedTooltip")
    : t("exitNodes.tooltip");

  return (
    <FullTooltip content={<div className={"text-xs max-w-xs"}>{tooltipContent}</div>}>
      <IconDirectionSign 
        size={15} 
        className={`shrink-0 ${exitNodeInfo.skipAutoApply === false ? "text-green-700 dark:text-green-400" : "text-yellow-700 dark:text-yellow-400"}`} 
      />
    </FullTooltip>
  );
};
