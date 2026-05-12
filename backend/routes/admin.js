const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const Admin = require("../models/admin");
const Driver = require("../models/driver");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name,email, password } = req.body;
    if (!email || !password||!name)
      return res
        .status(400)
        .json({ message: "all feild are required" });

    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin)
      return res.status(400).json({ message: "Admin already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const admin = new Admin({name, email, password: hashedPassword });
    await admin.save();

    res
      .status(201)
      .json({
        message: "Admin created successfully",
        admin: { id: admin._id, email: admin.email },
      });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Admin Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await Admin.findOne({ email });

    if (!admin) return res.status(400).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign(
      { id: admin._id, role: "admin" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({ token, admin: { id: admin._id, email: admin.email } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Get All Drivers (Admin only)
router.get("/drivers", authMiddleware, async (req, res) => {
  try {
    if (req.role !== "admin")
      return res.status(403).json({ message: "Access denied" });
    //  let x=req.user;
    const drivers = await Driver.find().select("-password");
    res.json(drivers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Approve or Reject Driver
router.put("/verify-driver/:id", authMiddleware, async (req, res) => {
  try {
    if (req.role !== "admin")
      return res.status(403).json({ message: "Access denied" });

    const { status } = req.body; // "approved" or "rejected"
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const driver = await Driver.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!driver) return res.status(404).json({ message: "Driver not found" });

    res.json({ message: `Driver ${status} successfully`, driver });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Delete Driver (Optional)
router.delete("/delete-driver/:id", authMiddleware, async (req, res) => {
  try {
    if (req.role !== "admin")
      return res.status(403).json({ message: "Access denied" });

    await Driver.findByIdAndDelete(req.params.id);
    res.json({ message: "Driver removed successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
