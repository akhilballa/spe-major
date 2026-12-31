const jwt = require('jsonwebtoken')
const UserModel = require('../models/UserModel')

// Returns the user the token belongs to, or null if the token is missing, invalid or expired.
const getUserDetailsFromToken = async (token) => {
    if (!token) return null

    let decoded
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET_KEY)
    } catch {
        return null
    }

    return UserModel.findById(decoded.id).select('-password')
}

module.exports = getUserDetailsFromToken
