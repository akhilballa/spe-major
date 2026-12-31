const UserModel = require('../models/UserModel')

const MAX_RESULTS = 50

async function searchUser(request, response) {
    try {
        const { search = '' } = request.body

        if (typeof search !== 'string') {
            return response.status(400).json({ message: 'Search must be text', error: true })
        }

        // Escaped so that characters such as "(" or "." match literally.
        const query = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')

        const users = await UserModel.find({ $or: [{ name: query }, { email: query }] })
            .select('-password')
            .limit(MAX_RESULTS)

        return response.json({ message: 'all user', data: users, success: true })
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true })
    }
}

module.exports = searchUser
