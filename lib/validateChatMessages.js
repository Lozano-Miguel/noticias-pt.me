const MAX_MESSAGES = 10;
const MAX_CONTENT_LENGTH = 2000;
const ALLOWED_ROLES = new Set(["user", "assistant"]);

export function validateChatMessages(messages) {
  if (!Array.isArray(messages)) return "invalid_messages";
  if (messages.length > MAX_MESSAGES) return "too_many_messages";

  for (const message of messages) {
    if (!ALLOWED_ROLES.has(message?.role)) return "invalid_role";
    if (typeof message.content !== "string") return "invalid_content";
    if (message.content.length > MAX_CONTENT_LENGTH) return "message_too_long";
  }

  return null;
}
