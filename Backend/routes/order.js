const express = require("express");
const router = express.Router();
const Order = require("../models/order");
const Product = require("../models/product");
const auth = require("../middleware/authMiddleware");

// Create order (Consumer only)
router.post("/", auth(["consumer"]), async (req, res) => {
  try {
    const { items } = req.body; // [{ productId, quantity }]
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "No items provided" });
    }

    const productIds = items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: productIds } });

    if (products.length !== items.length) {
      return res.status(400).json({ error: "One or more products not found" });
    }

    // Calculate total and validate stock
    let totalPrice = 0;
    for (const item of items) {
      const product = products.find((p) => String(p._id) === String(item.productId));
      if (!product) {
        return res.status(400).json({ error: "Product not found" });
      }
      if (item.quantity <= 0) {
        return res.status(400).json({ error: "Invalid quantity" });
      }
      if (product.quantity < item.quantity) {
        return res.status(400).json({ error: `Insufficient stock for ${product.name}` });
      }
      totalPrice += product.price * item.quantity;
    }

    const orderItems = items.map((i) => ({ product: i.productId, quantity: i.quantity }));

    const order = await Order.create({
      consumer: req.user.id,
      products: orderItems,
      totalPrice,
      status: "Pending",
    });

    // Reduce stock
    for (const item of items) {
      await Product.updateOne({ _id: item.productId }, { $inc: { quantity: -item.quantity } });
    }

    const populated = await Order.findById(order._id)
      .populate("consumer", "name email")
      .populate({ path: "products.product", select: "name price farmer" });

    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get my orders (Consumer)
router.get("/mine", auth(["consumer"]), async (req, res) => {
  try {
    const orders = await Order.find({ consumer: req.user.id })
      .populate({ path: "products.product", select: "name price" })
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Farmer view orders that include their products
router.get("/farmer", auth(["farmer"]), async (req, res) => {
  try {
    const orders = await Order.find({ "products.product": { $exists: true } })
      .populate({ path: "products.product", select: "name farmer", match: { farmer: req.user.id } })
      .populate("consumer", "name email")
      .sort({ createdAt: -1 });

    // Filter out orders that have none of this farmer's products after populate match
    const filtered = orders.filter((o) => o.products.some((pi) => pi.product));
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update order status (Farmer can move between Confirmed/Shipped/Delivered for their items)
router.patch("/:orderId/status", auth(["farmer", "admin"]), async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ["Pending", "Confirmed", "Shipped", "Delivered"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const order = await Order.findById(req.params.orderId).populate({
      path: "products.product",
      select: "farmer",
    });
    if (!order) return res.status(404).json({ error: "Order not found" });

    // If farmer, ensure at least one item belongs to them
    if (req.user.role === "farmer") {
      const ownsAny = order.products.some((pi) => pi.product && String(pi.product.farmer) === String(req.user.id));
      if (!ownsAny) return res.status(403).json({ error: "Not authorized for this order" });
    }

    order.status = status;
    await order.save();
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
