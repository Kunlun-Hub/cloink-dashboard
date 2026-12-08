"use client";

import Badge from "@components/Badge";
import { cn } from "@utils/helpers";
import { AlertTriangle, Globe, Server } from "lucide-react";
import React from "react";
import { useReverseProxies } from "@/contexts/ReverseProxiesProvider";
import {
  ReverseProxy,
  ReverseProxyDomainType,
} from "@/interfaces/ReverseProxy";
import FullTooltip from "@components/FullTooltip";
import { isNetBirdCloud } from "@/utils/netbird";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  reverseProxy: ReverseProxy;
  compact?: boolean;
};

export default function ReverseProxyClusterCell({
  reverseProxy,
  compact,
}: Readonly<Props>) {
  const { t } = useI18n();
  const { domains } = useReverseProxies();

  const hasCluster = !!reverseProxy.proxy_cluster;
  const isConnected = domains?.some(
    (d) =>
      d.type === ReverseProxyDomainType.FREE &&
      d.domain === reverseProxy.proxy_cluster,
  );

  if (!hasCluster) {
    return compact ? (
      <FullTooltip
        interactive={false}
        content={
          <span className={"text-xs"}>
            <span className={"text-nb-gray-400"}>{t("reverseProxy.cluster")}: </span>
            <span className={"text-nb-gray-100"}>{t("common.all")}</span>
          </span>
        }
      >
        <span
          className={"inline-flex items-center gap-1.5 truncate cursor-help"}
        >
          <Globe size={11} className={"shrink-0"} />
          {t("common.all")}
        </span>
      </FullTooltip>
    ) : (
      <div className="flex items-center gap-2" data-cluster-cell>
        <Badge variant="gray" className="font-normal">
          <Globe size={12} />
          {t("common.all")}
        </Badge>
      </div>
    );
  }

  if (isConnected) {
    return compact ? (
      <FullTooltip
        interactive={false}
        content={
          <span className={"text-xs"}>
            <span className={"text-nb-gray-400"}>{t("reverseProxy.cluster")}: </span>
            <span className={"text-nb-gray-100"}>
              {reverseProxy.proxy_cluster}
            </span>
          </span>
        }
        className={"max-w-full"}
      >
        <span className={"flex items-center gap-1.5 min-w-0 cursor-help"}>
          <Server size={11} className={"shrink-0"} />
          <span className={"truncate"}>{reverseProxy.proxy_cluster}</span>
        </span>
      </FullTooltip>
    ) : (
      <div className="flex items-center gap-2" data-cluster-cell>
        <Badge variant={"gray"} className={cn("font-normal")}>
          <Server size={11} className={cn("text-green-700 dark:text-green-500")} />
          {reverseProxy.proxy_cluster}
        </Badge>
      </div>
    );
  }

  return (
    <FullTooltip
      content={
        isNetBirdCloud() ? (
          <div className={"text-xs max-w-xs"}>
            Cluster {reverseProxy.proxy_cluster} is offline. Please try again in
            a few minutes. If the issue persists, check your reverse proxy
            cluster status or contact your administrator.
          </div>
        ) : (
          <div className={"flex flex-col gap-1 text-xs max-w-xs"}>
            {t("reverseProxy.clusterOfflineSelfHosted", { clusterName: reverseProxy.proxy_cluster })}
          </div>
        )
      }
      align={"center"}
      alignOffset={0}
      className={compact ? "max-w-full" : undefined}
    >
      {compact ? (
        <span
          className={
            "inline-flex items-center gap-1.5 min-w-0 text-red-700 dark:text-red-500 cursor-help"
          }
        >
          <AlertTriangle size={11} className={"shrink-0"} />
          <span className={"truncate"}>{reverseProxy.proxy_cluster}</span>
        </span>
      ) : (
        <div className="flex items-center gap-2" data-cluster-cell>
          <Badge variant={"red"} className={cn("font-normal")}>
            <AlertTriangle size={11} />
            {reverseProxy.proxy_cluster}
          </Badge>
        </div>
      )}
    </FullTooltip>
  );
}
