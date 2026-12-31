const { ConversationModel } = require('../models/ConversationModel')

const PUBLIC_FIELDS = 'name email profile_pic'

// The sidebar list for one user: each conversation with its last message and unread count.
const getConversation = async (currentUserId) => {
    const conversations = await ConversationModel.find({
        $or: [{ sender: currentUserId }, { receiver: currentUserId }]
    })
        .sort({ updatedAt: -1 })
        .populate('messages')
        .populate('sender', PUBLIC_FIELDS)
        .populate('receiver', PUBLIC_FIELDS)

    return conversations.map((conversation) => ({
        _id: conversation._id,
        sender: conversation.sender,
        receiver: conversation.receiver,
        unseenMsg: conversation.messages.filter(
            (message) => !message.seen && message.msgByUserId.toString() !== currentUserId
        ).length,
        lastMsg: conversation.messages[conversation.messages.length - 1]
    }))
}

module.exports = getConversation
