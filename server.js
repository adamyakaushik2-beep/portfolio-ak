// ─────────────────────────────────────────────
//  ADAMYA KAUSHIK — Portfolio Backend
//  Stack: Node.js + Express + MongoDB (Mongoose)
// ─────────────────────────────────────────────

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// ─── MIDDLEWARE ───────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.CLIENT_URL || '*',
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
}));
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Rate Limiter — protect contact form from spam
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: { success: false, message: 'Too many messages. Please try again later.' }
});

// ─── MONGODB CONNECTION ───────────────────────
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/adamya_portfolio';

mongoose.connect(MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
}).then(() => {
  console.log('✅ MongoDB connected');
}).catch(err => {
  console.error('❌ MongoDB connection error:', err.message);
});

// ─── MONGOOSE SCHEMAS ─────────────────────────

// Contact Message
const messageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true },
  subject: { type: String, trim: true, maxlength: 200, default: 'Portfolio Inquiry' },
  message: { type: String, required: true, maxlength: 2000 },
  ip: String,
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const Message = mongoose.model('Message', messageSchema);

// Project Views Tracker
const viewSchema = new mongoose.Schema({
  page: { type: String, default: 'portfolio' },
  ip: String,
  userAgent: String,
  timestamp: { type: Date, default: Date.now },
});
const View = mongoose.model('View', viewSchema);

// ─── EMAIL TRANSPORTER ────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // App password recommended
  },
});

// ─── HELPER — Email Validator ─────────────────
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── ROUTES ───────────────────────────────────

// GET / — Serve the portfolio frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// GET /api/health — Server health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '🚀 Adamya\'s Portfolio API is running',
    uptime: Math.floor(process.uptime()) + 's',
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// GET /api/info — Developer info
app.get('/api/info', (req, res) => {
  res.json({
    success: true,
    developer: {
      name: 'Adamya Kaushik',
      role: 'Full Stack Developer (Aspiring)',
      university: 'VIT Bhopal',
      branch: 'Computer Science',
      email: 'adamya@example.com',
      github: 'https://github.com/adamya',
      linkedin: 'https://linkedin.com/in/adamya',
    },
    skills: {
      frontend: ['React.js', 'Next.js', 'HTML5', 'CSS3', 'Tailwind', 'JavaScript', 'TypeScript'],
      backend: ['Node.js', 'Express', 'Python', 'REST APIs', 'JWT Auth', 'WebSockets'],
      database: ['MongoDB', 'PostgreSQL', 'MySQL', 'Firebase', 'Redis', 'Prisma'],
      devtools: ['Git', 'Docker', 'AWS', 'Vercel', 'CI/CD', 'Linux'],
    },
    projects: [
      {
        id: 1,
        title: 'E-Commerce Platform',
        description: 'Full-stack e-commerce with product management, cart, Stripe payments, and admin dashboard.',
        tech: ['React', 'Node.js', 'MongoDB', 'Stripe'],
        github: '#',
        live: '#',
      },
      {
        id: 2,
        title: 'Real-Time Chat App',
        description: 'WebSocket-powered chat with rooms, authentication, and real-time typing indicators.',
        tech: ['Next.js', 'Socket.io', 'PostgreSQL'],
        github: '#',
        live: '#',
      },
      {
        id: 3,
        title: 'Dev Dashboard',
        description: 'Personal productivity dashboard with GitHub stats, task tracker, and API monitoring.',
        tech: ['React', 'Express', 'GitHub API', 'Redis'],
        github: '#',
        live: '#',
      },
    ],
  });
});

// POST /api/contact — Contact form submission
app.post('/api/contact', contactLimiter, async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    // Validate
    if (!name || !email || !message) {
      return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    if (message.length < 10) {
      return res.status(400).json({ success: false, message: 'Message must be at least 10 characters.' });
    }

    // Save to DB
    const newMessage = await Message.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      subject: subject?.trim() || 'Portfolio Inquiry',
      message: message.trim(),
      ip: req.ip,
    });

    // Send email notification (if configured)
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const mailOptions = {
        from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
        to: process.env.EMAIL_USER,
        subject: `📬 New Message from ${name} — ${subject || 'Portfolio Inquiry'}`,
        html: `
          <div style="font-family: monospace; background: #060812; color: #e8eaf6; padding: 32px; border-radius: 8px;">
            <h2 style="color: #00f5c8;">New Portfolio Message</h2>
            <hr style="border-color: #1a1f3a; margin: 16px 0;">
            <p><strong style="color: #7b2fff;">From:</strong> ${name} &lt;${email}&gt;</p>
            <p><strong style="color: #7b2fff;">Subject:</strong> ${subject || 'Portfolio Inquiry'}</p>
            <p><strong style="color: #7b2fff;">Message:</strong></p>
            <blockquote style="border-left: 3px solid #00f5c8; padding-left: 16px; margin: 16px 0; color: #8890b0;">
              ${message.replace(/\n/g, '<br>')}
            </blockquote>
            <p style="color: #5a6080; font-size: 12px;">Sent at ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>
          </div>
        `,
      };

      transporter.sendMail(mailOptions, (err) => {
        if (err) console.warn('Email send warning:', err.message);
      });
    }

    res.status(201).json({
      success: true,
      message: 'Message received! I\'ll get back to you soon. 🚀',
      id: newMessage._id,
    });

  } catch (err) {
    console.error('Contact error:', err);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// POST /api/views — Track page view
app.post('/api/views', async (req, res) => {
  try {
    await View.create({
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const total = await View.countDocuments();
    res.json({ success: true, totalViews: total });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Could not record view.' });
  }
});

// GET /api/views — Get total view count
app.get('/api/views', async (req, res) => {
  try {
    const total = await View.countDocuments();
    const today = await View.countDocuments({
      timestamp: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) }
    });
    res.json({ success: true, totalViews: total, todayViews: today });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Could not fetch views.' });
  }
});

// 404 Fallback
app.use((req, res) => {
  res.status(404).json({ success: false, message: '404 — Route not found.' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

// ─── START SERVER ─────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ┌─────────────────────────────────────────┐
  │   ADAMYA KAUSHIK — Portfolio Backend    │
  │   🚀 Server running on port ${PORT}        │
  │   📍 VIT Bhopal · Computer Science      │
  └─────────────────────────────────────────┘
  `);
});

module.exports = app;