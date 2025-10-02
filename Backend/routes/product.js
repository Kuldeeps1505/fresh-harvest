const express = require("express");
const router = express.Router();
const Product = require("../models/product");
const auth = require("../middleware/authMiddleware");

// Add product (Farmer only)
router.post("/", auth(["farmer"]), async (req, res) => {
  try {
    const { name, price, quantity, description, category, images, organic } = req.body;

    if (!name || price === undefined || quantity === undefined) {
      return res.status(400).json({ error: "Missing required fields: name, price, quantity" });
    }
    if (typeof price !== "number" || price < 0) {
      return res.status(400).json({ error: "Invalid price" });
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      return res.status(400).json({ error: "Invalid quantity" });
    }

    const newProduct = await Product.create({
      farmer: req.user.id,
      name,
      description,
      price,
      quantity,
      category,
      images: Array.isArray(images) ? images : undefined,
      organic: typeof organic === "boolean" ? organic : undefined,
    });

    res.status(201).json(newProduct);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get all products
router.get("/", async (req, res) => {
  try {
    const products = await Product.find().populate("farmer", "name email");
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
// Get product by id
router.get("/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate("farmer", "name email");
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
