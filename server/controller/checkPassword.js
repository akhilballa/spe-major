const mongoose = require('mongoose')
const bcryptjs = require('bcryptjs')
const jwt = require('jsonwebtoken')
const UserModel = require('../models/UserModel')
const { isText } = require('../helpers/validate')

async function checkPassword(request, response) {
    try {
        const { password, userId } = request.body

        const user = isText(password) && isText(userId) && mongoose.isValidObjectId(userId)
            ? await UserModel.findById(userId)
            : null

        if (!user || !(await bcryptjs.compare(password, user.password))) {
            return response.status(400).json({ message: 'Incorrect password', error: true })
        }

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET_KEY, { expiresIn: '1d' })

        return response.status(200).json({ message: 'Login successful', token, success: true })
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true })
    }
}

module.exports = checkPassword
