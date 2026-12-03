import FullTooltip from "@components/FullTooltip";
import { cn } from "@utils/helpers";
import * as React from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { DomainValidationStatus, SignInDomain } from "@/interfaces/Account";

type Props = {
  domain: SignInDomain;
};

export default function DomainStatusCell({ domain }: Readonly<Props>) {
  const { t } = useI18n();
  const status = domain.validation_status;
  const isVerified = status === DomainValidationStatus.VERIFIED;
  const isPending = status === DomainValidationStatus.PENDING;
  const isFailed = status === DomainValidationStatus.FAILED;

  return (
    <FullTooltip
      content={
        <div className={"text-xs max-w-xs"}>
          {t("signInDomains.verificationFailedHint")}
        </div>
      }
      disabled={!isFailed}
      interactive={false}
    >
      <div
        className={"flex items-center gap-2 text-sm text-nb-gray-300 mr-auto"}
      >
        <span
          className={cn(
            "h-2 w-2 rounded-full shrink-0",
            isVerified && "bg-green-400",
            isPending && "bg-yellow-400",
            !isVerified && !isPending && "bg-red-500",
          )}
        />
        {statusLabel(status, t)}
      </div>
    </FullTooltip>
  );
}

function statusLabel(
  status: DomainValidationStatus,
  t: (key: string) => string,
) {
  if (status === DomainValidationStatus.VERIFIED)
    return t("signInDomains.statusVerified");
  if (status === DomainValidationStatus.PENDING)
    return t("signInDomains.statusPending");
  return t("signInDomains.statusUnverified");
}
