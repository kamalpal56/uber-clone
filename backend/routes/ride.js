const express = require("express");
const Ride = require("../models/ride");
const authMiddleware = require("../middleware/authMiddleware");
const Driver = require("../models/driver"); 
const router = express.Router();

// ✅ Step 1: Calculate Fare & Show Ride Options
router.post("/estimate", authMiddleware, async (req, res) => {
  const { pickupLocation, dropoffLocation, distance } = req.body;
  try {
    // Basic fare calculation
    const baseFare = 30;
    const perKmRate = 12;
    const estimatedFare = baseFare + perKmRate * distance;

    const options = [
      { type: "Mini", fare: estimatedFare },
      { type: "Sedan", fare: estimatedFare * 1.2 },
      { type: "SUV", fare: estimatedFare * 1.5 },
    ];

    res.json({ message: "Estimated fares calculated", options });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Step 2: Confirm Booking
router.post("/book", authMiddleware, async (req, res) => {
  const { pickupLocation, dropoffLocation, distance, rideType } = req.body;
  try {
      if (req.role !== "user") {
        return res.status(403).json({ message: "Only riders can book a ride" });
      }
    // Fare calculation based on ride type
    const baseFare = 30;
    const perKmRate = 12;
    let fare = baseFare + perKmRate * distance;
    if (rideType === "Sedan") fare *= 1.2;
    if (rideType === "SUV") fare *= 1.5;

    const ride = new Ride({
      rider: req.user,
      pickupLocation,
      dropoffLocation,
      distance,
      estimatedFare: fare,
      rideType,
      status: "confirmed",
      estimatedArrival: "10 mins", // Mock value for now
    });

    await ride.save();
    res.json({ message: "Ride booked successfully", ride });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/pending", authMiddleware, async (req, res) => {
  try {
    if (req.role !== "driver") {
      return res
        .status(403)
        .json({ message: "Only drivers can access pending rides" });
    }

    const pendingRides = await Ride.find({ status: "confirmed", driver: null })
      .populate("rider", "name email")
      .sort({ createdAt: 1 }); // earliest first

    res.json({ message: "Pending rides fetched", rides: pendingRides });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}); 
// ✅ Step 3: Assign Driver (Mock for now)
router.put("/assign/:id", async (req, res) => {
  try {
    const { driverId } = req.body; // Pass driver ID from frontend/admin
    const ride = await Ride.findByIdAndUpdate(
      req.params.id,
      { driver: driverId, status: "assigned" },
      { new: true }
    );
    res.json({ message: "Driver assigned", ride });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/history", authMiddleware, async (req, res) => {
  try {
    const rides = await Ride.find({ rider: req.user })
      .populate("driver", "name email")
      .sort({ createdAt: -1 });

    res.json(rides);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});
router.get("/:id", async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id).populate("driver");
    if (!ride) return res.status(404).json({ message: "Ride not found" });
    res.json(ride);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/receipt/:id", authMiddleware, async (req, res) => {
  try {
    const ride = await Ride.findOne({
      _id: req.params.id,
      rider: req.user,
    }).populate("driver", "name email");

    if (!ride) return res.status(404).json({ message: "Ride not found" });

    const receipt = {
      rideId: ride._id,
      rider: req.user,
      driver: ride.driver.name,
      pickup: ride.pickup,
      dropoff: ride.dropoff,
      fare: ride.fare,
      status: ride.status,
      date: ride.createdAt,
    };

    res.json({ message: "Receipt generated", receipt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// Cancel a Ride
router.put("/cancel/:id", authMiddleware, async (req, res) => {
  try {
    const ride = await Ride.findOne({ _id: req.params.id, rider: req.user });

    if (!ride) return res.status(404).json({ message: "Ride not found" });

    if (ride.status !== "requested" && ride.status !== "accepted") {
      return res
        .status(400)
        .json({ message: "Cannot cancel ride at this stage" });
    }

    // Optional: Check if cancellation fees apply
    const currentTime = new Date();
    const timeDiff = (currentTime - ride.createdAt) / 60000; // difference in minutes
    let cancellationFee = 0;
    if (timeDiff > 5) {
      cancellationFee = ride.fare * 0.1; // 10% fee if cancelled after 5 mins
    }

    ride.status = "cancelled";
    ride.cancellationFee = cancellationFee;
    await ride.save();

    res.json({
      message: "Ride cancelled successfully",
      ride,
      cancellationFee,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/ride/update-location
router.post("/update-location", async (req, res) => {
  try {
    const { rideId, driverLocation } = req.body;

    const ride = await Ride.findById(rideId);
    if (!ride) {
      return res.status(404).json({ message: "Ride not found" });
    }

    // Save driver's live location
    ride.driverLocation = {
      lat: driverLocation.lat,
      lng: driverLocation.lng,
      updatedAt: new Date(),
    };

    await ride.save();

    res.status(200).json({ message: "Location updated successfully", ride });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


router.post("/rate/:rideId", authMiddleware, async (req, res) => {
  try {
    const { rating, review } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating must be 1 to 5" });
    }

    const ride = await Ride.findOne({
      _id: req.params.rideId,
      rider: req.user,
    });
    if (!ride) return res.status(404).json({ message: "Ride not found" });

    if (!ride.driver)
      return res.status(400).json({ message: "No driver assigned" });
    if (ride.status !== "completed")
      return res.status(400).json({ message: "Ride not completed yet" });

    // Update ride with rating and review
    ride.rating = rating;
    ride.review = review || "";
    await ride.save();

    // Update Driver's overall rating
    const driver = await Driver.findById(ride.driver);
    if (driver) {
      // Calculate new average rating
      driver.rating =
        (driver.rating * driver.ridesCompleted + rating) /
        (driver.ridesCompleted + 1);
      driver.ridesCompleted += 1;
      await driver.save();
    }

    res.json({ message: "Rating submitted successfully", ride });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


// Assign driver to ride (Admin or system only)
router.put("/assign/:rideId", async (req, res) => {
  try {
    const { driverId } = req.body;

    // Find ride and populate rider and driver info
    const ride = await Ride.findById(req.params.rideId)
      .populate("rider", "name email") // rider info
      .populate("driver", "name vehicle"); // optional, if driver exists

    if (!ride) return res.status(404).json({ message: "Ride not found" });
    if (ride.status !== "confirmed") {
      return res.status(400).json({ message: "Ride is not available" });
    }

    // Assign driver
    ride.driver = driverId;
    ride.status = "assigned";
    await ride.save();

    // Fetch driver details to send to rider
    const driver = await Driver.findById(driverId).select("name vehicle");

    // 🔥 Emit socket event to rider in ride room
    req.app.get("io").to(ride._id.toString()).emit("rideAssigned", {
      rideId: ride._id,
      driverId: driver._id,
      driverName: driver.name,
      vehicle: driver.vehicle,
    });

    res.json({ message: "Ride assigned", ride });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});




// router.post("/request", authMiddleware, async (req, res) => {
//   try {
//     if (req.role !== "user") {
//       return res.status(403).json({ message: "Only riders can request rides" });
//     }

//     const {
//       pickup,
//       destination,
//       pickupCoords,
//       destinationCoords,
//       rideType = "Mini",
//     } = req.body;

//     if (!pickup || !destination || !pickupCoords || !destinationCoords) {
//       return res.status(400).json({ message: "All location data required" });
//     }

//     // Calculate distance and fare (mock - replace with Google Maps API)
//     const mockDistance =
//       Math.sqrt(
//         Math.pow(destinationCoords.lat - pickupCoords.lat, 2) +
//           Math.pow(destinationCoords.lng - pickupCoords.lng, 2)
//       ) * 111; // Rough km conversion

//     // Use your existing fare calculation
//     const baseFare = 30;
//     const perKmRate = 12;
//     let estimatedFare = baseFare + perKmRate * mockDistance;

//     const multipliers = { Mini: 1, Sedan: 1.2, SUV: 1.5 };
//     estimatedFare *= multipliers[rideType] || 1;

//     // Create ride request (status: "pending" - waiting for drivers)
//     const ride = new Ride({
//       rider: req.user,
//       pickupLocation: pickup,
//       dropoffLocation: destination,
//       distance: mockDistance,
//       estimatedFare: estimatedFare,
//       rideType,
//       status: "pending", // Changed from "confirmed" to "pending"
//       estimatedArrival: `${Math.ceil(mockDistance * 2 + 5)} mins`,
//       // Note: You might want to add pickupCoords/destinationCoords to your Ride model
//     });

//     await ride.save();

//     res.json({
//       success: true,
//       message: "Ride requested successfully. Waiting for drivers...",
//       ride: {
//         id: ride._id,
//         pickup,
//         destination,
//         estimatedFare: estimatedFare.toFixed(2),
//         distance: mockDistance.toFixed(1),
//         rideType,
//         status: "pending",
//       },
//     });
//   } catch (error) {
//     console.error("Ride request error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to request ride",
//       error: error.message,
//     });
//   }
// });

// // ✅ NEW: Get available ride requests (for drivers to see)
// router.get("/available-requests", authMiddleware, async (req, res) => {
//   try {
//     if (req.role !== "driver") {
//       return res
//         .status(403)
//         .json({ message: "Only drivers can view ride requests" });
//     }

//     // Get driver's current location for distance calculation
//     const driver = await Driver.findById(req.user);
//     if (!driver || !driver.isAvailable || driver.status !== "approved") {
//       return res.status(400).json({ message: "Driver not available" });
//     }

//     // Find pending ride requests
//     const availableRides = await Ride.find({
//       status: "pending",
//       driver: null,
//     })
//       .populate("rider", "name phone rating")
//       .sort({ createdAt: 1 }); // Oldest first

//     // Add distance calculation for each ride (mock for now)
//     const ridesWithDistance = availableRides.map((ride) => {
//       // Mock distance calculation from driver to pickup
//       const mockDistanceToPickup = Math.random() * 10 + 1; // 1-11 km
//       const mockETA = Math.ceil(mockDistanceToPickup * 2); // minutes

//       return {
//         ...ride.toObject(),
//         distanceToPickup: mockDistanceToPickup.toFixed(1),
//         etaToPickup: `${mockETA} mins`,
//         potentialEarnings: ride.estimatedFare,
//       };
//     });

//     res.json({
//       success: true,
//       message: "Available ride requests",
//       requests: ridesWithDistance,
//     });
//   } catch (error) {
//     console.error("Get requests error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to get ride requests",
//       error: error.message,
//     });
//   }
// });

// // ✅ NEW: Driver picks a ride (sends request to rider)
// router.post("/pick-ride/:rideId", authMiddleware, async (req, res) => {
//   try {
//     if (req.role !== "driver") {
//       return res.status(403).json({ message: "Only drivers can pick rides" });
//     }

//     const driver = await Driver.findById(req.user);
//     if (!driver || !driver.isAvailable || driver.status !== "approved") {
//       return res.status(400).json({ message: "Driver not available" });
//     }

//     const ride = await Ride.findById(req.params.rideId).populate(
//       "rider",
//       "name phone"
//     );

//     if (!ride) {
//       return res.status(404).json({ message: "Ride request not found" });
//     }

//     if (ride.status !== "pending") {
//       return res.status(400).json({ message: "Ride no longer available" });
//     }

//     // Update ride status to "driver_requested" and assign driver
//     ride.driver = req.user;
//     ride.status = "driver_requested"; // New status: driver wants this ride
//     await ride.save();

//     // Make driver temporarily unavailable to prevent multiple picks
//     driver.isAvailable = false;
//     await driver.save();

//     res.json({
//       success: true,
//       message: "Ride pick request sent to rider",
//       ride: {
//         id: ride._id,
//         rider: ride.rider.name,
//         pickup: ride.pickupLocation,
//         destination: ride.dropoffLocation,
//         fare: ride.estimatedFare,
//         status: "driver_requested",
//       },
//     });

//     // TODO: Send push notification to rider about driver request
//   } catch (error) {
//     console.error("Pick ride error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to pick ride",
//       error: error.message,
//     });
//   }
// });

// // ✅ NEW: Get rider's ride status (to show driver requests)
// router.get("/my-ride-status", authMiddleware, async (req, res) => {
//   try {
//     if (req.role !== "user") {
//       return res
//         .status(403)
//         .json({ message: "Only riders can check ride status" });
//     }

//     // Find rider's active ride
//     const activeRide = await Ride.findOne({
//       rider: req.user,
//       status: { $in: ["pending", "driver_requested", "confirmed", "assigned"] },
//     })
//       .populate("driver", "name phone vehicle rating location")
//       .sort({ createdAt: -1 });

//     if (!activeRide) {
//       return res.json({
//         success: true,
//         message: "No active ride",
//         ride: null,
//       });
//     }

//     let responseData = {
//       id: activeRide._id,
//       pickup: activeRide.pickupLocation,
//       destination: activeRide.dropoffLocation,
//       fare: activeRide.estimatedFare,
//       rideType: activeRide.rideType,
//       status: activeRide.status,
//       createdAt: activeRide.createdAt,
//     };

//     // If driver has requested this ride, include driver details
//     if (activeRide.status === "driver_requested" && activeRide.driver) {
//       responseData.driverRequest = {
//         driverId: activeRide.driver._id,
//         driverName: activeRide.driver.name,
//         vehicle: activeRide.driver.vehicle,
//         rating: activeRide.driver.rating,
//         phone: activeRide.driver.phone,
//       };
//     }

//     // If ride is confirmed/assigned, include full driver details
//     if (activeRide.status === "confirmed" || activeRide.status === "assigned") {
//       responseData.driver = {
//         id: activeRide.driver._id,
//         name: activeRide.driver.name,
//         phone: activeRide.driver.phone,
//         vehicle: activeRide.driver.vehicle,
//         rating: activeRide.driver.rating,
//         location: activeRide.driver.location
//           ? {
//               lat: activeRide.driver.location.coordinates[1],
//               lng: activeRide.driver.location.coordinates[0],
//             }
//           : null,
//       };
//     }

//     res.json({
//       success: true,
//       message: "Ride status retrieved",
//       ride: responseData,
//     });
//   } catch (error) {
//     console.error("Get ride status error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to get ride status",
//       error: error.message,
//     });
//   }
// });

// // ✅ NEW: Rider accepts driver's request
// router.post("/accept-driver/:rideId", authMiddleware, async (req, res) => {
//   try {
//     if (req.role !== "user") {
//       return res
//         .status(403)
//         .json({ message: "Only riders can accept drivers" });
//     }

//     const ride = await Ride.findOne({
//       _id: req.params.rideId,
//       rider: req.user,
//       status: "driver_requested",
//     }).populate("driver", "name phone vehicle rating");

//     if (!ride) {
//       return res.status(404).json({ message: "Driver request not found" });
//     }

//     // Confirm the ride
//     ride.status = "confirmed";
//     await ride.save();

//     res.json({
//       success: true,
//       message: "Driver accepted! Your ride is confirmed.",
//       ride: {
//         id: ride._id,
//         status: "confirmed",
//         driver: {
//           name: ride.driver.name,
//           phone: ride.driver.phone,
//           vehicle: ride.driver.vehicle,
//           rating: ride.driver.rating,
//         },
//         pickup: ride.pickupLocation,
//         destination: ride.dropoffLocation,
//         fare: ride.estimatedFare,
//       },
//     });

//     // TODO: Notify driver that rider accepted
//   } catch (error) {
//     console.error("Accept driver error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to accept driver",
//       error: error.message,
//     });
//   }
// });

// // ✅ NEW: Rider declines driver's request
// router.post("/decline-driver/:rideId", authMiddleware, async (req, res) => {
//   try {
//     if (req.role !== "user") {
//       return res
//         .status(403)
//         .json({ message: "Only riders can decline drivers" });
//     }

//     const ride = await Ride.findOne({
//       _id: req.params.rideId,
//       rider: req.user,
//       status: "driver_requested",
//     });

//     if (!ride) {
//       return res.status(404).json({ message: "Driver request not found" });
//     }

//     const driverId = ride.driver;

//     // Reset ride to pending status
//     ride.driver = null;
//     ride.status = "pending";
//     await ride.save();

//     // Make driver available again
//     await Driver.findByIdAndUpdate(driverId, { isAvailable: true });

//     res.json({
//       success: true,
//       message: "Driver declined. Looking for other drivers...",
//       ride: {
//         id: ride._id,
//         status: "pending",
//       },
//     });
//   } catch (error) {
//     console.error("Decline driver error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to decline driver",
//       error: error.message,
//     });
//   }
// });

// // ✅ NEW: Driver cancels ride pick (before rider accepts)
// router.post("/cancel-pick/:rideId", authMiddleware, async (req, res) => {
//   try {
//     if (req.role !== "driver") {
//       return res.status(403).json({ message: "Only drivers can cancel picks" });
//     }

//     const ride = await Ride.findOne({
//       _id: req.params.rideId,
//       driver: req.user,
//       status: "driver_requested",
//     });

//     if (!ride) {
//       return res.status(404).json({ message: "Ride pick not found" });
//     }

//     // Reset ride to pending
//     ride.driver = null;
//     ride.status = "pending";
//     await ride.save();

//     // Make driver available again
//     await Driver.findByIdAndUpdate(req.user, { isAvailable: true });

//     res.json({
//       success: true,
//       message: "Ride pick cancelled",
//     });
//   } catch (error) {
//     console.error("Cancel pick error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to cancel pick",
//       error: error.message,
//     });
//   }
// });

module.exports = router;
