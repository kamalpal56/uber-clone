const express=require("express");
const jwt = require("jsonwebtoken");
const bcrypt=require("bcrypt");
const User=require("../models/user");
const authMiddleware = require("../middleware/authMiddleware");
const router = express.Router();
router.post("/register",async (req,res)=>{
    const {name,email,phone,password}=req.body;
    try {
      let user = await User.findOne({ email });
      if (user) return res.status(400).json({ message: "User already exists" });
      const salting = await bcrypt.genSalt(10);
      const hashpassword = await bcrypt.hash(password, salting);
      user = new User({ name, email, phone, password: hashpassword });
      await user.save();

      res.status(201).json({ message: "User registered successfully" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server error" });
    }
});

router.post("/login",async (req,res)=>{
    const {email,password}=req.body;
    try {
      const user = await User.findOne({ email });
      if (!user)
        return res.status(400).json({ message: "Invalid credentials" });
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch)
        return res.status(400).json({ message: "Invalid credentials" });

      const token = jwt.sign({ id: user._id , role:"user"}, process.env.JWT_SECRET, {
        expiresIn: "7d",
      });

      res.json({
        token,
        user: { id: user._id, name: user.name, email: user.email },
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server error" });
    }
});



router.get("/profile", authMiddleware, async (req, res) => {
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

