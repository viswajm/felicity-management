const jwt = require("jsonwebtoken");
const User = require("../models/User");

const verifyToken = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const [type, token] = header.split(" ");

    if (type !== "Bearer" || !token) {
      return res.status(401).json({ message: "Authorization token missing" });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ message: "JWT secret not configured" });
    }

    const payload = jwt.verify(token, secret);

    // Enforce organizer disable: reject token if organizer account is not approved
    if (payload.role === 'organizer') {
      const user = await User.findById(payload.sub).populate('organizerProfile');
      if (!user || !user.organizerProfile || user.organizerProfile.isApproved === false) {
        return res.status(403).json({ message: "Account disabled" });
      }
    }

    req.user = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

const optionalVerifyToken = (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const [type, token] = header.split(" ");

    if (type === "Bearer" && token && process.env.JWT_SECRET) {
      try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
      } catch (err) {
        // Invalid token — treat as unauthenticated
        req.user = null;
      }
    }
  } catch (err) {
    req.user = null;
  }
  return next();
};

const checkRole = (roles = []) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Forbidden" });
  }

  return next();
};

module.exports = { verifyToken, optionalVerifyToken, checkRole };
