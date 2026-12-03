"use client";

import Button from "@components/Button";
import { cn } from "@utils/helpers";
import { AssistantIcon } from "@/assets/icons/AssistantIcon";
import { useI18n } from "@/i18n/I18nProvider";
import { useAssistantSidebar } from "@/modules/assistant/AssistantSidebarProvider";

export function AssistantButton() {
  const { t } = useI18n();
  const { available, open, toggle } = useAssistantSidebar();

  if (!available) return null;

  return (
    <Button
      size={"xs"}
      variant={"default"}
      onClick={toggle}
      aria-expanded={open}
      aria-label={
        open
          ? t("assistant.button.closeAriaLabel")
          : t("assistant.button.openAriaLabel")
      }
      className={cn(
        "h-[38px] px-3 text-[0.95rem]",
        open &&
          "!border-white !bg-white !text-nb-gray-950 hover:!bg-nb-gray-100",
      )}
    >
      <AssistantIcon size={16} />
      <span className="hidden sm:inline">{t("assistant.title")}</span>
    </Button>
  );
}

export default AssistantButton;
