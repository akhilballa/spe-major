const mongoose = require('mongoose')

async function connectDB() {
    mongoose.connection.on('error', (error) => console.error('MongoDB error', error))

    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected to MongoDB')
}

module.exports = connectDB
