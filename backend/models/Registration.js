const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
  participant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },

  // Ticket Information
  ticketId: { type: String, unique: true, sparse: true },
  qrCode: { type: String },

  // Registration Details
  status: {
    type: String,
    enum: ['Registered', 'Completed', 'Cancelled', 'Rejected'],
    default: 'Registered'
  },
  registrationDate: { type: Date, default: Date.now },

  // Custom Form Responses (for Normal Events)
  formResponses: { type: mongoose.Schema.Types.Mixed }, // Stores dynamic form data

  // Merchandise Purchase Details
  merchandiseVariant: { type: mongoose.Schema.Types.Mixed }, // e.g., { size: "L", color: "Red" }
  quantity: { type: Number, default: 1 },

  // Payment
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Completed', 'Failed', 'Refunded'],
    default: 'Pending'
  },
  paymentAmount: { type: Number },
  paymentProofUrl: { type: String },
  paymentProofUploadedAt: { type: Date },
  paymentApprovalStatus: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected'],
    default: 'Pending'
  },
  paymentApprovalRemark: { type: String },
  paymentApprovedAt: { type: Date },

  // Attendance Tracking
  attended: { type: Boolean, default: false },
  attendanceTimestamp: { type: Date },

  // Audit log for manual attendance overrides
  attendanceAuditLog: [
    {
      action: { type: String, enum: ['marked_present', 'marked_absent', 'qr_scan'] },
      performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      reason: { type: String },
      timestamp: { type: Date, default: Date.now }
    }
  ]
},
  {
    timestamps: true
  });

// Compound index to prevent duplicate registrations
registrationSchema.index({ participant: 1, event: 1 }, { unique: true });

module.exports = mongoose.model('Registration', registrationSchema);