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
    enum: ['Open to all', 'IIIT students only', 'Non-IIIT students only', 'Clubs only'],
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
    type: String
  }], // Event Tags (for categorization and search)

  // --- Normal Event Specifics ---
  // For Normal Events: workshops, talks, competitions (Single participant registration)
  // Custom registration form - dynamic form builder
  customFormSchema: [{
    label: String,        // Field label (e.g., "T-shirt Size", "Dietary Restrictions")
    fieldType: String,    // Field type: "text", "dropdown", "file", "checkbox", "textarea"
    required: { type: Boolean, default: false },
    options: [String]     // For dropdown fields (list of options)
  }],

  // --- Merchandise Event Specifics ---
  // For Merchandise Events: T-shirts, hoodies, kits, etc. (Individual purchase only)
  merchandiseDetails: {
    attributes: [{
      name: String,       // Attribute name (e.g., "Size", "Color")
      values: [String]    // Attribute values (e.g., ["S", "M", "L", "XL"])
    }],                   // Item details (size, color, variants)
    stockQuantity: {
      type: Number
    },                    // Stock quantity
    purchaseLimitPerUser: {
      type: Number,
      default: 1
    }                     // Configurable purchase limit per participant
  }
}, { timestamps: true });

// Validation: startDate should be before endDate
eventSchema.pre('save', function (next) {
  if (this.startDate && this.endDate && this.startDate > this.endDate) {
    return next(new Error('Event start date must be before end date'));
  }
  next();
});

module.exports = mongoose.model('Event', eventSchema);