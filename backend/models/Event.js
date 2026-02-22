const mongoose = require('mongoose');

// Event Schema
// All activities (workshops, competitions, merchandise sales) are modeled as Events
// Each event belongs to exactly one type: Normal (Individual) or Merchandise (Individual)
const eventSchema = new mongoose.Schema({
  // Required fields for all events
  title: {
    type: String,
    required: true
  }, // Event Name
  description: {
    type: String,
    required: true
  }, // Event Description
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }, // Organizer ID (must be a user with organizer role)
  eventType: {
    type: String,
    enum: ['Normal', 'Merchandise'],
    required: true
  }, // Event Type: Normal (Individual) or Merchandise (Individual)
  status: {
    type: String,
    enum: ['Draft', 'Published', 'Ongoing', 'Closed', 'Completed'],
    default: 'Draft'
  },

  // Event Logistics - Required fields
  eligibility: {
    type: String,
    enum: ['Open to all', 'IIIT students only', 'Non-IIIT students only'],
    required: true
  }, // Eligibility criteria (e.g., "Open to all", "IIIT students only")
  registrationDeadline: {
    type: Date,
    required: true
  }, // Registration Deadline
  startDate: {
    type: Date,
    required: true
  }, // Event Start Date
  endDate: {
    type: Date,
    required: true
  }, // Event End Date
  registrationLimit: {
    type: Number,
    required: true
  }, // Registration Limit (total capacity)
  registrationFee: {
    type: Number,
    default: 0
  }, // Registration Fee
  tags: [{
    type: [String]
  }], // Event Tags (for categorization and search)

  // --- Normal Event Specifics ---
  // For Normal Events: workshops, talks, competitions (Single participant registration)
  // Custom registration form - dynamic form builder
  customFormSchema: [{
    label: { type: String },
    fieldType: {
      type: String,
      enum: ['text', 'dropdown', 'checkbox', 'file','textarea', 'number', 'radio']
    },
    required: { type: Boolean, default: false },
    options: [String],
    order: { type: Number }
  }],

  // --- Merchandise Event Specifics ---
  // For Merchandise Events: T-shirts, hoodies, kits, etc. (Individual purchase only)
  merchandiseDetails: {
    itemName: {
      type: String
    },
    description: {
      type: String
    },
    variants: [{
      size: String,
      color: String,
      stockQuantity: Number
    }],
    purchaseLimitPerParticipant: {
      type: Number,
      default: 1
    },
    // Legacy fields retained for backward compatibility with existing flows/data
    attributes: [{
      name: String,
      values: [String]
    }],
    stockQuantity: {
      type: Number
    },
    purchaseLimitPerUser: {
      type: Number
    }
  }
}, { timestamps: true });

eventSchema.pre('save', async function () {
  if (
    this.startDate &&
    this.endDate &&
    this.startDate > this.endDate
  ) {
    throw new Error(
      'Event start date must be before end date'
    );
  }
});


module.exports = mongoose.model('Event', eventSchema);