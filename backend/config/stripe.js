const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY); // set in .env

module.exports = stripe;
