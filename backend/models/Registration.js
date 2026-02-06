mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  eventType: { type: String, enum: ['Normal', 'Merchandise'], required: true },
  status: { 
    type: String, 
    enum: ['Draft', 'Published', 'Ongoing', 'Closed', 'Completed'], 
    default: 'Draft' 
  },
  
  // Logistics
  eligibility: { type: String },
  registrationDeadline: { type: Date, required: true },
  startDate: { type: Date },
  endDate: { type: Date },
  registrationLimit: { type: Number }, // Total capacity
  registrationFee: { type: Number, default: 0 },
  tags: [{ type: String }],

  // --- Normal Event Specifics ---
  customFormSchema: [{
    label: String,        // e.g., "T-shirt Size"
    fieldType: String,    // "text", "dropdown", "file", "checkbox"
    required: { type: Boolean, default: false },
    options: [String]     // For dropdowns
  }],

  // --- Merchandise Specifics ---
  merchandiseDetails: {
    attributes: [{ 
      name: String,       // e.g., "Size"
      values: [String]    // e.g., ["S", "M", "L", "XL"]
    }],
    stockQuantity: { type: Number },
    purchaseLimitPerUser: { type: Number, default: 1 }
  }
}, { timestamps: true });

module.exports = mongoose.model('Event', eventSchema);