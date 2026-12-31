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
        socket.on(event, async (payload, reply) => {
            const respond = typeof reply === 'function' ? reply : () => {}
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

        const partner = await UserModel.findById(partnerId).select('name email profile_pic')
        if (!partner) return

        const conversation = await findConversation(userId, partnerId).populate('messages')

        socket.emit('message-user', partner)
        socket.emit('message', { userId: partnerId, messages: conversation?.messages || [] })
    })

    on('new message', async (data) => {
        const { receiver, text = '', imageUrl = '', videoUrl = '' } = data || {}

        const isValid = mongoose.isValidObjectId(receiver) &&
            typeof text === 'string' && text.length <= MAX_TEXT_LENGTH &&
            isOptionalUrl(imageUrl) && isOptionalUrl(videoUrl) &&
            (text.trim() || imageUrl || videoUrl)

        if (!isValid || !(await UserModel.exists({ _id: receiver }))) {
            return { success: false, error: true, message: 'Message could not be sent' }
        }

        const message = await MessageModel.create({ text, imageUrl, videoUrl, msgByUserId: userId })

        const conversation = await findConversation(userId, receiver) ||
            await ConversationModel.create({ sender: userId, receiver })
        await ConversationModel.updateOne({ _id: conversation._id }, { $push: { messages: message._id } })

        // Each side is told which chat the message belongs to, so it can't show up in another one.
        io.to(userId).emit('new message', { userId: receiver, message })
        if (receiver !== userId) {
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

        const { modifiedCount } = await MessageModel.updateMany(
            { _id: { $in: conversation.messages }, msgByUserId: partnerId, seen: false },
            { $set: { seen: true } }
        )

        if (modifiedCount) await sendConversations(userId, partnerId)
    })

    const refreshOnlineUsers = () =>
        sendOnlineUsers().catch((error) => console.error('Could not send online users', error))

    // Another tab or device of the same user may still be connected, so the list is
    // rebuilt from live connections instead of removing this user.
    socket.on('disconnect', refreshOnlineUsers)

    socket.join(userId)
    refreshOnlineUsers()
})

module.exports = { app, server, io, connectRedis }
