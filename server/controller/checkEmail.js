const UserModel = require('../models/UserModel')
const { isText } = require('../helpers/validate')

async function checkEmail(request, response) {
    try {
        const { email } = request.body

        if (!isText(email)) {
            return response.status(400).json({ message: 'Provide an email', error: true })
        }

        const user = await UserModel.findOne({ email }).select('name profile_pic')

        if (!user) {
            return response.status(400).json({ message: 'User does not exist', error: true })
        }

        return response.status(200).json({ message: 'Email verified', success: true, data: user })
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true })
    }
}

module.exports = checkEmail
