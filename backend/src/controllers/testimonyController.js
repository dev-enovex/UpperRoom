import Testimony from '../models/Testimony.js';

const allowedCategories = [
  'academy',
  'mentorship',
  'events',
  'other',
];

// Public: Submit a testimony for admin review
export async function submitTestimony(req, res) {
  try {
    const {
      fullName,
      email,
      category,
      programme,
      testimony,
      consentToPublish,
    } = req.body;

       if (
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      fullName.trim().length > 100 ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      email.trim().length > 254 ||
      !allowedCategories.includes(category) ||
      (programme !== undefined &&
        (typeof programme !== 'string' || programme.trim().length > 160)) ||
      typeof testimony !== 'string' ||
      testimony.trim().length < 30 ||
      testimony.trim().length > 5000
    ) {
      return res.status(400).json({
        message: 'Please check your details and complete all required fields correctly.',
      });
    }

    if (consentToPublish !== true) {
      return res.status(400).json({
        message: 'Please give permission before submitting.',
      });
    }

    const submission = await Testimony.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      category,
      programme: programme?.trim() || '',
      testimony: testimony.trim(),
      consentToPublish: true,
    });

    return res.status(201).json({
      message: 'Your testimony has been submitted for review. Thank you for sharing!',
      testimony: {
        id: submission._id,
        status: submission.status,
      },
    });
  } catch (error) {
    console.error('Submit testimony error:', error);
    return res.status(500).json({
      message: 'Unable to submit your testimony at this time.',
    });
  }
}

// Public: Display published testimonies only
export async function listPublishedTestimonies(req, res) {
  try {
    const filter = { status: 'published' };

    if (req.query.featured === 'true') {
      filter.isFeatured = true;
    }

    const testimonies = await Testimony.find(filter)
      .select('-email -reviewedBy')
      .sort({ isFeatured: -1, createdAt: -1 })
      .lean();

    return res.json({ testimonies });
  } catch (error) {
    console.error('List testimonies error:', error);
    return res.status(500).json({
      message: 'Unable to load testimonies.',
    });
  }
}

// Admin: Display all submissions
export async function listAdminTestimonies(req, res) {
  try {
    const testimonies = await Testimony.find()
      .select('-email')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ testimonies });
  } catch (error) {
    console.error('List admin testimonies error:', error);
    return res.status(500).json({
      message: 'Unable to load testimony submissions.',
    });
  }
}

// Admin: Update, approve, reject, feature or edit a testimony
export async function updateTestimony(req, res) {
  try {
    const { id } = req.params;
    const {
      status,
      isFeatured,
      fullName,
      category,
      programme,
      testimony,
    } = req.body;

    const item = await Testimony.findById(id);

    if (!item) {
      return res.status(404).json({
        message: 'Testimony not found.',
      });
    }

    if (
      status !== undefined &&
      !['pending', 'published', 'rejected'].includes(status)
    ) {
      return res.status(400).json({
        message: 'Invalid testimony status.',
      });
    }

    if (
      category !== undefined &&
      !allowedCategories.includes(category)
    ) {
      return res.status(400).json({
        message: 'Invalid testimony category.',
      });
    }

        if (
      fullName !== undefined &&
      (typeof fullName !== 'string' ||
        !fullName.trim() ||
        fullName.trim().length > 100)
    ) {
      return res.status(400).json({
        message: 'Please provide a valid name.',
      });
    }

    if (
      programme !== undefined &&
      (typeof programme !== 'string' || programme.trim().length > 160)
    ) {
      return res.status(400).json({
        message: 'Please provide a valid programme name.',
      });
    }

    if (
      testimony !== undefined &&
      (typeof testimony !== 'string' ||
        testimony.trim().length < 30 ||
        testimony.trim().length > 5000)
    ) {
      return res.status(400).json({
        message: 'Testimony must contain between 30 and 5,000 characters.',
      });
    }

    if (fullName !== undefined) item.fullName = fullName.trim();
    if (category !== undefined) item.category = category;
    if (programme !== undefined) item.programme = programme.trim();
    if (testimony !== undefined) item.testimony = testimony.trim();

    if (status !== undefined) {
      item.status = status;
      item.reviewedBy = req.user._id;
      item.reviewedAt = new Date();
    }

    if (isFeatured !== undefined) {
      item.isFeatured = isFeatured === true;
    }

    if (item.status !== 'published') {
      item.isFeatured = false;
    }

    await item.save();

    return res.json({
      message: 'Testimony updated successfully.',
      testimony: {
        id: item._id,
        status: item.status,
        isFeatured: item.isFeatured,
      },
    });
  } catch (error) {
    console.error('Update testimony error:', error);
    return res.status(500).json({
      message: 'Unable to update testimony.',
    });
  }
}