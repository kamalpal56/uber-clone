const mongoose = require("mongoose");

const driverSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String, required: true },
  password: { type: String, required: true },
  vehicle: {
    model: { type: String, required: true },
    plateNumber: { type: String, required: true },
    color: { type: String, required: true },
  },
  documents: {
    license: { type: String, required: true },
    insurance: { type: String, required: true },
  },
  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending",
  },
  isAvailable: { type: Boolean, default: false },
  rating: { type: Number, default: 5 },
  ridesCompleted: { type: Number, default: 0 },

  // NEW field: live location
  location: {
    type: {
      type: String,
      enum: ["Point"],
      default: "Point",
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      default: [0, 0],
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },

  createdAt: { type: Date, default: Date.now },
});

// Index for geospatial queries (important for finding nearby drivers)
driverSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Driver", driverSchema);
