const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  name: { type: String, required: true },
  description: String,
  price: { type: Number, required: true },
  quantity: { type: Number, required: true },
  category: String,
  images: [String],
  organic: { type: Boolean, default: false },
});

module.exports = mongoose.model("product", productSchema);
