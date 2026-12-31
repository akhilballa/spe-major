function userDetails(request, response) {
    return response.status(200).json({ message: 'user details', data: request.user })
}

module.exports = userDetails
