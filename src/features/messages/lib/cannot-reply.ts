export function cannotReplyKey(reason: string | null | undefined): string {
  if (reason === 'mapping_not_confirmed') return 'messages.actions.mappingNotConfirmed';
  if (reason === 'whatsapp_window_closed') return 'messages.whatsApp.windowClosed';
  if (reason === 'whatsapp_disconnected') return 'messages.whatsApp.disconnected';
  if (reason === 'thread_closed') return 'messages.actions.threadClosed';
  // The chat of the listing is not in the license of the channel manager yet: a reply would be refused, so the box says it instead of failing.
  if (reason === 'chat_not_licensed') return 'messages.actions.chatNotLicensed';
  return 'messages.actions.cannotReply';
}
