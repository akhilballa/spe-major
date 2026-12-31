const express = require('express')
const http = require('http')
const mongoose = require('mongoose')
const { Server } = require('socket.io')
const { createAdapter } = require('@socket.io/redis-adapter')
const { createClient } = require('redis')
const getUserDetailsFromToken = require('../helpers/getUserDetailsFromToken')
const getConversation = require('../helpers/getConversation')
const { isOptionalUrl } = require('../helpers/validate')
const UserModel = require('../models/UserModel')
const { ConversationModel, MessageModel } = require('../models/ConversationModel')

const MAX_TEXT_LENGTH = 5000

// The quoted message shown above a reply.
const QUOTE = { path: 'replyTo', select: 'text imageUrl videoUrl msgByUserId deleted' }

const app = express()
const server = http.createServer(app)

// WebSocket only. Without the HTTP long-polling fallback a client keeps one connection
// to one server, so several backend replicas work without sticky sessions.
const io = new Server(server, {
    transports: ['websocket'],
    cors: { origin: process.env.FRONTEND_URL || '*' }
})

// With several backend replicas, Redis carries events between them.
async function connectRedis() {
    if (!process.env.REDIS_URL) return

    const pubClient = createClient({ url: process.env.REDIS_URL })
    const subClient = pubClient.duplicate()
    for (const client of [pubClient, subClient]) {
        client.on('error', (error) => console.error('Redis error', error.message))
    }

    await Promise.all([pubClient.connect(), subClient.connect()])
    io.adapter(createAdapter(pubClient, subClient))
}

const findConversation = (userA, userB) =>
    ConversationModel.findOne({
        $or: [
            { sender: userA, receiver: userB },
            { sender: userB, receiver: userA }
        ]
    })

async function sendOnlineUsers() {
    const sockets = await io.fetchSockets()
    io.emit('onlineUser', [...new Set(sockets.map((socket) => socket.data.userId))])
}

async function sendConversations(...userIds) {
    for (const userId of new Set(userIds)) {
        io.to(userId).emit('conversation', await getConversation(userId))
    }
}

// Marks everything the partner sent to this user as delivered or seen, and tells the partner.
async function markMessages(conversation, userId, partnerId, status) {
    const pending = { _id: { $in: conversation.messages }, msgByUserId: partnerId, [status]: { $ne: true } }
    const messageIds = await MessageModel.find(pending).distinct('_id')
    if (!messageIds.length) return false

    // A seen message has also been delivered.
    await MessageModel.updateMany(
        { _id: { $in: messageIds } },
        { $set: { delivered: true, [status]: true } }
    )
    io.to(partnerId).emit('message status', { userId, messageIds, status })
    return true
}

async function saveLastSeen(userId) {
    const otherConnections = await io.in(userId).fetchSockets()
    if (otherConnections.length) return

    const lastSeen = new Date()
    await UserModel.updateOne({ _id: userId }, { lastSeen })
    io.emit('last seen', { userId, lastSeen })
}

// Reject the connection unless it carries a valid login token.
io.use(async (socket, next) => {
    try {
        const user = await getUserDetailsFromToken(socket.handshake.auth.token)
        if (!user) return next(new Error('unauthorized'))

        socket.data.userId = user._id.toString()
        next()
    } catch (error) {
        console.error('Socket login failed', error)
        next(new Error('server error'))
    }
})

io.on('connection', (socket) => {
    // The sender is always the logged-in user, never something the browser sends.
    const { userId } = socket.data

    // One failing event must not take the server down.
    const on = (event, handler) => {
        socket.on(event, async (...args) => {
            // The reply callback comes last, and an event may carry no payload.
            const respond = typeof args[args.length - 1] === 'function' ? args.pop() : () => {}
            const [payload] = args
            try {
                respond({ success: true, ...(await handler(payload)) })
            } catch (error) {
                console.error(`Socket event "${event}" failed`, error)
                respond({ error: true, message: 'Something went wrong' })
            }
        })
    }

    // Open a chat: who it is with, and the messages so far.
    on('message-page', async (partnerId) => {
        if (!mongoose.isValidObjectId(partnerId)) return

        const partner = await UserModel.findById(partnerId).select('name email profile_pic lastSeen')
        if (!partner) return

        const conversation = await findConversation(userId, partnerId)
            .populate({ path: 'messages', populate: QUOTE })

        socket.emit('message-user', partner)
        socket.emit('message', { userId: partnerId, messages: conversation?.messages || [] })
    })

    on('new message', async (data) => {
        const { receiver, text = '', imageUrl = '', videoUrl = '', replyTo } = data || {}

        const isValid = mongoose.isValidObjectId(receiver) &&
            typeof text === 'string' && text.length <= MAX_TEXT_LENGTH &&
            isOptionalUrl(imageUrl) && isOptionalUrl(videoUrl) &&
            (text.trim() || imageUrl || videoUrl)

        if (!isValid || !(await UserModel.exists({ _id: receiver }))) {
            return { success: false, error: true, message: 'Message could not be sent' }
        }

        const conversation = await findConversation(userId, receiver) ||
            await ConversationModel.create({ sender: userId, receiver })

        // Only a message from this same chat can be quoted.
        if (replyTo && !conversation.messages.some((id) => id.toString() === replyTo)) {
            return { success: false, error: true, message: 'The message you replied to was not found' }
        }

        const isNoteToSelf = receiver === userId
        const message = await MessageModel.create({
            text,
            imageUrl,
            videoUrl,
            replyTo: replyTo || undefined,
            delivered: isNoteToSelf,
            seen: isNoteToSelf,
            msgByUserId: userId
        })
        await message.populate(QUOTE)
        await ConversationModel.updateOne({ _id: conversation._id }, { $push: { messages: message._id } })

        // Each side is told which chat the message belongs to, so it can't show up in another one.
        io.to(userId).emit('new message', { userId: receiver, message })
        if (!isNoteToSelf) {
            io.to(receiver).emit('new message', { userId, message })
        }

        await sendConversations(userId, receiver)
    })

    on('sidebar', async () => {
        socket.emit('conversation', await getConversation(userId))
    })

    on('seen', async (partnerId) => {
        if (!mongoose.isValidObjectId(partnerId)) return

        const conversation = await findConversation(userId, partnerId)
        if (!conversation) return

        if (await markMessages(conversation, userId, partnerId, 'seen')) {
            await sendConversations(userId, partnerId)
        }
    })

    // Sent by the browser when messages have reached it. Without a partner it covers every
    // chat, for messages that arrived while this user was offline.
    on('delivered', async (partnerId) => {
        if (partnerId && !mongoose.isValidObjectId(partnerId)) return

        const conversations = partnerId
            ? [await findConversation(userId, partnerId)].filter(Boolean)
            : await ConversationModel.find({ $or: [{ sender: userId }, { receiver: userId }] })

        for (const conversation of conversations) {
            const sender = conversation.sender.toString()
            const partner = sender === userId ? conversation.receiver.toString() : sender

            if (await markMessages(conversation, userId, partner, 'delivered')) {
                await sendConversations(partner)
            }
        }
    })

    on('typing', (partnerId) => {
        if (!mongoose.isValidObjectId(partnerId) || partnerId === userId) return
        io.to(partnerId).emit('typing', { userId })
    })

    on('delete message', async (messageId) => {
        const refused = { success: false, error: true, message: 'Message could not be deleted' }
        if (!mongoose.isValidObjectId(messageId)) return refused

        // Matching on the author means people can only delete their own messages.
        const message = await MessageModel.findOneAndUpdate(
            { _id: messageId, msgByUserId: userId },
            { $set: { deleted: true, text: '', imageUrl: '', videoUrl: '' }, $unset: { replyTo: 1 } }
        )
        if (!message) return refused

        const conversation = await ConversationModel.findOne({ messages: message._id })
        if (!conversation) return

        const sender = conversation.sender.toString()
        const partnerId = sender === userId ? conversation.receiver.toString() : sender

        io.to(userId).emit('message deleted', { userId: partnerId, messageId })
        if (partnerId !== userId) {
            io.to(partnerId).emit('message deleted', { userId, messageId })
        }
        await sendConversations(userId, partnerId)
    })

    const refreshOnlineUsers = () =>
        sendOnlineUsers().catch((error) => console.error('Could not send online users', error))

    // Another tab or device of the same user may still be connected, so the list is
    // rebuilt from live connections instead of removing this user.
    socket.on('disconnect', () => {
        saveLastSeen(userId).catch((error) => console.error('Could not save last seen', error))
        refreshOnlineUsers()
    })

    socket.join(userId)
    refreshOnlineUsers()
})

module.exports = { app, server, io, connectRedis }
