const express = require("express");
const stripe = require("../config/stripe");
const Ride = require("../models/ride"); // assuming you have a Ride model

const router = express.Router();

// Create PaymentIntent
router.post("/create-payment-intent", async (req, res) => {
  try {
    const { amount, currency, rideId } = req.body;
    if (!amount || !rideId) {
      return res
        .status(400)
        .json({ message: "Amount and rideId are required" });
    }

    // Create PaymentIntent in Stripe
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: currency || "inr",
      automatic_payment_methods: { enabled: true },
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Payment failed", error: err.message });
  }
});

// Confirm Payment (backend-only)
router.post("/confirm-payment", async (req, res) => {
  try {
    const { paymentIntentId, paymentMethodId } = req.body;

    if (!paymentIntentId || !paymentMethodId) {
      return res
        .status(400)
        .json({ message: "Missing paymentIntentId or paymentMethodId" });
    }

    // Confirm with card only (no redirects)
    const confirmedPayment = await stripe.paymentIntents.confirm(
      paymentIntentId,
      {
        payment_method: paymentMethodId,
        payment_method_types: ["card"], // 👈 add this line
      }
    );

    res.json({ message: "Payment confirmed successfully", confirmedPayment });
  } catch (error) {
    console.error("Confirm Payment Error:", error);
    res
      .status(500)
      .json({ message: "Payment confirmation failed", error: error.message });
  }
});

module.exports = router;
