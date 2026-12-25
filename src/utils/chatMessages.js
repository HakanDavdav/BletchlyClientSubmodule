/** Live chat messages arriving over RoomHub (DM, group, and tribe chats), written into the loaded thread. */

/** roomId: the chat the Hut writes into, a private chat's, a group's or a tribe's. */
export const hutChatKey = (roomId) => ['chat', 'hut', roomId]
export const tribeChatKey = (tribeId) => ['chat', 'tribe', tribeId]

/** A chat_message signal in the shape the API returns messages in. */
export function messageFromSignal(signal) {
  return {
    chatMessageId: signal.messageId,
    roomId: signal.roomId,
    senderActorId: signal.senderId,
    senderProfileName: signal.senderProfileName ?? null,
    senderImageUrl: signal.senderImageUrl ?? null,
    content: signal.content,
    kind: signal.kind,
    callDurationSeconds: signal.callDurationSeconds ?? null,
    replyToChatMessageId: signal.replyToChatMessageId || null,
    replyToContent: signal.replyToContent || null,
    replyToSenderActorId: signal.replyToSenderActorId || null,
    replyToSenderProfileName: signal.replyToSenderProfileName || null,
    createdAt: signal.createdAt,
    isDeleted: false,
    isPinned: false,
    isFavorited: false,
  }
}

/** Adds a new message to a thread that is loaded; one that is not gets it from the server when it opens. */
export function appendChatMessage(queryClient, queryKey, message) {
  queryClient.setQueryData(queryKey, (oldData) => {
    if (!oldData?.pages?.length) return oldData
    const exists = oldData.pages.some((page) =>
      page.messages?.some((item) => item.chatMessageId === message.chatMessageId)
    )
    if (exists) return oldData
    const pages = oldData.pages.map((page, index) =>
      index === 0 ? { ...page, messages: [...(page.messages || []), message] } : page
    )
    return { ...oldData, pages }
  })
}
