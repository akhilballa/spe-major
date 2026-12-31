const UserModel = require('../models/UserModel')
const { isText, isOptionalUrl } = require('../helpers/validate')

async function updateUserDetails(request, response) {
    try {
        const { name, profile_pic } = request.body

        if (!isText(name) || !isOptionalUrl(profile_pic)) {
            return response.status(400).json({ message: 'Provide a name', error: true })
        }

        const user = await UserModel.findByIdAndUpdate(
            request.user._id,
            { name, profile_pic },
            { returnDocument: 'after' }
        ).select('-password')

        return response.json({ message: 'User updated successfully', data: user, success: true })
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true })
    }
}

module.exports = updateUserDetails
