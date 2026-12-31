require('dotenv').config()
const express = require('express')
const cors = require('cors')
const connectDB = require('./config/connectDB')
const router = require('./routes/index')
const { app, server, connectRedis } = require('./socket/index')

const PORT = process.env.PORT || 8080

app.use(cors({ origin: process.env.FRONTEND_URL || '*' }))
app.use(express.json())

app.get('/', (request, response) => {
    response.json({ message: 'Server running at ' + PORT })
})

app.use('/api', router)

async function start() {
    if (!process.env.JWT_SECRET_KEY) throw new Error('JWT_SECRET_KEY is not set')

    await connectDB()
    await connectRedis()
    server.listen(PORT, () => console.log('server running at ' + PORT))
}

// Exit on failure so Docker or Kubernetes restarts the container.
start().catch((error) => {
    console.error('Could not start the server:', error.message)
    process.exit(1)
})
