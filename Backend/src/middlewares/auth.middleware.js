const jwt = require("jsonwebtoken")
const tokenBlaclistModel = require("../models/balcklist.model")

async function authUser(req, res, next) {
    // FIX 1: was "req.cookis.token" (typo) — correct is req.cookies.token
    const token = req.cookies.token

    // FIX 2: check for token BEFORE querying blacklist (avoid querying with undefined)
    if (!token) {
        return res.status(401).json({
            message: "Token not provided"
        })
    }

    const istokenBlacklisted = await tokenBlaclistModel.findOne({ token })
    if (istokenBlacklisted) {
        return res.status(401).json({
            message: "Token is invalid"
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        // FIX 3: attach decoded user to req so controllers can access req.user
        req.user = decoded
        next()
    }
    catch (err) {
        return res.status(401).json({
            message: "Invalid Token"
        })
    }

}
module.exports = { authUser }