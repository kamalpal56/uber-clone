const mongoose = require("mongoose");

const rideSchema = new mongoose.Schema({
  rider: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  driver: { type: mongoose.Schema.Types.ObjectId, ref: "Driver" }, // assigned later
  pickupLocation: { type: String, required: true },
  dropoffLocation: { type: String, required: true },
  distance: { type: Number }, // in km
  estimatedFare: { type: Number },
  paymentStatus: { type: String, default: "pending" },
  status: {
    type: String,
    enum: ["pending", "confirmed", "assigned", "completed", "cancelled"],
    default: "pending",
  },
  rideType: { type: String, enum: ["Mini", "Sedan", "SUV"], default: "Mini" },
  estimatedArrival: { type: String }, // e.g., "10 mins"
  createdAt: { type: Date, default: Date.now },
  rating: { type: Number, min: 1, max: 5 },
  review: { type: String },

  // 👇 Driver live location with default values
  driverLocation: {
    lat: { type: Number, default: 0 }, // default latitude
    lng: { type: Number, default: 0 }, // default longitude
    updatedAt: { type: Date, default: Date.now }, // default timestamp
  },
});

module.exports = mongoose.model("Ride", rideSchema);
