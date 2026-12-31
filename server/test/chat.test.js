const { test, before, after, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const path = require('node:path')
const jwt = require('jsonwebtoken')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { io: connect } = require('socket.io-client')

const PORT = 18080
const URL = `http://localhost:${PORT}`
const JWT_SECRET_KEY = 'test-only-key'

let mongo, server, users
let sockets = []
let run = 0

// Runs the real server process, so a crash shows up as a failing test.
before(async () => {
    mongo = await MongoMemoryServer.create()
    server = spawn('node', ['index.js'], {
        cwd: path.join(__dirname, '..'),
        env: { ...process.env, PORT, JWT_SECRET_KEY, MONGODB_URI: mongo.getUri('chat'), FRONTEND_URL: '', REDIS_URL: '' },
        stdio: ['ignore', 'pipe', 'inherit']
    })
    await new Promise((resolve, reject) => {
        server.stdout.on('data', (chunk) => String(chunk).includes('server running') && resolve())
        server.on('exit', () => reject(new Error('server exited')))
    })
})

after(async () => {
    server?.kill()
    await mongo?.stop()
})

async function api(route, { body, token } = {}) {
    const response = await fetch(`${URL}/api/${route}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: body && JSON.stringify(body)
    })
    return { status: response.status, body: await response.json() }
}

async function createUser(name) {
    const email = `${name}${run}@example.com`
    const registered = await api('register', { body: { name, email, password: 'pw-' + name } })
    const _id = registered.body.data._id
    const login = await api('password', { body: { userId: _id, password: 'pw-' + name } })
    return { _id, name, email, token: login.body.token, registered }
}

const next = (socket, event, matches = () => true) =>
    new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no "${event}" event`)), 3000)
        socket.on(event, function listener(data) {
            if (!matches(data)) return
            clearTimeout(timer)
            socket.off(event, listener)
            resolve(data)
        })
    })

async function join(user, options = {}) {
    const socket = connect(URL, { transports: ['websocket'], forceNew: true, auth: { token: user.token }, ...options })
    sockets.push(socket)
    await next(socket, 'connect')
    return socket
}

beforeEach(async () => {
    run += 1
    users = {}
    for (const name of ['Asha', 'Bala', 'Chitra']) users[name] = await createUser(name)
})

afterEach(() => {
    sockets.forEach((socket) => socket.disconnect())
    sockets = []
})

test('a message says which chat it belongs to, for both people', async () => {
    const { Asha, Bala, Chitra } = users
    const [asha, bala, chitra] = await Promise.all([join(Asha), join(Bala), join(Chitra)])

    const atAsha = next(asha, 'new message')
    const atChitra = next(chitra, 'new message')
    let balaGotIt = false
    bala.on('new message', () => { balaGotIt = true })

    chitra.emit('new message', { receiver: Asha._id, text: 'hi from C' })

    assert.equal((await atAsha).userId, Chitra._id)
    assert.equal((await atChitra).userId, Asha._id)
    assert.equal(balaGotIt, false)
})

test('nobody can send a message as someone else', async () => {
    const { Asha, Bala, Chitra } = users
    const [asha, chitra] = await Promise.all([join(Asha), join(Chitra)])

    const received = next(asha, 'new message')
    chitra.emit('new message', { sender: Bala._id, msgByUserId: Bala._id, receiver: Asha._id, text: 'I am Bala' })

    const { userId, message } = await received
    assert.equal(userId, Chitra._id)
    assert.equal(message.msgByUserId, Chitra._id)
})

test('nobody can read another person\'s chat list', async () => {
    const { Asha, Bala, Chitra } = users
    const [asha, chitra] = await Promise.all([join(Asha), join(Chitra)])
    await asha.emitWithAck('new message', { receiver: Bala._id, text: 'private' })

    const list = next(chitra, 'conversation')
    chitra.emit('sidebar', Asha._id)
    assert.deepEqual(await list, [])
})

test('password hashes never leave the server', async () => {
    const { Asha, Bala } = users
    const asha = await join(Asha)

    const list = next(asha, 'conversation')
    asha.emit('new message', { receiver: Bala._id, text: 'hello' })

    const responses = [
        await list,
        Asha.registered.body,
        await api('email', { body: { email: Asha.email } }),
        await api('user-details', { token: Asha.token }),
        await api('search-user', { token: Asha.token, body: { search: '' } }),
        await api('update-user', { token: Asha.token, body: { name: 'Asha R', profile_pic: '' } })
    ]
    for (const response of responses) {
        assert.doesNotMatch(JSON.stringify(response), /password"|\$2[aby]\$/)
    }
})

test('bad and expired tokens are refused and the server stays up', async () => {
    const expired = jwt.sign({ id: users.Asha._id }, JWT_SECRET_KEY, { expiresIn: -10 })

    for (const token of [undefined, 'nonsense', expired]) {
        const socket = connect(URL, { transports: ['websocket'], forceNew: true, auth: { token } })
        sockets.push(socket)
        assert.equal((await next(socket, 'connect_error')).message, 'unauthorized')
        assert.equal((await api('user-details', { token })).status, 401)
    }
    assert.equal((await api('user-details', { token: users.Asha.token })).status, 200)
})

test('malformed events and requests are refused and the server stays up', async () => {
    const { Asha, Bala } = users
    const asha = await join(Asha)

    for (const data of [null, {}, { receiver: 'x', text: 'a' }, { receiver: Bala._id, text: ' ' },
        { receiver: Bala._id, text: { $ne: 1 } }, { receiver: Bala._id, imageUrl: 'javascript:alert(1)' }]) {
        assert.equal((await asha.emitWithAck('new message', data)).error, true)
    }
    for (const event of ['message-page', 'seen']) {
        assert.ok(await asha.emitWithAck(event, 'not-an-id'))
    }

    assert.equal((await api('email', { body: { email: { $ne: null } } })).status, 400)
    assert.equal((await api('password', { body: { userId: 'x', password: 'y' } })).status, 400)
    assert.equal((await api('search-user', { body: { search: '' } })).status, 401)
    assert.equal((await api('search-user', { token: Asha.token, body: { search: '(' } })).status, 200)
})

test('images, history and unread counts work', async () => {
    const { Asha, Bala } = users
    const [asha, bala] = await Promise.all([join(Asha), join(Bala)])
    const imageUrl = 'https://example.com/cat.png'

    const unread = next(bala, 'conversation')
    asha.emit('new message', { receiver: Bala._id, text: 'look', imageUrl })
    assert.equal((await unread)[0].unseenMsg, 1)

    const history = next(bala, 'message')
    bala.emit('message-page', Asha._id)
    const { userId, messages } = await history
    assert.equal(userId, Asha._id)
    assert.deepEqual(messages.map((message) => [message.text, message.imageUrl]), [['look', imageUrl]])

    const read = next(bala, 'conversation')
    bala.emit('seen', Asha._id)
    assert.equal((await read)[0].unseenMsg, 0)
})

test('a user stays online until their last tab closes', async () => {
    const { Asha, Bala } = users
    const bala = await join(Bala)
    const tab1 = await join(Asha)
    const tab2 = await join(Asha)

    const afterFirst = next(bala, 'onlineUser')
    tab1.disconnect()
    assert.ok((await afterFirst).includes(Asha._id))

    const afterLast = next(bala, 'onlineUser', (ids) => !ids.includes(Asha._id))
    tab2.disconnect()
    await afterLast
})

test('only WebSocket connections are accepted', async () => {
    const socket = connect(URL, { transports: ['polling'], forceNew: true, reconnection: false, auth: { token: users.Asha.token } })
    sockets.push(socket)
    await next(socket, 'connect_error')

    const ws = await join(users.Asha)
    assert.equal(ws.io.engine.transport.name, 'websocket')
})

test('ticks go from sent to delivered to read', async () => {
    const { Asha, Bala } = users
    const asha = await join(Asha)

    // Bala is offline, so the message is only sent.
    const sent = next(asha, 'new message')
    asha.emit('new message', { receiver: Bala._id, text: 'hi' })
    const { message } = await sent
    assert.deepEqual([message.delivered, message.seen], [false, false])

    const bala = await join(Bala)
    for (const [event, payload, status] of [['delivered', undefined, 'delivered'], ['seen', Asha._id, 'seen']]) {
        const update = next(asha, 'message status')
        bala.emit(event, payload)
        assert.deepEqual(await update, { userId: Bala._id, messageIds: [message._id], status })
    }

    const history = next(asha, 'message')
    asha.emit('message-page', Bala._id)
    const [stored] = (await history).messages
    assert.deepEqual([stored.delivered, stored.seen], [true, true])
})

test('nobody can mark messages in other people\'s chats, or their own, as read', async () => {
    const { Asha, Bala, Chitra } = users
    const [asha, chitra] = await Promise.all([join(Asha), join(Chitra)])
    await asha.emitWithAck('new message', { receiver: Bala._id, text: 'hi' })

    await chitra.emitWithAck('seen', Asha._id)
    await chitra.emitWithAck('delivered')
    await asha.emitWithAck('seen', Bala._id)
    await asha.emitWithAck('delivered')

    const history = next(asha, 'message')
    asha.emit('message-page', Bala._id)
    const [stored] = (await history).messages
    assert.deepEqual([stored.delivered, stored.seen], [false, false])
})

test('typing reaches only the partner', async () => {
    const { Asha, Bala, Chitra } = users
    const [asha, bala, chitra] = await Promise.all([join(Asha), join(Bala), join(Chitra)])
    let chitraGotIt = false
    chitra.on('typing', () => { chitraGotIt = true })

    const typing = next(bala, 'typing')
    asha.emit('typing', Bala._id)
    assert.deepEqual(await typing, { userId: Asha._id })
    assert.equal(chitraGotIt, false)
})

test('last seen is saved when the last tab closes', async () => {
    const { Asha, Bala } = users
    const bala = await join(Bala)
    const asha = await join(Asha)
    const before = Date.now()

    const update = next(bala, 'last seen', (data) => data.userId === Asha._id)
    asha.disconnect()
    const { lastSeen } = await update
    assert.ok(new Date(lastSeen) >= before)

    const partner = next(bala, 'message-user')
    bala.emit('message-page', Asha._id)
    assert.equal((await partner).lastSeen, lastSeen)
})

test('a reply carries the quoted message, only from the same chat', async () => {
    const { Asha, Bala, Chitra } = users
    const [asha, bala] = await Promise.all([join(Asha), join(Bala)])

    const first = next(bala, 'new message')
    asha.emit('new message', { receiver: Bala._id, text: 'lunch?' })
    const { message } = await first

    const reply = next(asha, 'new message', (data) => data.message.text === 'yes')
    bala.emit('new message', { receiver: Asha._id, text: 'yes', replyTo: message._id })
    assert.equal((await reply).message.replyTo.text, 'lunch?')

    for (const replyTo of [message._id, 'not-an-id', { $ne: null }]) {
        const response = await asha.emitWithAck('new message', { receiver: Chitra._id, text: 'leak', replyTo })
        assert.equal(response.error, true)
    }
})

test('delete for everyone wipes the message, and only its author can do it', async () => {
    const { Asha, Bala } = users
    const [asha, bala] = await Promise.all([join(Asha), join(Bala)])

    const received = next(bala, 'new message')
    asha.emit('new message', { receiver: Bala._id, text: 'oops', imageUrl: 'https://example.com/a.png' })
    const messageId = (await received).message._id
    await bala.emitWithAck('new message', { receiver: Asha._id, text: 'what?', replyTo: messageId })

    assert.equal((await bala.emitWithAck('delete message', messageId)).error, true)
    assert.equal((await asha.emitWithAck('delete message', 'not-an-id')).error, true)

    const atBala = next(bala, 'message deleted')
    const atAsha = next(asha, 'message deleted')
    assert.equal((await asha.emitWithAck('delete message', messageId)).success, true)
    assert.deepEqual(await atBala, { userId: Asha._id, messageId })
    assert.deepEqual(await atAsha, { userId: Bala._id, messageId })

    const history = next(bala, 'message')
    bala.emit('message-page', Asha._id)
    const { messages } = await history
    assert.equal(messages[0].deleted, true)
    assert.doesNotMatch(JSON.stringify(messages), /oops|a\.png/)
    assert.equal(messages[1].replyTo.deleted, true)
})
