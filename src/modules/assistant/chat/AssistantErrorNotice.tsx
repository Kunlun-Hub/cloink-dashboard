"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { translateModelRefusal } from "@/modules/assistant/lib/contract";
import { ERROR_MESSAGES } from "@/modules/assistant/lib/session-client";

const ERROR_MESSAGE_KEYS: Record<string, string> = {
  [ERROR_MESSAGES.sessionExpired]: "assistant.error.sessionExpired",
  [ERROR_MESSAGES.wrongAddress]: "assistant.error.wrongAddress",
  [ERROR_MESSAGES.tooManyRequests]: "assistant.error.tooManyRequests",
  [ERROR_MESSAGES.temporarilyUnavailable]:
    "assistant.error.temporarilyUnavailable",
  [ERROR_MESSAGES.requestFailed]: "assistant.error.requestFailed",
  [ERROR_MESSAGES.timeout]: "assistant.error.timeout",
  [ERROR_MESSAGES.unreachable]: "assistant.error.unreachable",
  [ERROR_MESSAGES.unexpected]: "assistant.error.unexpected",
  [ERROR_MESSAGES.chatTooLong]: "assistant.error.chatTooLong",
};

export function AssistantErrorNotice({
  error,
}: Readonly<{ error: string | null }>) {
  const { t } = useI18n();

  if (!error) return null;

  const knownKey = Object.hasOwn(ERROR_MESSAGE_KEYS, error)
    ? ERROR_MESSAGE_KEYS[error]
    : undefined;
  let message: string;
  if (knownKey) {
    const translated = t(knownKey);
    message = translated === knownKey ? error : translated;
  } else {
    message = translateModelRefusal(error, t);
  }

  return (
    <div role="alert" className="mb-6 mt-1.5 flex">
      <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg rounded-bl-sm bg-red-950/80 border border-red-900/70 px-3 py-2 text-sm text-red-200/90">
        {message}
      </div>
    </div>
  );
}
