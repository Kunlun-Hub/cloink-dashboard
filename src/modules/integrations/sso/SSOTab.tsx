import { SkeletonIntegration } from "@components/skeletons/SkeletonIntegration";
import * as Tabs from "@radix-ui/react-tabs";
import React from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { useAccount } from "@/modules/account/useAccount";
import { LockedFeatureInfoCard } from "@/modules/billing/locked-feature/LockedFeatureInfoCard";
import { LockedFeatureOverlay } from "@/modules/billing/locked-feature/LockedFeatureOverlay";
import { OktaSSOIntegrationCard } from "@/modules/integrations/sso/okta/OktaSSOIntegrationCard";

export default function SSOTab() {
  const account = useAccount();
  const { t } = useI18n();

  return (
    <Tabs.Content value={"sso"}>
      <div className={"p-default py-6"}>
        <h1>{t("sso.title")}</h1>

        <LockedFeatureInfoCard
          featureText={t("sso.idpSyncFeatureText")}
          feature={"IDP_SYNC"}
        />

        <LockedFeatureOverlay feature={"IDP_SYNC"}>
          <div className={"gap-6 mt-6 flex flex-wrap"}>
            {!account ? (
              <>
                <SkeletonIntegration loadingHeight={196} />
                <SkeletonIntegration loadingHeight={196} />
                <SkeletonIntegration loadingHeight={196} />
                <SkeletonIntegration loadingHeight={196} />
              </>
            ) : (
              <>
                <OktaSSOIntegrationCard />
                {/* <OidcIntegrationCard
                  name={"Keycloak"}
                  description={
                    "Keycloak is an open source identity and access management solution."
                  }
                  logo={KeycloakLogo}
                  site={"keycloak.org"}
                  siteHref={"https://www.keycloak.org/"}
                  discoveryPlaceholder={
                    "https://mydomain.com/realms/myrealm/.well-known/openid-configuration"
                  }
                />*/}
                {/*  <OidcIntegrationCard
                  name={"JumpCloud"}
                  description={
                    "A unified identity, device, and access management platform."
                  }
                  logo={JumpCloudLogo}
                  site={"jumpcloud.com"}
                  siteHref={"https://jumpcloud.com/"}
                  discoveryPlaceholder={
                    "https://id.mydomain.com/.well-known/openid-configuration"
                  }
                />*/}
              </>
            )}
          </div>
        </LockedFeatureOverlay>
      </div>
    </Tabs.Content>
  );
}
