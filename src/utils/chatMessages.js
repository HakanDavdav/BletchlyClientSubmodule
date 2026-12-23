/** Live chat messages arriving over RoomHub (DM, group, and Hut chats), written into the loaded thread. */

/** roomId: where the Hut's messages are kept, the Hut's own room or in a group's Hut the group's. */
export const hutChatKey = (roomId) => ['chat', 'hut', roomId]

/** A chat_message or hut_message signal in the shape the API returns messages in. */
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
