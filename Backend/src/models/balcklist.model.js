const mongoose = require("mongoose")


const blacklistTokenSchema = new mongoose.Schema({
    token: {
        type: String,
        required: [true, "token is required to be added into the blacklist"]
    }
}, {
    timestamps: true
})

const tokenBlaclistModel = mongoose.model("blacklisttokens", blacklistTokenSchema)

module.exports = tokenBlaclistModel