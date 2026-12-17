const Event = require("../models/Event");
const Registration = require("../models/Registration");
const User = require("../models/User");
const ParticipantProfile = require("../models/Participant");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Fuse = require("fuse.js");
const { sendDiscordWebhook } = require('../utils/discordWebhook');

function parseUTCDateInput(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Auto-update event statuses based on current date/time:
 *   Published  + startDate <= now  => Ongoing
 *   Ongoing    + endDate   <= now  => Completed
 * Runs bulk DB updates for performance.
 */
async function syncEventStatuses() {
  const now = new Date();
  try {
    await Event.updateMany(
      { status: 'Published', startDate: { $lte: now } },
      { $set: { status: 'Ongoing' } }
    );
    await Event.updateMany(
      { status: 'Ongoing', endDate: { $lte: now } },
      { $set: { status: 'Completed' } }
    );
  } catch (err) {
    console.error('Auto-status sync failed:', err.message);
  }
}

function parseRangeBound(value, isEnd) {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T${isEnd ? '23:59:59.999' : '00:00:00.000'}+05:30`);
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeMerchandiseDetails(rawDetails = {}) {
  const normalizedVariants = Array.isArray(rawDetails.variants)
    ? rawDetails.variants.map((variant) => ({
      size: (variant?.size || '').trim(),
      color: (variant?.color || '').trim(),
      stockQuantity: Number(variant?.stockQuantity ?? 0)
    }))
    : [];

  const purchaseLimit = Number(
    rawDetails.purchaseLimitPerParticipant
      ?? rawDetails.purchaseLimitPerUser
      ?? 1
  );

  return {
    itemName: (rawDetails.itemName || '').trim(),
    description: (rawDetails.description || '').trim(),
    variants: normalizedVariants,
    purchaseLimitPerParticipant: purchaseLimit,
    stockQuantity: normalizedVariants.reduce((sum, variant) => sum + (variant.stockQuantity || 0), 0),
    purchaseLimitPerUser: purchaseLimit,
    attributes: Array.isArray(rawDetails.attributes) ? rawDetails.attributes : []
  };
}

function validateMerchandiseDetails(merchandiseDetails) {
  if (!merchandiseDetails.itemName) {
    return 'Merchandise itemName is required.';
  }

  if (!Array.isArray(merchandiseDetails.variants) || merchandiseDetails.variants.length === 0) {
    return 'Merchandise must include at least one variant.';
  }

  for (const variant of merchandiseDetails.variants) {
    if (!variant.size || !variant.color) {
      return 'Each merchandise variant must include size and color.';
    }
    if (Number.isNaN(variant.stockQuantity) || variant.stockQuantity < 0) {
      return 'Each merchandise variant stockQuantity must be a number greater than or equal to 0.';
    }
  }

  if (Number.isNaN(merchandiseDetails.purchaseLimitPerParticipant) || merchandiseDetails.purchaseLimitPerParticipant < 1) {
    return 'Merchandise purchaseLimitPerParticipant must be at least 1.';
  }

  return null;
}

function validateCustomFormSchema(customFormSchema) {
  if (!Array.isArray(customFormSchema) || customFormSchema.length === 0) return null;
  const seenLabels = new Set();
  for (const field of customFormSchema) {
    const label = typeof field?.label === 'string' ? field.label.trim() : '';
    if (!label) {
      return 'Every custom form field must have a non-empty label.';
    }
    const normalized = label.toLowerCase();
    if (seenLabels.has(normalized)) {
      return `Duplicate custom form field label: "${label}".`;
    }
    seenLabels.add(normalized);
    if (['dropdown', 'radio'].includes(field.fieldType)) {
      const opts = Array.isArray(field.options) ? field.options.filter(Boolean) : [];
      if (opts.length === 0) {
        return `Custom form field "${label}" must have at least one option.`;
      }
    }
  }
  return null;
}

async function notifyDiscordOnPublish(event) {
  try {
    const organizerUser = await User.findById(event.organizer).populate('organizerProfile');
    const webhookUrl = organizerUser && organizerUser.organizerProfile
      ? organizerUser.organizerProfile.discordWebhook
      : null;
    await sendDiscordWebhook(webhookUrl, event);
  } catch (webhookErr) {
    console.error('Discord webhook failed:', webhookErr.message);
  }
}

// Create a new event (Organizer only)
const createEvent = async (req, res) => {
  try {
    const { title, description, eventType, eligibility, registrationDeadline, startDate, endDate, registrationLimit, registrationFee, tags, customFormSchema, merchandiseDetails } = req.body;
    const requiredFields = {
      title,
      description,
      eventType,
      eligibility,
      registrationDeadline,
      startDate,
      endDate,
      registrationLimit,
      registrationFee
    };
    const missingFields = Object.entries(requiredFields)
      .filter(([, value]) => value === undefined || value === null || value === '')
      .map(([field]) => field);

    if (missingFields.length > 0) {
      return res.status(400).json({ message: `Missing required fields: ${missingFields.join(', ')}` });
    }

    const parsedRegistrationDeadline = parseUTCDateInput(registrationDeadline);
    const parsedStartDate = parseUTCDateInput(startDate);
    const parsedEndDate = parseUTCDateInput(endDate);

    if (!parsedRegistrationDeadline || !parsedStartDate || !parsedEndDate) {
      return res.status(400).json({ message: 'Invalid date format.' });
    }

    if (parsedStartDate >= parsedEndDate) {
      return res.status(400).json({ message: 'Event start date must be before end date.' });
    }

    if (parsedRegistrationDeadline >= parsedStartDate) {
      return res.status(400).json({ message: 'Registration deadline must be before event start date.' });
    }

    if (Number.isNaN(Number(registrationLimit)) || Number(registrationLimit) < 1) {
      return res.status(400).json({ message: 'Registration limit must be at least 1.' });
    }
    if (Number.isNaN(Number(registrationFee)) || Number(registrationFee) < 0) {
      return res.status(400).json({ message: 'Registration fee must be 0 or greater.' });
    }

    let normalizedMerchandiseDetails = {};
    if (eventType === 'Merchandise') {
      normalizedMerchandiseDetails = normalizeMerchandiseDetails(merchandiseDetails || {});
      const merchandiseError = validateMerchandiseDetails(normalizedMerchandiseDetails);
      if (merchandiseError) {
        return res.status(400).json({ message: merchandiseError });
      }
    } else if (eventType === 'Normal') {
      const formError = validateCustomFormSchema(customFormSchema);
      if (formError) {
        return res.status(400).json({ message: formError });
      }
    }

    // Parse tags: accept either a comma-separated string or an array
    const parsedTags = Array.isArray(tags)
      ? tags.flatMap(t => String(t).split(',').map(s => s.trim())).filter(Boolean)
      : (typeof tags === 'string' ? tags.split(',').map(t => t.trim()).filter(Boolean) : []);
    const event = await Event.create({
      title,
      description,
      organizer: req.user.sub,
      eventType,
      eligibility,
      registrationDeadline: parsedRegistrationDeadline,
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      registrationLimit,
      registrationFee,
      tags: parsedTags,
      customFormSchema: eventType === 'Normal' ? customFormSchema : [],
      merchandiseDetails: eventType === 'Merchandise' ? normalizedMerchandiseDetails : {},
      status: 'Draft'
    });

    return res.status(201).json({ message: "Event created successfully", event });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to create event" });
  }
};

// Get all events with filters
const getAllEvents = async (req, res) => {
  try {
    // Auto-sync event statuses before fetching
    await syncEventStatuses();

    const {
      search,
      eventType,
      eligibility,
      startDate,
      endDate,
      startDateFrom,
      startDateTo,
      organizerId,
      organizers,
      status,
      limit = 50,
      tags,
      organizer,
      trending
    } = req.query;

    const publicStatuses = ['Published', 'Ongoing', 'Completed'];
    const query = { status: { $in: publicStatuses } };
    const andConditions = [];

    if (req.user && req.user.role === 'admin') {
      delete query.status;
      if (status) {
        query.status = status;
      }
    } else if (req.user && req.user.role === 'organizer') {
      delete query.status;
      if (status === 'Draft') {
        query.status = 'Draft';
        andConditions.push({ organizer: req.user.sub });
      } else if (status) {
        query.status = status;
      } else {
        andConditions.push({
          $or: [
            { status: { $in: publicStatuses } },
            { status: 'Draft', organizer: req.user.sub }
          ]
        });
      }
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    if (eventType) {
      query.eventType = eventType;
    }

    if (eligibility) {
      query.eligibility = eligibility;
    }

    const fromBound = parseRangeBound(startDateFrom || startDate, false);
    const toBound = parseRangeBound(startDateTo || endDate, true);
    if (fromBound || toBound) {
      query.startDate = {};
      if (fromBound) query.startDate.$gte = fromBound;
      if (toBound) query.startDate.$lte = toBound;
    }

    if (organizers) {
      const orgList = String(organizers).split(',').map(id => id.trim()).filter(Boolean);
      if (orgList.length > 0) {
        query.organizer = { $in: orgList };
      }
    } else if (organizer) {
      query.organizer = organizer;
    } else if (organizerId) {
      query.organizer = organizerId;
    }

    if (tags) {
      const tagList = tags.split(',').map(t => t.trim()).filter(Boolean);
      if (tagList.length > 0) {
        query.tags = { $in: tagList };
      }
    }

    let events = await Event.find(query)
      .populate({
        path: 'organizer',
        select: 'email',
        populate: {
          path: 'organizerProfile',
          select: 'organizationName'
        }
      })
      .sort({ createdAt: -1 });

    // Fuse.js fuzzy search across title, organizer, tags, and description (supports typos)
    if (search && String(search).trim()) {
      const fuse = new Fuse(events, {
        keys: [
          { name: 'title', weight: 3 },
          { name: 'organizer.organizerProfile.organizationName', weight: 2 },
          { name: 'organizer.email', weight: 1 },
          { name: 'tags', weight: 1 },
          { name: 'description', weight: 0.5 },
        ],
        threshold: 0.45,
        ignoreLocation: true,
        includeScore: true,
        useExtendedSearch: false,
      });
      events = fuse.search(String(search).trim()).map(r => r.item);
    }

    // Trending sort: order by registration count in the last 24 hours
    if (trending === 'true') {
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const eventIds = events.map(e => e._id);
      const regCounts = await Registration.aggregate([
        { $match: { event: { $in: eventIds }, status: 'Registered', registrationDate: { $gte: since24h } } },
        { $group: { _id: '$event', count: { $sum: 1 } } }
      ]);
      const countMap = Object.fromEntries(regCounts.map(r => [r._id.toString(), r.count]));
      // Keep events that have at least 1 registration in last 24h at top; others follow
      events = [...events].sort((a, b) => (countMap[b._id.toString()] || 0) - (countMap[a._id.toString()] || 0));
    }

    // Personalised sort for participants: preferred events first
    try {
      // Attempt optional token decode even on public route
      let caller = req.user;
      if (!caller) {
        const header = req.headers.authorization || '';
        const [type, token] = header.split(' ');
        if (type === 'Bearer' && token && process.env.JWT_SECRET) {
          try { caller = jwt.verify(token, process.env.JWT_SECRET); } catch (err) { console.error("JWT personalization decode failed:", err.message); }
        }
      }

      if (caller && caller.role === 'participant') {
        const user = await User.findById(caller.sub);
        const profile = user && user.participantProfile
          ? await ParticipantProfile.findById(user.participantProfile)
          : null;

        if (profile) {
          const interests = profile.interests || [];
          const followedClubs = (profile.followedClubs || []).map(id => id.toString());

          events = [...events].sort((a, b) => {
            const aMatch =
              (a.tags || []).some(tag => interests.includes(tag)) ||
              followedClubs.includes(a.organizer?._id?.toString());
            const bMatch =
              (b.tags || []).some(tag => interests.includes(tag)) ||
              followedClubs.includes(b.organizer?._id?.toString());
            if (aMatch && !bMatch) return -1;
            if (!aMatch && bMatch) return 1;
            return 0;
          });
        }
      }
    } catch (err) {
      console.error(err);
      // Non-blocking: if preference sort fails, return unmodified list
    }

    const parsedLimit = parseInt(limit, 10);
    if (!Number.isNaN(parsedLimit) && parsedLimit > 0) {
      events = events.slice(0, parsedLimit);
    }

    return res.status(200).json({ events, count: events.length });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch events" });
  }
};

// Get trending events (top 5 in last 24 hours based on registrations)
const getTrendingEvents = async (req, res) => {
  try {
    await syncEventStatuses();
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const trending = await Registration.aggregate([
      {
        $match: {
          registrationDate: { $gte: yesterday },
          status: 'Registered'
        }
      },
      {
        $group: {
          _id: '$event',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: 5
      }
    ]);

    const eventIds = trending.map(t => t._id);
    const events = await Event.find({ _id: { $in: eventIds }, status: { $in: ['Published', 'Ongoing'] } })
      .populate({
        path: 'organizer',
        populate: {
          path: 'organizerProfile',
          select: 'organizationName'
        }
      });

    return res.status(200).json({ events });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch trending events" });
  }
};

// Get single event by ID
const getEventById = async (req, res) => {
  try {
    await syncEventStatuses();
    const { id } = req.params;

    const event = await Event.findById(id).populate({
      path: 'organizer',
      select: 'email',
      populate: {
        path: 'organizerProfile',
        select: 'organizationName'
      }
    });

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (event.status === 'Draft') {
      const isAdmin = req.user?.role === 'admin';
      const eventOrgId = event.organizer?._id ? event.organizer._id.toString() : event.organizer?.toString();
      const isOwner = req.user?.role === 'organizer' && eventOrgId === req.user.sub;
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: "This event is not published yet." });
      }
    }

    // Get registration count
    const registrationCount = await Registration.countDocuments({ event: id, status: 'Registered' });

    // Check if current user has registered
    let isRegistered = false;
    let myRegistration = null;
    if (req.user && req.user.role === 'participant') {
      const registration = await Registration.findOne({ event: id, participant: req.user.sub });
      isRegistered = !!registration;
      if (registration) {
        myRegistration = {
          id: registration._id,
          ticketId: registration.ticketId || null,
          qrCode: registration.qrCode || null,
          status: registration.status,
          paymentStatus: registration.paymentStatus,
          paymentApprovalStatus: registration.paymentApprovalStatus,
          paymentProofUrl: registration.paymentProofUrl || null,
          quantity: registration.quantity,
          paymentAmount: registration.paymentAmount
        };
      }
    }

    return res.status(200).json({
      event,
      registrationCount,
      isRegistered,
      myRegistration
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch event" });
  }
};

// Update event (Organizer only, with restrictions based on status)
const updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const event = await Event.findById(id);

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Check if user is the organizer
    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: "You are not authorized to update this event" });
    }

    const parsedDateUpdates = {};
    if (updates.registrationDeadline !== undefined) {
      const parsed = parseUTCDateInput(updates.registrationDeadline);
      if (!parsed) {
        return res.status(400).json({ message: 'Invalid registration deadline date format.' });
      }
      parsedDateUpdates.registrationDeadline = parsed;
    }
    if (updates.startDate !== undefined) {
      const parsed = parseUTCDateInput(updates.startDate);
      if (!parsed) {
        return res.status(400).json({ message: 'Invalid start date format.' });
      }
      parsedDateUpdates.startDate = parsed;
    }
    if (updates.endDate !== undefined) {
      const parsed = parseUTCDateInput(updates.endDate);
      if (!parsed) {
        return res.status(400).json({ message: 'Invalid end date format.' });
      }
      parsedDateUpdates.endDate = parsed;
    }

    if (updates.registrationLimit !== undefined) {
      const nextLimit = Number(updates.registrationLimit);
      if (Number.isNaN(nextLimit) || nextLimit < 1) {
        return res.status(400).json({ message: 'Registration limit must be at least 1.' });
      }
    }

    if (updates.registrationFee !== undefined) {
      const nextFee = Number(updates.registrationFee);
      if (Number.isNaN(nextFee) || nextFee < 0) {
        return res.status(400).json({ message: 'Registration fee must be 0 or greater.' });
      }
    }

    const registrationCount = await Registration.countDocuments({ event: id });
    if (registrationCount > 0) {
      if (updates.registrationLimit !== undefined && Number(updates.registrationLimit) < registrationCount) {
        return res.status(400).json({
          message: `Registration limit cannot be less than existing registrations (${registrationCount}).`
        });
      }
      if (updates.customFormSchema !== undefined && event.status === 'Draft') {
        const normalizeSchema = (arr) => (Array.isArray(arr) ? arr : []).map((f) => ({
          label: f?.label || '',
          fieldType: f?.fieldType || 'text',
          required: Boolean(f?.required),
          options: Array.isArray(f?.options) ? f.options : [],
          order: f?.order ?? 0,
        }));
        if (JSON.stringify(normalizeSchema(updates.customFormSchema)) !== JSON.stringify(normalizeSchema(event.customFormSchema))) {
          return res.status(400).json({ message: "Form cannot be modified after registrations begin." });
        }
      }

      const eligibilityChanged = updates.eligibility !== undefined && updates.eligibility !== event.eligibility;
      const dateChanged = (field) => {
        if (!parsedDateUpdates[field] || !event[field]) return false;
        return Math.floor(parsedDateUpdates[field].getTime() / 60000) !== Math.floor(new Date(event[field]).getTime() / 60000);
      };

      if (eligibilityChanged || dateChanged('startDate') || dateChanged('endDate')) {
        return res.status(400).json({ message: "Eligibility and event dates cannot be changed after registrations begin." });
      }
    }

    // Validate status transition
    if (updates.status) {
      const allowedTransitions = {
        Draft: ['Published'],
        Published: ['Ongoing'],
        Ongoing: ['Completed'],
        Completed: []
      };
      const currentStatus = event.status;
      if (!allowedTransitions[currentStatus].includes(updates.status)) {
        return res.status(400).json({ message: "Invalid status transition." });
      }
    }

    const wasDraft = event.status === 'Draft';
    const isPublishing = updates.status === 'Published';

    const nextRegistrationDeadline = parsedDateUpdates.registrationDeadline || event.registrationDeadline;
    const nextStartDate = parsedDateUpdates.startDate || event.startDate;
    const nextEndDate = parsedDateUpdates.endDate || event.endDate;

    if (nextStartDate && nextEndDate && nextStartDate >= nextEndDate) {
      return res.status(400).json({ message: 'Event start date must be before end date.' });
    }
    if (nextRegistrationDeadline && nextStartDate && nextRegistrationDeadline >= nextStartDate) {
      return res.status(400).json({ message: 'Registration deadline must be before event start date.' });
    }

    Object.assign(updates, parsedDateUpdates);

    // Normalize tags if provided
    if (updates.tags !== undefined) {
      updates.tags = Array.isArray(updates.tags)
        ? updates.tags.flatMap(t => String(t).split(',').map(s => s.trim())).filter(Boolean)
        : (typeof updates.tags === 'string' ? updates.tags.split(',').map(t => t.trim()).filter(Boolean) : []);
    }

    const nextEventType = updates.eventType || event.eventType;
    if (event.status === 'Draft') {
      if (nextEventType === 'Merchandise') {
        const existingMerchandise = event.merchandiseDetails?.toObject
          ? event.merchandiseDetails.toObject()
          : (event.merchandiseDetails || {});

        const mergedMerchandise = {
          ...existingMerchandise,
          ...(updates.merchandiseDetails || {})
        };

        if (Array.isArray(updates.merchandiseDetails?.variants)) {
          mergedMerchandise.variants = updates.merchandiseDetails.variants;
        }

        const normalizedMerchandise = normalizeMerchandiseDetails(mergedMerchandise);
        const merchandiseError = validateMerchandiseDetails(normalizedMerchandise);
        if (merchandiseError) {
          return res.status(400).json({ message: merchandiseError });
        }

        updates.merchandiseDetails = normalizedMerchandise;
        updates.customFormSchema = [];
      } else if (nextEventType === 'Normal') {
        if (updates.customFormSchema !== undefined) {
          const formError = validateCustomFormSchema(updates.customFormSchema);
          if (formError) {
            return res.status(400).json({ message: formError });
          }
        }
        updates.merchandiseDetails = {};
      }
    }

    // Apply editing restrictions based on status
    if (event.status === 'Draft') {
      // Draft: free edits
      Object.assign(event, updates);
    } else if (event.status === 'Published') {
      // Published: limited edits - description, deadline, limit, status
      const allowedFields = ['description', 'registrationDeadline', 'registrationLimit', 'status'];
      allowedFields.forEach(field => {
        if (updates[field] !== undefined) {
          event[field] = updates[field];
        }
      });
    } else if (event.status === 'Ongoing' || event.status === 'Completed') {
      // Ongoing/Completed: only status change allowed
      if (updates.status) {
        event.status = updates.status;
      }
    }

    await event.save();

    // Send Discord webhook notification on Draft → Published transition
    if (wasDraft && isPublishing) {
      await notifyDiscordOnPublish(event);
    }

    return res.status(200).json({ message: "Event updated successfully", event });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to update event" });
  }
};

// Delete event (Organizer only, only if no registrations)
const deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;

    const event = await Event.findById(id);

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Check if user is the organizer
    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: "You are not authorized to delete this event" });
    }

    // Check if there are any registrations
    const registrationCount = await Registration.countDocuments({ event: id });
    if (registrationCount > 0) {
      return res.status(400).json({ message: "Cannot delete event with existing registrations" });
    }

    await Event.findByIdAndDelete(id);

    return res.status(200).json({ message: "Event deleted successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to delete event" });
  }
};

// Get events for a specific organizer (their dashboard)
const getOrganizerEvents = async (req, res) => {
  try {
    // Auto-sync event statuses before fetching
    await syncEventStatuses();

    const organizerId = req.user.sub;

    const events = await Event.find({ organizer: organizerId })
      .sort({ createdAt: -1 });

    const eventIds = events.map(e => e._id);
    const revenueAgg = eventIds.length > 0
      ? await Registration.aggregate([
          { $match: { event: { $in: eventIds }, paymentStatus: 'Completed' } },
          { $group: { _id: '$event', total: { $sum: '$paymentAmount' } } }
        ])
      : [];
    const revenueByEvent = Object.fromEntries(
      revenueAgg.map(row => [row._id.toString(), row.total || 0])
    );

    // Get registration counts and revenue for each event
    const eventsWithStats = await Promise.all(events.map(async (event) => {
      const registrations = await Registration.countDocuments({
        event: event._id,
        status: { $in: ['Registered', 'Completed'] }
      });

      const completedRegistrations = await Registration.countDocuments({
        event: event._id,
        status: 'Completed'
      });

      const revenue = revenueByEvent[event._id.toString()] ?? 0;

      return {
        ...event.toObject(),
        registrations,
        completedRegistrations,
        revenue
      };
    }));

    return res.status(200).json({ events: eventsWithStats });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch organizer events" });
  }
};

// Publish an event (change status from Draft to Published)
const publishEvent = async (req, res) => {
  try {
    const { id } = req.params;

    const event = await Event.findById(id);

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: "You are not authorized to publish this event" });
    }

    if (event.status !== 'Draft') {
      return res.status(400).json({ message: "Only draft events can be published" });
    }

    event.status = 'Published';
    await event.save();

    await notifyDiscordOnPublish(event);

    return res.status(200).json({ message: "Event published successfully", event });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to publish event" });
  }
};

module.exports = {
  createEvent,
  getAllEvents,
  getTrendingEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  getOrganizerEvents,
  publishEvent,
  syncEventStatuses
};
