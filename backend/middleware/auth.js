const jwt = require("jsonwebtoken");
const User = require("../models/User");

const resolveAuthenticatedUser = async (token) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const err = new Error("JWT secret not configured");
    err.statusCode = 500;
    throw err;
  }

  const payload = jwt.verify(token, secret);

  // Enforce organizer disable: reject token if organizer account is not approved
  if (payload.role === 'organizer') {
    const user = await User.findById(payload.sub).populate('organizerProfile');
    if (!user || !user.organizerProfile || user.organizerProfile.isApproved === false) {
      const err = new Error("Account disabled");
      err.statusCode = 403;
      throw err;
    }
  }

  return payload;
};

const verifyToken = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const [type, token] = header.split(" ");

    if (type !== "Bearer" || !token) {
      return res.status(401).json({ message: "Authorization token missing" });
    }

    req.user = await resolveAuthenticatedUser(token);
    return next();
  } catch (error) {
    return res.status(error.statusCode || 401).json({ message: error.message || "Invalid or expired token" });
  }
};

const optionalVerifyToken = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const [type, token] = header.split(" ");

    if (type === "Bearer" && token && process.env.JWT_SECRET) {
      try {
        req.user = await resolveAuthenticatedUser(token);
      } catch (err) {
        // Invalid token or disabled organizer — treat as unauthenticated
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

module.exports = { verifyToken, optionalVerifyToken, checkRole, resolveAuthenticatedUser };
