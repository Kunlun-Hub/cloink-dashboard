import * as Tabs from "@radix-ui/react-tabs";
import React from "react";
import { useI18n } from "@/i18n/I18nProvider";
import Firehose from "@/modules/integrations/event-streaming/amazon/firehose/Firehose";
import S3 from "@/modules/integrations/event-streaming/amazon/s3/S3";
import Datadog from "@/modules/integrations/event-streaming/datadog/Datadog";
import GenericHTTP from "@/modules/integrations/event-streaming/generic-http/GenericHTTP";

export default function EventStreamingTab() {
  const { t } = useI18n();
  return (
    <Tabs.Content value={"event-streaming"}>
      <div className={"p-default py-6"}>
        <h1>{t("eventStreaming.title")}</h1>

        {/* NOTE (cloink fork): event-streaming is an open-source feature,
            not gated on a commercial license. */}
        <div
          className={
            "gap-6 mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-fr"
          }
        >
          <Datadog />
          <S3 />
          <Firehose />
          <GenericHTTP />
        </div>
      </div>
    </Tabs.Content>
  );
}
