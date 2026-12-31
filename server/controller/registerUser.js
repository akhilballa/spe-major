const bcryptjs = require('bcryptjs')
const UserModel = require('../models/UserModel')
const { isText, isOptionalUrl } = require('../helpers/validate')

const DUPLICATE_KEY = 11000

async function registerUser(request, response) {
    try {
        const { name, email, password, profile_pic } = request.body

        if (!isText(name) || !isText(email) || !isText(password) || !isOptionalUrl(profile_pic)) {
            return response.status(400).json({ message: 'Provide name, email and password', error: true })
        }

        const user = await UserModel.create({
            name,
            email,
            profile_pic,
            password: await bcryptjs.hash(password, 10)
        })

        return response.status(201).json({
            message: 'User created successfully',
            data: { _id: user._id, name: user.name, email: user.email, profile_pic: user.profile_pic },
            success: true
        })
    } catch (error) {
        if (error.code === DUPLICATE_KEY) {
            return response.status(400).json({ message: 'User already exists', error: true })
        }
        return response.status(500).json({ message: error.message || error, error: true })
    }
}

module.exports = registerUser
