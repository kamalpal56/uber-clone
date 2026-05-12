const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, required: true },
    password: { type: String, required: true },
    profilePicture: { type: String, default: "" }, // URL of image
    paymentMethods: [{ type: String }], // Example: ["Visa ****1234", "PayPal"]
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
