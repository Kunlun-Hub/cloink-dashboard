import HelpText from "@components/HelpText";
import { Input } from "@components/Input";
import { Label } from "@components/Label";
import { Callout } from "@components/Callout";
import React from "react";
import { CustomDomainSelector } from "./CustomDomainSelector";
import { isNetBirdCloud } from "@utils/netbird";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  subdomain: string;
  onSubdomainChange: (value: string) => void;
  baseDomain: string;
  onBaseDomainChange: (value: string) => void;
  domainAlreadyExists: boolean;
  subdomainRequired?: boolean;
  clusterOffline?: {
    clusterName: string;
  };
};

export default function ReverseProxyDomainInput({
  subdomain,
  onSubdomainChange,
  baseDomain,
  onBaseDomainChange,
  domainAlreadyExists,
  subdomainRequired = false,
  clusterOffline,
}: Readonly<Props>) {
  const { t } = useI18n();

  return (
    <div>
      <Label>{t("reverseProxy.domainLabel")}</Label>
      <HelpText>
        {subdomainRequired
          ? t("reverseProxy.domainInputRequiredHelp")
          : t("reverseProxy.domainInputOptionalHelp")}
      </HelpText>
      <div className="flex items-start mt-2">
        <div className="flex-1 min-w-0">
          <Input
            autoFocus
            data-testid="proxy-subdomain-input"
            value={subdomain}
            onChange={(e) => {
              onSubdomainChange(
                e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
              );
            }}
            error={
              domainAlreadyExists
                ? t("reverseProxy.domainAlreadyUsed")
                : undefined
            }
            placeholder={
              subdomainRequired
                ? t("reverseProxy.subdomainPlaceholder")
                : t("reverseProxy.subdomainOptionalPlaceholder")
            }
            className="!rounded-r-none !border-r-0"
          />
        </div>
        <div className="flex-1 min-w-0">
          <CustomDomainSelector
            value={baseDomain}
            onChange={onBaseDomainChange}
            className="!rounded-l-none"
            data-testid="proxy-domain-selector"
          />
        </div>
      </div>

      {clusterOffline &&
        (isNetBirdCloud() ? (
          <Callout variant={"warning"} className={"mt-3"}>
            Cluster {clusterOffline.clusterName} is offline. Please try again in
            a few minutes. If the issue persists, check your reverse proxy
            cluster status or contact your administrator.
          </Callout>
        ) : (
          <Callout variant={"error"} className={"mt-3"}>
            {t("reverseProxy.clusterOfflineSelfHosted").replace("{clusterName}", clusterOffline.clusterName)}
          </Callout>
        ))}
    </div>
  );
}
