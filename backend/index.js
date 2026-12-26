const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const dns = require("node:dns");
const crypto = require("node:crypto");
const multer = require("multer");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const app = express();
const port = process.env.PORT || 7000;
const jwtSecret = process.env.JWT_SECRET;
// Accept the standard backend variable, and the Vite-prefixed alias if it was
// accidentally configured on the backend project. Multiple IDs may be comma-separated.
function getGoogleClientIds() {
  return [...new Set([
    process.env.GOOGLE_CLIENT_ID,
    process.env.VITE_GOOGLE_CLIENT_ID,
  ].filter(Boolean).flatMap(value => value.split(",").map(id => id.trim()).filter(Boolean)))];
}
function isGoogleCredentialValid(profile, clientIds) {
  return clientIds.includes(profile.aud) &&
    profile.email_verified === "true" &&
    Boolean(profile.email && profile.sub);
}

if (!jwtSecret) {
  throw new Error("JWT_SECRET must be set in the backend environment.");
}

const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

// Keep uploaded image bytes in memory only long enough to write them to MongoDB GridFS.
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter(req, file, callback) {
    if (!allowedImageTypes.has(file.mimetype)) {
      return callback(new Error("Choose a JPEG, PNG, GIF, or WebP image."));
    }
    callback(null, true);
  },
});

app.use(express.json());
app.use(cors());

// Vercel instances are temporary, so persist uploads in MongoDB GridFS rather than local files.
let mongoConnectionPromise;
async function connectToMongoDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!mongoConnectionPromise) {
    const mongoUri = process.env.MONGO_URI;
    if (!mongoUri) {
      throw new Error("MONGO_URI is missing. Add it to the backend environment.");
    }
    mongoConnectionPromise = mongoose.connect(mongoUri).catch((error) => {
      mongoConnectionPromise = null;
      throw error;
    });
  }
  await mongoConnectionPromise;
  return mongoose.connection;
}

app.use(async (req, res, next) => {
  try {
    await connectToMongoDB();
    next();
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    res.status(503).json({ message: "Database connection unavailable" });
  }
});

function getMediaBucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "media",
  });
}

function saveImageToGridFS(file) {
  return new Promise((resolve, reject) => {
    const uploadStream = getMediaBucket().openUploadStream(file.originalname, {
      contentType: file.mimetype,
      metadata: { originalName: file.originalname },
    });
    uploadStream.once("error", reject);
    uploadStream.once("finish", () => resolve(uploadStream.id));
    uploadStream.end(file.buffer);
  });
}

const newschema = new mongoose.Schema({
  status: { type: String, enum: ["draft", "published"], default: "published" },
  featured: { type: Boolean, default: false },
  breaking: { type: Boolean, default: false },
  views: { type: Number, default: 0 },
  Title: String,
  ImageURL: String,
  Media: [{ url: String, mediaType: { type: String, enum: ["image"], default: "image" } }],
  Description: String,
  hashtags: { type: [String], default: [] },
  city: String,
  Category: String,
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  comments: [
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      text: { type: String, required: true, trim: true, maxlength: 2000 },
      createdAt: { type: Date, default: Date.now },
      likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      replies: [
        {
          user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
          },
          text: { type: String, required: true, trim: true, maxlength: 1000 },
          createdAt: { type: Date, default: Date.now },
          parentReplyId: { type: mongoose.Schema.Types.ObjectId, default: null },
          likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        },
      ],
      reports: [
        {
          user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
          },
          reason: { type: String, trim: true, maxlength: 500 },
          createdAt: { type: Date, default: Date.now },
        },
      ],
    },
  ],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
});
// Feed and profile indexes: keep common filtered/sorted reads off collection scans.
newschema.index({ _id: -1 });
newschema.index({ city: 1, _id: -1 });
newschema.index({ Category: 1, _id: -1 });
newschema.index({ city: 1, Category: 1, _id: -1 });
newschema.index({ hashtags: 1, _id: -1 });
newschema.index({ createdBy: 1, _id: -1 });
const news = mongoose.model("Blog", newschema);
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, default: null },
    googleId: { type: String, unique: true, sparse: true },
    avatarUrl: { type: String, default: "" },
    bio: { type: String, maxlength: 300, default: "" },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpires: { type: Date, default: null },
  },
  { timestamps: true },
);
const user = mongoose.model("User", userSchema);
const commentReportSchema = new mongoose.Schema(
  {
    news: { type: mongoose.Schema.Types.ObjectId, ref: "Blog", required: true },
    commentId: { type: String, required: true },
    commentText: { type: String, required: true },
    commentOwner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    targetType: {
      type: String,
      enum: ["comment", "reply"],
      default: "comment",
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "No reason provided",
    },
    status: { type: String, enum: ["open", "reviewed"], default: "open" },
  },
  { timestamps: true },
);
commentReportSchema.index(
  { news: 1, commentId: 1, reportedBy: 1 },
  { unique: true },
);
const commentReport = mongoose.model("CommentReport", commentReportSchema);

function requireUserOrAdmin(req, res, next) {
  const authorization = req.headers.authorization;
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({ message: "Login required" });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);

    if (decoded.role === "admin") {
      req.admin = decoded;
    } else {
      req.user = decoded;
    }

    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

function requireRegularUser(req, res, next) {
  requireUserOrAdmin(req, res, () => {
    if (!req.user) {
      return res.status(403).json({ message: "A user account is required" });
    }

    next();
  });
}

function requireAdmin(req, res, next) {
  requireUserOrAdmin(req, res, () => {
    if (!req.admin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    next();
  });
}

function handleImageUpload(req, res, next) {
  imageUpload.fields([{ name: "images", maxCount: 10 }, { name: "image", maxCount: 1 }])(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === "LIMIT_FILE_SIZE" ? "Each image must be 5 MB or smaller." :
        error.code === "LIMIT_UNEXPECTED_FILE" ? "A post can contain up to 10 images." : "Image upload failed.";
      return res.status(400).json({ message });
    }
    if (error) return res.status(400).json({ message: error.message });
    const files = [...(req.files?.images || []), ...(req.files?.image || [])];
    if (files.length > 10) return res.status(400).json({ message: "A post can contain up to 10 images." });
    next();
  });
}

function normalizeHashtags(value) {
  if (typeof value !== "string") return [];

  return [
    ...new Set(
      value
        .split(/[\s,]+/)
        .map((tag) =>
          tag
            .replace(/^#+/, "")
            .replace(/[^\p{L}\p{N}_]/gu, "")
            .toLowerCase(),
        )
        .filter(Boolean),
    ),
  ];
}

app.post("/admin/login", async (req, res) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    const password = req.body.password;
    const configuredEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const passwordHash = process.env.ADMIN_PASSWORD_HASH;

    if (!configuredEmail || !passwordHash) {
      console.error("Admin login is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD_HASH.");
      return res.status(503).json({ message: "Admin login is not configured on the server." });
    }

    const emailMatches = Boolean(email && email === configuredEmail);
    const passwordMatches = typeof password === "string"
      ? await bcrypt.compare(password, passwordHash)
      : false;

    if (!emailMatches || !passwordMatches) {
      return res.status(401).json({ message: "Invalid admin email or password." });
    }

    const token = jwt.sign(
      { email: configuredEmail, role: "admin" },
      jwtSecret,
      { expiresIn: "2h" },
    );
    return res.json({
      token,
      admin: { email: configuredEmail, role: "admin" },
    });
  } catch (error) {
    console.error("Admin login failed:", error);
    return res.status(500).json({ message: "Admin login failed." });
  }
});

app.get("/admin/reports", requireAdmin, async (req, res) => {
  try {
    const reports = await commentReport
      .find()
      .populate("news", "Title")
      .populate("commentOwner", "name email")
      .populate("reportedBy", "name email")
      .sort({ createdAt: -1 });

    res.json(reports);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Reports could not be loaded" });
  }
});

app.patch("/admin/reports/:id", requireAdmin, async (req, res) => {
  try {
    const report = await commentReport.findByIdAndUpdate(
      req.params.id,
      { status: "reviewed" },
      { new: true },
    );

    if (!report) {
      return res.status(404).json({ message: "Report not found" });
    }

    res.json({ id: report._id, status: report.status });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Report could not be updated" });
  }
});

app.post("/auth/signup", async (req, res) => {
  try {
    const { name, email, password, username } = req.body || {};
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const cleanUsername = typeof username === "string" ? username.trim().toLowerCase() : "";
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
        !/^[a-z0-9_]{3,24}$/.test(cleanUsername) ||
        typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        message: "Name, valid email, a 3–24 character username, and a password of at least 8 characters are required.",
      });
    }

    const existingUser = await user.findOne({
      $or: [{ email: normalizedEmail }, { username: cleanUsername }],
    });
    if (existingUser) {
      return res.status(409).json({
        message: existingUser.email === normalizedEmail
          ? "This email is already registered. Please sign in."
          : "This username is already taken. Choose another username.",
      });
    }

    const newUser = await user.create({
      name: String(name).trim().slice(0, 80),
      email: normalizedEmail,
      username: cleanUsername,
      password: await bcrypt.hash(password, 12),
    });
    res.status(201).json({ message: "Signup successful", userId: newUser._id });
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(409).json({
        message: field === "username"
          ? "This username is already taken. Choose another username."
          : "This email is already registered. Please sign in.",
      });
    }
    console.error("Signup failed:", error);
    res.status(500).json({ message: "Signup failed" });
  }
});

app.post("/auth/forgot-password", async (req, res) => {
  const genericMessage = "If an account exists for that email, a password reset link will be sent.";
  try {
    const email = req.body.email?.toLowerCase().trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    const account = await user.findOne({ email });
    if (account) {
      const resetToken = crypto.randomBytes(32).toString("hex");
      account.passwordResetTokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");
      account.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
      await account.save();

      const frontendUrl = (process.env.FRONTEND_URL || "https://purvanchal-dive-ugzz.vercel.app").replace(/\/+$/, "");
      const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;
      if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
        console.error("Password reset email is not configured (RESEND_API_KEY / EMAIL_FROM).");
        return res.status(503).json({ message: "Password reset email is temporarily unavailable. Please contact support." });
      }
      const mailResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [account.email],
          subject: "Reset your Purvanchal Dive password",
          html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#17221d"><h2>Reset your password</h2><p>Hello ${String(account.name).replace(/[&<>"]/g, "")},</p><p>We received a request to reset your Purvanchal Dive account password.</p><p><a href="${resetUrl}" style="display:inline-block;padding:13px 20px;background:#176b48;color:white;text-decoration:none;border-radius:8px">Reset password</a></p><p>This link expires in 15 minutes and can only be used once. If you did not request this, you can ignore this email.</p></div>`,
        }),
      });
      if (!mailResponse.ok) {
        const detail = await mailResponse.text();
        console.error("Password reset email provider error:", detail);
        return res.status(502).json({ message: "We could not send the reset email right now. Please try again later." });
      }
    }
    return res.json({ message: genericMessage });
  } catch (error) {
    console.error("Forgot password failed:", error);
    return res.status(500).json({ message: "Password reset request could not be processed." });
  }
});

app.post("/auth/reset-password/:token", async (req, res) => {
  try {
    const password = req.body.password;
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ message: "Use a password with at least 8 characters." });
    }
    const tokenHash = crypto.createHash("sha256").update(req.params.token || "").digest("hex");
    const account = await user.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    });
    if (!account) {
      return res.status(400).json({ message: "This reset link is invalid or has expired. Request a new one." });
    }
    account.password = await bcrypt.hash(password, 12);
    account.passwordResetTokenHash = null;
    account.passwordResetExpires = null;
    await account.save();
    return res.json({ message: "Password updated successfully. You can now sign in." });
  } catch (error) {
    console.error("Password reset failed:", error);
    return res.status(500).json({ message: "Password could not be updated." });
  }
});


app.get("/auth/me", requireRegularUser, async (req, res) => {
  try {
    const account = await user.findById(req.user.userId).select("name email username avatarUrl bio createdAt");
    if (!account) return res.status(404).json({ message: "Account not found" });
    const posts = await news.find({ createdBy: account._id }).sort({ createdAt: -1 }).select("Title ImageURL Media Description city Category createdAt");
    res.json({ user: account, posts });
  } catch (error) { console.error("Profile load failed:", error); res.status(500).json({ message: "Profile could not be loaded" }); }
});
app.patch("/auth/me", requireRegularUser, async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim().slice(0, 80) : undefined;
    const bio = typeof req.body.bio === "string" ? req.body.bio.trim().slice(0, 300) : undefined;
    const account = await user.findByIdAndUpdate(req.user.userId, { ...(name !== undefined ? { name } : {}), ...(bio !== undefined ? { bio } : {}) }, { new: true, runValidators: true }).select("name email username avatarUrl bio createdAt");
    if (!account) return res.status(404).json({ message: "Account not found" });
    res.json({ user: account });
  } catch (error) { console.error("Profile update failed:", error); res.status(500).json({ message: "Profile could not be updated" }); }
});
app.post("/auth/google/preview", async (req, res) => {
  try {
    const clientIds = getGoogleClientIds();
    if (!clientIds.length || !req.body?.credential) return res.status(503).json({ message: "Google sign-in is not configured on the backend. Set GOOGLE_CLIENT_ID to the same Web Client ID used by the frontend." });
    const response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(req.body.credential));
    if (!response.ok) return res.status(401).json({ message: "Google credential is invalid." });
    const profile = await response.json();
    if (!isGoogleCredentialValid(profile, clientIds)) return res.status(401).json({ message: "Google account could not be verified. Check that the backend and frontend use the same Google Web Client ID." });
    res.json({ email: profile.email.toLowerCase(), name: profile.name || "" });
  } catch (error) { res.status(500).json({ message: "Google verification failed." }); }
});
app.post("/auth/google/signup", async (req, res) => {
  try {
    const { credential, username, password } = req.body || {};
    const cleanUsername = String(username || "").trim().toLowerCase();
    if (!credential || !/^[a-z0-9_]{3,24}$/.test(cleanUsername) || typeof password !== "string" || password.length < 8) return res.status(400).json({ message: "Choose a 3–24 character username and a password of at least 8 characters." });
    const clientIds = getGoogleClientIds();
    if (!clientIds.length) return res.status(503).json({ message: "Google sign-in is not configured on the backend. Set GOOGLE_CLIENT_ID to the same Web Client ID used by the frontend." });
    const response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential));
    if (!response.ok) return res.status(401).json({ message: "Google credential is invalid." });
    const profile = await response.json();
    if (!isGoogleCredentialValid(profile, clientIds)) return res.status(401).json({ message: "Google account could not be verified. Check that the backend and frontend use the same Google Web Client ID." });
    const email = profile.email.toLowerCase();
    const existing = await user.findOne({ $or: [{ email }, { username: cleanUsername }] });
    if (existing) return res.status(409).json({ message: existing.email === email ? "This Google email already has an account. Please sign in." : "That username is already taken." });
    const account = await user.create({ name: String(profile.name || cleanUsername).trim().slice(0,80), email, username: cleanUsername, googleId: profile.sub, avatarUrl: profile.picture || "", password: await bcrypt.hash(password,12) });
    const token = jwt.sign({ userId: account._id.toString(), role: "user" }, jwtSecret, { expiresIn: "2h" });
    res.status(201).json({ token, user: { id: account._id, name: account.name, email: account.email, username: account.username, avatarUrl: account.avatarUrl } });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Email or username is already in use." });
    console.error("Google account creation failed:", error);
    res.status(500).json({ message: "Account could not be created." });
  }
});

app.post("/auth/google", async (req, res) => {
  try {
    const credential = req.body?.credential;
    const clientIds = getGoogleClientIds();
    if (!clientIds.length || typeof credential !== "string") return res.status(503).json({ message: "Google sign-in is not configured on the backend. Set GOOGLE_CLIENT_ID to the same Web Client ID used by the frontend." });
    const response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential));
    if (!response.ok) return res.status(401).json({ message: "Google credential is invalid." });
    const profile = await response.json();
    if (!isGoogleCredentialValid(profile, clientIds)) return res.status(401).json({ message: "Google account could not be verified. Check that the backend and frontend use the same Google Web Client ID." });
    const email = profile.email.toLowerCase();
    let account = await user.findOne({ $or: [{ googleId: profile.sub }, { email }] });
    if (account && account.googleId && account.googleId !== profile.sub) return res.status(409).json({ message: "This email is linked to another sign-in method." });
    if (!account) account = await user.create({ name: profile.name || email.split("@")[0], email, googleId: profile.sub, avatarUrl: profile.picture || "", password: null });
    else { account.googleId = profile.sub; if (profile.picture && !account.avatarUrl) account.avatarUrl = profile.picture; await account.save(); }
    const token = jwt.sign({ userId: account._id.toString(), role: "user" }, jwtSecret, { expiresIn: "2h" });
    res.json({ token, user: { id: account._id, name: account.name, email: account.email, avatarUrl: account.avatarUrl } });
  } catch (error) { console.error("Google sign-in failed:", error.message); res.status(500).json({ message: "Google sign-in failed." }); }
});

app.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const existingUser = await user.findOne({
      email: email?.toLowerCase().trim(),
    });
    const isPasswordValid = existingUser && typeof existingUser.password === "string" && typeof password === "string"
      ? await bcrypt.compare(password, existingUser.password)
      : false;

    if (!existingUser || !isPasswordValid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign(
      { userId: existingUser._id.toString(), role: "user" },
      jwtSecret,
      { expiresIn: "2h" },
    );

    res.json({
      token,
      user: {
        id: existingUser._id,
        name: existingUser.name,
        email: existingUser.email,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Login failed" });
  }
});

// Stream images from MongoDB GridFS. The news document stores only the media URL.
app.get("/media/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid media ID" });
    }

    const fileId = new mongoose.Types.ObjectId(req.params.id);
    const [file] = await mongoose.connection.db
      .collection("media.files")
      .find({ _id: fileId })
      .limit(1)
      .toArray();

    if (!file) {
      return res.status(404).json({ message: "Media not found" });
    }

    res.set("Content-Type", file.contentType || "application/octet-stream");
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    getMediaBucket().openDownloadStream(fileId)
      .on("error", (error) => {
        console.error("GridFS media read failed:", error.message);
        if (!res.headersSent) res.status(500).end();
        else res.end();
      })
      .pipe(res);
  } catch (error) {
    console.error("Media could not be loaded:", error.message);
    res.status(500).json({ message: "Media could not be loaded" });
  }
});

app.post(
  "/post",
  requireUserOrAdmin,
  handleImageUpload,
  async function (req, res) {
    const uploadedMediaIds = [];
    try {
      const hashtags = normalizeHashtags(req.body.hashtags);
      const description = [req.body.description?.trim(), hashtags.map((tag) => `#${tag}`).join(" ")].filter(Boolean).join("\n\n");
      const files = [...(req.files?.images || []), ...(req.files?.image || [])];
      for (const file of files) uploadedMediaIds.push(await saveImageToGridFS(file));
      const media = uploadedMediaIds.map((id) => ({ url: `https://${req.get("host")}/media/${id}`, mediaType: "image" }));
      const newNews = new news({
        Title: req.body.title, Description: description,
        ImageURL: media[0]?.url || req.body.ImageURL || req.body.img || "",
        Media: media, hashtags, city: req.body.city, Category: req.body.category,
        createdBy: req.user?.userId || null,
      });
      await newNews.save();
      res.status(201).json({ message: "News added successfully", newsId: newNews._id, ImageURL: newNews.ImageURL, Media: newNews.Media });
    } catch (error) {
      console.error("News creation failed:", error);
      for (const id of uploadedMediaIds) {
        try { await getMediaBucket().delete(id); } catch (cleanupError) { console.error("Media cleanup failed:", cleanupError.message); }
      }
      res.status(500).json({ message: "News could not be created" });
    }
  },
);
app.get("/get", async (req, res) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 6, 1),
      50,
    );
    const search = req.query.search?.trim();
    const filter = { status: { $ne: "draft" } };
    const tag = req.query.tag?.replace(/^#/, "").trim().toLowerCase();

    if (search) {
      const searchRegex = new RegExp(search, "i");
      filter.$or = [
        { Title: searchRegex },
        { Description: searchRegex },
        { city: searchRegex },
        { Category: searchRegex },
      ];
    }

    if (req.query.city) filter.city = req.query.city;
    if (req.query.category) filter.Category = req.query.category;
    if (tag) filter.hashtags = tag;

    const [data, total] = await Promise.all([
      news.aggregate([
        { $match: filter },
        { $sort: { _id: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $addFields: { commentCount: { $size: { $ifNull: ["$comments", []] } } } },
        { $project: { comments: 0 } },
      ]),
      news.countDocuments(filter),
    ]);

    res.json({
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "News could not be loaded" });
  }
});
app.delete("/delete/:id", requireUserOrAdmin, async (req, res) => {
  try {
    const item = await news.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: "News not found" });
    }

    const canDelete =
      req.admin?.role === "admin" ||
      item.createdBy?.toString() === req.user?.userId;

    if (!canDelete) {
      return res.status(403).json({
        message: "You can only delete your own news",
      });
    }

    await news.findByIdAndDelete(req.params.id);
    res.json({
      message: "news deleted successfully",
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: "delete failed",
    });
  }
});
app.put("/update/:id", requireUserOrAdmin, async (req, res) => {
  try {
    const item = await news.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: "News not found" });
    }

    const canUpdate =
      req.admin?.role === "admin" ||
      item.createdBy?.toString() === req.user?.userId;

    if (!canUpdate) {
      return res.status(403).json({
        message: "You can only update your own news",
      });
    }

    const updatedNews = await news.findByIdAndUpdate(
      req.params.id,
      {
        Title: req.body.title,
        ImageURL: req.body.ImageURL || req.body.img,
        Description: req.body.description,
        city: req.body.city,
        Category: req.body.category,
      },
      { new: true },
    );

    res.json(updatedNews);
  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: "Update failed",
    });
  }
});
app.get("/get/:id", async (req, res) => {
  try {
    const data = await news
      .findOne({ _id: req.params.id, status: { $ne: "draft" } })
      .select("-comments.reports")
      .populate("comments.user", "name")
      .populate("comments.replies.user", "name");

    if (!data) {
      return res.status(404).json({ message: "News not found" });
    }

    res.json(data);
    // Best-effort view counter must not delay the article response.
    news.updateOne({ _id: data._id }, { $inc: { views: 1 } })
      .catch(error => console.error("View counter failed:", error));
  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: "News not found",
    });
  }
});

app.post("/get/:id/like", requireRegularUser, async (req, res) => {
  try {
    const item = await news.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: "News not found" });
    }

    const userId = req.user.userId;
    const alreadyLiked = item.likes.some(
      (likedUserId) => likedUserId.toString() === userId,
    );
    if (alreadyLiked) {
      item.likes.pull(userId);
    } else {
      item.likes.addToSet(userId);
    }

    await item.save();
    res.json({ liked: !alreadyLiked, likes: item.likes.length });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Like could not be updated" });
  }
});

app.post("/get/:id/comments", requireRegularUser, async (req, res) => {
  try {
    const text = req.body.text?.trim();
    if (!text || text.length > 2000) {
      return res.status(400).json({
        message: "Comment must be between 1 and 2000 characters",
      });
    }

    const item = await news.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: "News not found" });
    }

    item.comments.push({ user: req.user.userId, text });
    await item.save();
    await item.populate("comments.user", "name");

    res.status(201).json({
      comment: item.comments[item.comments.length - 1],
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Comment could not be posted" });
  }
});

app.patch(
  "/get/:id/comments/:commentId",
  requireRegularUser,
  async (req, res) => {
    try {
      const text = req.body.text?.trim();
      if (!text || text.length > 2000) {
        return res.status(400).json({
          message: "Comment must be between 1 and 2000 characters",
        });
      }

      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      if (comment.user.toString() !== req.user.userId) {
        return res.status(403).json({
          message: "You can only edit your own comments",
        });
      }

      comment.text = text;
      await item.save();
      await item.populate("comments.user", "name");
      await item.populate("comments.replies.user", "name");
      res.json({ comment: item.comments.id(req.params.commentId) });
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Comment could not be updated" });
    }
  },
);

app.delete(
  "/get/:id/comments/:commentId",
  requireRegularUser,
  async (req, res) => {
    try {
      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      const isCommentAuthor = comment.user.toString() === req.user.userId;
      const isPostAuthor =
        item.createdBy?.toString() === req.user.userId;
      if (!isCommentAuthor && !isPostAuthor) {
        return res.status(403).json({
          message: "Only the comment author or post author can delete it",
        });
      }

      item.comments.pull(req.params.commentId);
      await item.save();
      res.json({ deleted: true });
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Comment could not be deleted" });
    }
  },
);

app.post(
  "/get/:id/comments/:commentId/like",
  requireRegularUser,
  async (req, res) => {
    try {
      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }

      const userId = req.user.userId;
      const alreadyLiked = comment.likes.some(
        (likedUserId) => likedUserId.toString() === userId,
      );
      if (alreadyLiked) {
        comment.likes.pull(userId);
      } else {
        comment.likes.addToSet(userId);
      }

      await item.save();
      res.json({ liked: !alreadyLiked, likes: comment.likes.length });
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Comment like could not be updated" });
    }
  },
);

app.post(
  "/get/:id/comments/:commentId/replies",
  requireRegularUser,
  async (req, res) => {
    try {
      const text = req.body.text?.trim();
      if (!text || text.length > 1000) {
        return res.status(400).json({
          message: "Reply must be between 1 and 1000 characters",
        });
      }

      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }

      const parentReplyId = req.body.parentReplyId || null;
      if (
        parentReplyId &&
        (!mongoose.isValidObjectId(parentReplyId) ||
          !comment.replies.id(parentReplyId))
      ) {
        return res.status(404).json({ message: "Parent reply not found" });
      }

      comment.replies.push({
        user: req.user.userId,
        text,
        parentReplyId,
      });
      await item.save();
      await item.populate("comments.replies.user", "name");

      const updatedComment = item.comments.id(req.params.commentId);
      res.status(201).json({
        reply: updatedComment.replies[updatedComment.replies.length - 1],
      });
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Reply could not be posted" });
    }
  },
);

app.post(
  "/get/:id/comments/:commentId/replies/:replyId/like",
  requireRegularUser,
  async (req, res) => {
    try {
      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      const reply = comment?.replies.id(req.params.replyId);
      if (!reply) {
        return res.status(404).json({ message: "Reply not found" });
      }

      const userId = req.user.userId;
      const alreadyLiked = reply.likes.some(
        (likedUserId) => likedUserId.toString() === userId,
      );
      if (alreadyLiked) {
        reply.likes.pull(userId);
      } else {
        reply.likes.addToSet(userId);
      }

      await item.save();
      res.json({ liked: !alreadyLiked, likes: reply.likes.length });
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Reply like could not be updated" });
    }
  },
);

app.delete(
  "/get/:id/comments/:commentId/replies/:replyId",
  requireRegularUser,
  async (req, res) => {
    try {
      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      const reply = comment?.replies.id(req.params.replyId);
      if (!reply) {
        return res.status(404).json({ message: "Reply not found" });
      }
      const parentReply = reply.parentReplyId
        ? comment.replies.id(reply.parentReplyId)
        : null;
      const canDelete =
        reply.user.toString() === req.user.userId ||
        comment.user.toString() === req.user.userId ||
        parentReply?.user.toString() === req.user.userId ||
        item.createdBy?.toString() === req.user.userId;
      if (!canDelete) {
        return res.status(403).json({
          message:
            "Only the reply author, parent comment author, or post author can delete it",
        });
      }

      const parentReplyId = reply.parentReplyId || null;
      comment.replies.forEach((childReply) => {
        if (childReply.parentReplyId?.toString() === reply._id.toString()) {
          childReply.parentReplyId = parentReplyId;
        }
      });
      comment.replies.pull(reply._id);
      await item.save();
      await item.populate("comments.user", "name");
      await item.populate("comments.replies.user", "name");
      res.json({ comment: item.comments.id(req.params.commentId) });
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Reply could not be deleted" });
    }
  },
);

app.post(
  "/get/:id/comments/:commentId/report",
  requireRegularUser,
  async (req, res) => {
    try {
      const reason = req.body.reason?.trim() || "No reason provided";
      if (reason.length > 500) {
        return res.status(400).json({ message: "Report reason is too long" });
      }

      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }

      await commentReport.create({
        news: item._id,
        commentId: comment._id.toString(),
        commentText: comment.text,
        commentOwner: comment.user,
        reportedBy: req.user.userId,
        reason,
        targetType: "comment",
      });
      res.status(201).json({ reported: true });
    } catch (error) {
      if (error.code === 11000) {
        return res
          .status(409)
          .json({ message: "You already reported this comment" });
      }
      console.log(error);
      res
        .status(500)
        .json({ message: "Comment report could not be submitted" });
    }
  },
);

app.post(
  "/get/:id/comments/:commentId/replies/:replyId/report",
  requireRegularUser,
  async (req, res) => {
    try {
      const reason = req.body.reason?.trim() || "No reason provided";
      if (reason.length > 500) {
        return res.status(400).json({ message: "Report reason is too long" });
      }

      const item = await news.findById(req.params.id);
      const comment = item?.comments.id(req.params.commentId);
      const reply = comment?.replies.id(req.params.replyId);
      if (!reply) {
        return res.status(404).json({ message: "Reply not found" });
      }

      await commentReport.create({
        news: item._id,
        commentId: reply._id.toString(),
        commentText: reply.text,
        commentOwner: reply.user,
        reportedBy: req.user.userId,
        reason,
        targetType: "reply",
      });
      res.status(201).json({ reported: true });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ message: "You already reported this reply" });
      }
      console.log(error);
      res.status(500).json({ message: "Reply report could not be submitted" });
    }
  },
);



app.get("/highlights", async (req, res) => {
  try {
    const published = { status: { $ne: "draft" } };
    const [featured, breaking, trending] = await Promise.all([
      news.findOne({ ...published, featured: true }).sort({ _id: -1 }).select("Title city Category ImageURL Media").lean(),
      news.find({ ...published, breaking: true }).sort({ _id: -1 }).limit(5).select("Title").lean(),
      news.find({ ...published, views: { $gt: 0 }, _id: { $gte: mongoose.Types.ObjectId.createFromTime(Math.floor(Date.now()/1000)-7*86400) } }).sort({ views: -1 }).limit(5).select("Title views").lean()
    ]);
    res.json({ featured, breaking, trending });
  } catch (e) { res.status(500).json({ message: "Highlights unavailable" }); }
});
app.get("/admin/overview", requireAdmin, async (req, res) => {
  try {
    const published = { status: { $ne: "draft" } };
    const [stories, users, totals, items] = await Promise.all([
      news.countDocuments(published), user.countDocuments(),
      news.aggregate([{ $match: published }, { $group: { _id: null, views: { $sum: "$views" } } }]),
      news.find(published).sort({ _id: -1 }).limit(100).select("Title featured breaking views").lean()
    ]);
    res.json({ stories, users, views: totals[0]?.views || 0, items });
  } catch (e) { res.status(500).json({ message: "Overview unavailable" }); }
});
app.patch("/admin/highlights/:id", requireAdmin, async (req, res) => {
  try {
    const changes = {};
    for (const key of ["featured", "breaking"]) if (typeof req.body[key] === "boolean") changes[key] = req.body[key];
    const item = await news.findOneAndUpdate({ _id: req.params.id, status: { $ne: "draft" } }, changes, { new: true });
    if (!item) return res.status(404).json({ message: "Story not found" });
    if (changes.featured) await news.updateMany({ _id: { $ne: item._id }, featured: true }, { $set: { featured: false } });
    res.json(item);
  } catch (e) { res.status(400).json({ message: "Could not update highlights" }); }
});
app.get("/drafts", requireRegularUser, async (req, res) => {
  try { res.json(await news.find({ createdBy: req.user.userId, status: "draft" }).select("Title Description city Category").sort({ _id: -1 })); }
  catch (e) { res.status(500).json({ message: "Drafts unavailable" }); }
});
app.post("/drafts", requireRegularUser, async (req, res) => {
  try {
    const clean = v => typeof v === "string" ? v.trim().slice(0, 20000) : "";
    const item = await news.create({ Title: clean(req.body.title).slice(0,200) || "Untitled draft", Description: clean(req.body.description), city: clean(req.body.city).slice(0,100), Category: clean(req.body.category).slice(0,100), status: "draft", createdBy: req.user.userId });
    res.status(201).json(item);
  } catch (e) { res.status(400).json({ message: "Draft could not be saved" }); }
});
app.patch("/drafts/:id", requireRegularUser, async (req, res) => {
  try {
    const item = await news.findOne({ _id: req.params.id, createdBy: req.user.userId, status: "draft" });
    if (!item) return res.status(404).json({ message: "Draft not found" });
    for (const [key, field, max] of [["title","Title",200],["description","Description",20000],["city","city",100],["category","Category",100]]) {
      if (typeof req.body[key] === "string") item[field] = req.body[key].trim().slice(0,max);
    }
    if (req.body.publish === true) {
      if (!item.Title || item.Title === "Untitled draft" || !item.Description || !item.city || !item.Category) return res.status(400).json({ message: "Title, description, city and category are required." });
      item.status = "published";
    }
    await item.save(); res.json(item);
  } catch (e) { res.status(400).json({ message: "Draft could not be updated" }); }
});
app.delete("/drafts/:id", requireRegularUser, async (req, res) => {
  try { const r = await news.deleteOne({ _id: req.params.id, createdBy: req.user.userId, status: "draft" }); res.status(r.deletedCount ? 200 : 404).json({ deleted: !!r.deletedCount }); }
  catch (e) { res.status(400).json({ message: "Draft could not be deleted" }); }
});

if (process.env.VERCEL) {
  // Vercel invokes the exported Express app; the database is connected by middleware.
  module.exports = app;
} else {
  connectToMongoDB()
    .then(() => {
      app.listen(port, () => {
        console.log(`Server is running on port ${port}`);
      });
    })
    .catch((error) => {
      console.error("MongoDB connection failed:", error.message);
      process.exit(1);
    });
}
