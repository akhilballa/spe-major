const express = require('express')
const registerUser = require('../controller/registerUser')
const checkEmail = require('../controller/checkEmail')
const checkPassword = require('../controller/checkPassword')
const userDetails = require('../controller/userDetails')
const updateUserDetails = require('../controller/updateUserDetails')
const searchUser = require('../controller/searchUser')
const requireAuth = require('../middleware/requireAuth')

const router = express.Router()

router.post('/register', registerUser)
router.post('/email', checkEmail)
router.post('/password', checkPassword)

router.get('/user-details', requireAuth, userDetails)
router.post('/update-user', requireAuth, updateUserDetails)
router.post('/search-user', requireAuth, searchUser)

module.exports = router
