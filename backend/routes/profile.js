const express = require("express");
const User = require("../models/user");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// ✅ Get Profile
router.get("/", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user).select("-password");
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Update Profile Info
router.put("/update", authMiddleware, async (req, res) => {
  const { name, phone, profilePicture } = req.body;
  try {
    const user = await User.findByIdAndUpdate(
      req.user,
      { name, phone, profilePicture },
      { new: true }
    ).select("-password");
    res.json({ message: "Profile updated successfully", user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Add Payment Method
router.post("/payment/add", authMiddleware, async (req, res) => {
  const { method } = req.body; // e.g., "Visa ****1234"
  try {
    const user = await User.findById(req.user);
    user.paymentMethods.push(method);
    await user.save();
    res.json({
      message: "Payment method added",
      paymentMethods: user.paymentMethods,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Remove Payment Method
router.delete("/payment/remove", authMiddleware, async (req, res) => {
  const { method } = req.body;
  try {
    const user = await User.findById(req.user);
    user.paymentMethods = user.paymentMethods.filter((m) => m !== method);
    await user.save();
    res.json({
      message: "Payment method removed",
      paymentMethods: user.paymentMethods,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
