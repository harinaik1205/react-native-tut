const express = require("express");
const axios = require("axios");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const bcrypt = require("bcryptjs");

const router = express.Router();

const authMiddleWare = (req, res, next) => {
  const token = req.headers["authorization"]?.split(" ")[1];

  if (!token) return res.status(401).json({ error: "No token provided" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    res.status(403).json({ error: "Invalid token" });
  }
};

router.post("/send-otp", async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: "Phone number required." });

  try {
    const response = await axios.get(
      `https://2factor.in/API/V1/${process.env.TWOFACTOR_API_KEY}/SMS/${phone}/AUTOGEN`
    );

    console.log("send-otp", response.data);
    if (response.data.Status !== "Success") {
      return res.status(500).json({ error: "Failed to send OTP." });
    }

    res.status(201).json({ sessionId: response.data.Details });
  } catch (error) {
    res.status(500).json({ error: "Server Error" });
  }
});

router.post("/verify-otp", async (req, res) => {
  const { sessionId, otp, phone } = req.body;

  if (!sessionId || !otp || !phone) {
    return res.status(400).json({ error: "Missing fields." });
  }

  try {
    const response = await axios.get(
      `https://2factor.in/API/V1/${process.env.TWOFACTOR_API_KEY}/SMS/VERIFY/${sessionId}/${otp}`
    );
    console.log("verify otp", response);
    if (response.data.Status !== "Success") {
      return res.status(400).json({
        error: response.data.Details || "Invalid OTP.",
      });
    }

    let user = await User.findOne({ phone });

    if (!user) {
      user = new User({ phone });
      await user.save();
    }
    console.log("verify-otp user", user);

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET);
    console.log("token", token);

    res.json({
      token,
      user: {
        phone: user.phone,
        firstName: user?.firstName,
        email: user?.email,
      },
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error.response?.data || error.message);
    res.status(500).json({ error: "Server error." });
  }
});

router.post("/set-pin", authMiddleWare, async (req, res) => {
  const { pin } = req.body;
  if (!pin || pin.length !== 4) {
    return res.status(400).json({ error: "PIN must be 4 digits" });
  }

  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    user.pin = await bcrypt.hash(pin, 10);
    await user.save();
    res.status(201).json({ message: "PIN set successfully." });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/verify-pin", async (req, res) => {
  const { pin } = req.body;
  if (!pin || pin.length !== 4) {
    return res.status(400).json({ error: "PIN must be 4 digits" });
  }

  try {
    const user = User.findById(req.userId);
    if (!user || !(await bcrypt.compare(pin, user.pin))) {
      return res.status(400).json({ success: false, error: "Invalid PIN." });
    }
    res.status(200).json({ success: true });
  } catch (error) {}
});

router.post("/complete-profile", authMiddleWare, async (req, res) => {
  const { firstName, lastName, email } = req.body;
  if (!firstName || !email) {
    return res.status(400).json({ error: "Missing fields." });
  }

  try {
    const user = await User.findByIdAndUpdate(
      req.userId,
      {
        firstName,
        lastName,
        email,
      },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({ message: "Profile updated", user });
  } catch (error) {
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
