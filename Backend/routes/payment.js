const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");

// Optional Razorpay integration; if SDK or keys missing, respond 501
let Razorpay;
try {
  Razorpay = require("razorpay");
} catch {}

router.post("/create-order", auth(), async (req, res) => {
  try {
    const { amount, currency = "INR", receipt = `rcpt_${Date.now()}` } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!Razorpay || !keyId || !keySecret) {
      return res.status(501).json({ error: "Payment provider not configured" });
    }

    const instance = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await instance.orders.create({ amount: Math.round(amount * 100), currency, receipt });
    res.json({ order, keyId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;


