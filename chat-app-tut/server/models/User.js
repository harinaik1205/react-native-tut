const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  pin: { type: String },
  firstName: { type: String },
  lastName: { type: String },
  email: { type: String, unique: true },
  createdAt: { type: Date, default: Date.now },
});

userSchema.methods.comparePin = async function (candidatePin) {
  return bcrypt.compare(candidatePin, this.pin);
};

module.exports = mongoose.model("User", userSchema);
