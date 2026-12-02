import FullTooltip from "@components/FullTooltip";
import * as React from "react";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  isOnline?: boolean;
  isVNCEnabled?: boolean;
  isNetBirdVNCSupported?: boolean;
  children?: React.ReactNode;
  hasPermission?: boolean;
  side?: "top" | "right" | "bottom" | "left";
};
export const VNCTooltip = ({
  isOnline,
  isVNCEnabled,
  isNetBirdVNCSupported = true,
  children,
  hasPermission,
  side = "top",
}: Props) => {
  const { t } = useI18n();
  const hideTooltip = isOnline && isVNCEnabled && hasPermission;

  return (
    <FullTooltip
      className={"w-full"}
      side={side}
      content={
        <div className={"max-w-xs text-xs flex flex-col gap-2"}>
          {!hasPermission ? (
            <div>{t("vnc.tooltipNoPermission")}</div>
          ) : !isOnline ? (
            <div>{t("vnc.tooltipOffline")}</div>
          ) : !isNetBirdVNCSupported ? (
            <div>{t("vnc.tooltipNotSupported")}</div>
          ) : (
            <div>
              {t("vnc.tooltipNotEnabledPrefix")}{" "}
              <span className="font-mono">cloink up --allow-server-vnc</span>
              {t("vnc.tooltipNotEnabledSuffix")}
            </div>
          )}
        </div>
      }
      disabled={hideTooltip}
    >
      {children}
    </FullTooltip>
  );
};
