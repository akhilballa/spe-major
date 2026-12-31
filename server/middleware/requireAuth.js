const getUserDetailsFromToken = require('../helpers/getUserDetailsFromToken')

async function requireAuth(request, response, next) {
    try {
        const [scheme, token] = (request.headers.authorization || '').split(' ')
        const user = scheme === 'Bearer' ? await getUserDetailsFromToken(token) : null

        if (!user) {
            return response.status(401).json({ message: 'Please log in again', error: true })
        }

        request.user = user
        next()
    } catch (error) {
        next(error)
    }
}

module.exports = requireAuth
