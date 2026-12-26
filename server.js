require("dotenv").config();

const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const expressLayouts = require("express-ejs-layouts");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");
const { doubleCsrf } = require("csrf-csrf");

const connectDB = require("./config/db");
const { authenticate } = require("./middleware/authMiddleware");
const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");
const Cart = require("./models/Cart");

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayouts);
app.set("layout", "layouts/main");

app.use(
  helmet({
    contentSecurityPolicy: false
  })
);
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use(authenticate);

const { generateCsrfToken, doubleCsrfProtection } = doubleCsrf({
  getSecret: () => process.env.JWT_SECRET,
  getSessionIdentifier: (req) =>
    req.cookies?.shopify_auth || req.ip || "anonymous",
  getCsrfTokenFromRequest: (req) =>
    req.headers["x-csrf-token"] || req.body?._csrf,
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
  }
});

app.use((req, res, next) => {
  res.locals.csrfToken = () => generateCsrfToken(req, res);
  next();
});
app.use(doubleCsrfProtection);

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: "Too many requests. Please try again later."
});
app.use(generalLimiter);
app.use(async (req, res, next) => {
  res.locals.cartItemCount = 0;
  if (req.user) {
    try {
      const cart = await Cart.findOne({ user: req.user._id });
      res.locals.cartItemCount = cart?.items.reduce(
        (count, item) => count + item.quantity,
        0
      ) || 0;
    } catch (error) {
      res.locals.cartItemCount = 0;
    }
  }
  next();
});
app.use("/auth", authRoutes);
app.use("/products", productRoutes);
app.use("/cart", cartRoutes);
app.use("/orders", orderRoutes);
app.use("/admin", adminRoutes);

app.get("/", (req, res, next) => {
  const Product = require("./models/Product");
  Promise.all([
    Product.find({ isActive: true }).sort({ createdAt: -1 }).limit(8),
    Product.distinct("category", { isActive: true })
  ])
    .then(([latestProducts, categories]) => {
      res.render("user/home", {
        title: "Shopify Clone",
        bodyClass: "home-page",
        latestProducts,
        categories
      });
    })
    .catch(next);
});

app.get("/health", (req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: "ok",
    service: "shopify-clone",
    database: databaseReady ? "ready" : "unavailable"
  });
});

app.get("/about", (req, res) => {
  res.render("user/about", { title: "About Us" });
});

app.get("/contact", (req, res) => {
  res.render("user/contact", { title: "Contact Us" });
});

app.use((req, res) => {
  res.status(404).render("error", {
    title: "Page Not Found",
    statusCode: 404,
    message: "The page you requested could not be found."
  });
});

app.use((err, req, res, next) => {
  console.error(err);

  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode);

  if (req.accepts("html")) {
    return res.render("error", {
      title: statusCode === 404 ? "Page Not Found" : "Server Error",
      statusCode,
      message:
        process.env.NODE_ENV === "production"
          ? "Something went wrong."
          : err.message
    });
  }

  return res.json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "Something went wrong."
        : err.message
  });
});

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  await connectDB();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Application startup failed:", error.message);
    process.exit(1);
  });
}

module.exports = app;
