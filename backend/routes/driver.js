const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Driver = require("../models/driver");
const authMiddleware = require("../middleware/authMiddleware");
require("dotenv").config();

const router = express.Router();

// ✅ Driver Register (license & insurance as text)
router.post("/register", async (req, res) => {
  try {
    let {
      name,
      email,
      phone,
      password,
      vehicle,
      licenseNumber,
      insuranceNumber,
    } = req.body;

    if (
      !name ||
      !email ||
      !phone ||
      !password ||
      !vehicle ||
      !licenseNumber ||
      !insuranceNumber
    ) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Parse vehicle if it's a JSON string
    if (typeof vehicle === "string") {
      try {
        vehicle = JSON.parse(vehicle);
      } catch (err) {
        return res.status(400).json({ message: "Invalid vehicle format" });
      }
    }

    const existingDriver = await Driver.findOne({ email });
    if (existingDriver)
      return res.status(400).json({ message: "Driver already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const driver = new Driver({
      name,
      email,
      phone,
      password: hashedPassword,
      vehicle,
      documents: {
        license: licenseNumber,
        insurance: insuranceNumber,
      },
      status: "pending",
    });

    await driver.save();

    res.status(201).json({
      message: "Driver registered successfully. Pending approval.",
      driver: {
        id: driver._id,
        name: driver.name,
        email: driver.email,
        phone: driver.phone,
        vehicle: driver.vehicle,
        status: driver.status,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Driver Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const driver = await Driver.findOne({ email });
    if (!driver)
      return res.status(400).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, driver.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign(
      { id: driver._id, role: "driver" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      driver: {
        id: driver._id,
        name: driver.name,
        email: driver.email,
        status: driver.status,
        isAvailable: driver.isAvailable,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Get Driver Profile
router.get("/profile", authMiddleware, async (req, res) => {
  try {
    const driver = await Driver.findById(req.user).select("-password");
    if (!driver) return res.status(404).json({ message: "Driver not found" });
    res.json(driver);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/nearby", async (req, res) => {
  try {
    const { lat, lng, radius } = req.body;

    if (!lat || !lng) {
      return res
        .status(400)
        .json({ message: "Latitude and longitude required" });
    }

    const drivers = await Driver.aggregate([
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          distanceField: "distance",
          spherical: true,
          maxDistance: (radius || 5) * 1000, // default 5 km
          query: { isAvailable: true, status: "approved" },
        },
      },
      { $project: { name: 1, email: 1, phone: 1, vehicle: 1, distance: 1 } },
    ]);

    res.json({ message: "Nearby drivers fetched", drivers });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// // ✅ Update driver profile
// router.put("/update", authMiddleware, async (req, res) => {
//   try {
//     const driverId = req.user.id; // from token (authMiddleware should set req.user)
//     const updates = req.body;

//     // Update driver and return new document
//     const driver = await Driver.findByIdAndUpdate(driverId, updates, {
//       new: true,
//       runValidators: true,
//     });

//     if (!driver) {
//       return res.status(404).json({ message: "Driver not found" });
//     }

//     res.json(driver);
//   } catch (err) {
//     console.error("Update error:", err);
//     res.status(500).json({ message: "Server error while updating profile" });
//   }
// });




// ✅ Update Availability (only if approved)
router.put("/availability", authMiddleware, async (req, res) => {
  try {
    const { isAvailable } = req.body;
    const driver = await Driver.findById(req.user);

    if (!driver) return res.status(404).json({ message: "Driver not found" });
    if (driver.status !== "approved")
      return res.status(403).json({ message: "Not approved yet" });

    driver.isAvailable = isAvailable;
    await driver.save();

    res.json({
      message: "Availability updated",
      isAvailable: driver.isAvailable,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
