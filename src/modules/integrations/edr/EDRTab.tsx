import * as Tabs from "@radix-ui/react-tabs";
import React from "react";
import { Account } from "@/interfaces/Account";
import { LockedFeatureInfoCard } from "@/modules/billing/locked-feature/LockedFeatureInfoCard";
import { LockedFeatureOverlay } from "@/modules/billing/locked-feature/LockedFeatureOverlay";
import { CrowdStrike } from "@/modules/integrations/edr/crowdstrike/CrowdStrike";
import { SentinelOne } from "@/modules/integrations/edr/sentinel-one/SentinelOne";
import { useIntegrations } from "../idp-sync/useIntegrations";
import { Intune } from "./intune/Intune";
import { FleetDM } from "@/modules/integrations/edr/fleetdm/FleetDM";
import { Huntress } from "@/modules/integrations/edr/huntress/Huntress";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  account: Account;
};
export default function EDRTab({ account }: Props) {
  useIntegrations();
  const { t } = useI18n();

  return (
    <Tabs.Content value={"edr"}>
      <div className={"p-default py-6"}>
        <h1>{t("edr.title")}</h1>

        <LockedFeatureInfoCard feature={"EDR"} featureText={t("edr.title")} />
        <LockedFeatureOverlay feature={"EDR"} opacity={100}>
          <div
            className={
              "gap-6 mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-fr"
            }
          >
            <CrowdStrike account={account} />
            <Intune account={account} />
            <SentinelOne account={account} />
            <Huntress account={account} />
            <FleetDM account={account} />
          </div>
        </LockedFeatureOverlay>
      </div>
    </Tabs.Content>
  );
}
