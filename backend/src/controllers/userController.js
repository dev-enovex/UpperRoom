
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import User from '../models/User.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/users
export async function listUsers(req, res) {
  try {
    const search = String(req.query.search || '').trim();
    const filter = {};

    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { firstName: pattern },
        { lastName: pattern },
        { email: pattern },
      ];
    }

    const [
  users,
  totalUsers,
  totalAdmins,
  totalAttendees,
  totalTutors,
] = await Promise.all([
        User.find(filter)
          .select('firstName lastName email phone role profilePhoto tutorApplicationStatus tutorApplicationSubmittedAt isVerified isActive createdAt')
          .sort({ createdAt: -1 })
          .limit(500)
          .lean(),

        User.countDocuments({ isActive: { $ne: false } }),
        User.countDocuments({ role: 'admin', isActive: { $ne: false } }),
        User.countDocuments({ role: 'attendee', isActive: { $ne: false } }),
	User.countDocuments({ role: 'tutor', isActive: { $ne: false } }),
      ]);

    return res.json({
      users,
      stats: {
  totalUsers,
  totalAdmins,
  totalAttendees,
  totalTutors,
},
    });
  } catch (error) {
    console.error('List users error:', error.message);
    return res.status(500).json({
      message: 'Unable to load registered users.',
    });
  }
}

// PATCH /api/users/:id/role
export async function updateUserRole(req, res) {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (!['admin', 'tutor', 'attendee'].includes(role)) {
  return res.status(400).json({
    message: 'Role must be admin, tutor or attendee.',
  });
}

    const targetUser = await User.findById(id);

    if (!targetUser || targetUser.isActive === false) {
      return res.status(404).json({ message: 'Active user not found.' });
    }

    if (targetUser.role === role) {
      return res.json({ message: 'The user already has this role.' });
    }

    if (targetUser.role === 'admin' && role === 'attendee') {
      const adminCount = await User.countDocuments({
        role: 'admin',
        isActive: { $ne: false },
      });

      if (adminCount <= 1) {
        return res.status(409).json({
          message: 'You cannot remove the last administrator.',
        });
      }
    }

   targetUser.role = role;

if (role === 'tutor') {
  targetUser.tutorApplicationStatus = 'approved';
  targetUser.tutorApplicationReviewedAt = new Date();
  targetUser.tutorApplicationReviewedBy = req.user._id;
} else if (targetUser.role !== 'tutor' && role === 'attendee') {
  targetUser.tutorApplicationStatus = 'not_applicable';
  targetUser.tutorApplicationReviewedAt = null;
  targetUser.tutorApplicationReviewedBy = null;
}

await targetUser.save();

   const roleMessages = {
  admin: 'User has been promoted to administrator.',
  tutor: 'User has been assigned the tutor role.',
  attendee: 'User role has been changed to attendee.',
};

return res.json({
  message: roleMessages[role],
});
  } catch (error) {
    console.error('Update user role error:', error.message);
    return res.status(500).json({
      message: 'Unable to update the user role.',
    });
  }
}

// DELETE /api/users/:id
// Anonymise and deactivate an account while preserving its records.
export async function deleteUser(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (String(req.user._id) === String(id)) {
      return res.status(403).json({
        message: 'You cannot delete your own administrator account.',
      });
    }

    const targetUser = await User.findById(id);

    if (!targetUser || targetUser.isActive === false) {
      return res.status(404).json({
        message: 'Active user not found.',
      });
    }

    if (targetUser.role === 'admin') {
      const adminCount = await User.countDocuments({
        role: 'admin',
        isActive: { $ne: false },
      });

      if (adminCount <= 1) {
        return res.status(409).json({
          message: 'You cannot delete the last administrator.',
        });
      }
    }

    // Keep the database ID so existing tickets, orders and
    // Academy enrolments remain connected to this account.
    const privatePassword = randomBytes(48).toString('hex');

    targetUser.firstName = 'Deactivated';
    targetUser.lastName = 'Account';
    targetUser.email = `deactivated-${targetUser._id}@accounts.invalid`;
    targetUser.phone = '';
    targetUser.password = await bcrypt.hash(privatePassword, 12);
    targetUser.isVerified = false;
    targetUser.isActive = false;

    await targetUser.save();

    return res.json({
      message: 'Account deactivated and personal details anonymised. Existing event and payment records have been preserved.',
    });
  } catch (error) {
    console.error('Delete user error:', error.message);
    return res.status(500).json({
      message: 'Unable to deactivate this account.',
    });
  }
}

// GET /api/users/tutor-applications
export async function listTutorApplications(req, res) {
  try {
    const applications = await User.find({
      tutorApplicationStatus: 'pending',
      isActive: { $ne: false },
    })
      .select(
        'firstName lastName email phone profilePhoto tutorApplicationStatus tutorApplicationSubmittedAt'
      )
      .sort({ tutorApplicationSubmittedAt: -1 })
      .lean();

    return res.json({ applications });
  } catch (error) {
    console.error('Tutor applications error:', error.message);

    return res.status(500).json({
      message: 'Unable to load tutor applications.',
    });
  }
}

// PATCH /api/users/:id/tutor-application
export async function reviewTutorApplication(req, res) {
  try {
    const { id } = req.params;
    const { decision } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: 'Invalid user ID.',
      });
    }

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({
        message: 'Decision must be approved or rejected.',
      });
    }

    const applicant = await User.findOne({
      _id: id,
      tutorApplicationStatus: 'pending',
      isActive: { $ne: false },
    });

    if (!applicant) {
      return res.status(404).json({
        message: 'Pending tutor application not found.',
      });
    }

    applicant.tutorApplicationStatus = decision;
    applicant.tutorApplicationReviewedAt = new Date();
    applicant.tutorApplicationReviewedBy = req.user._id;

    if (decision === 'approved') {
      applicant.role = 'tutor';
    } else {
      applicant.role = 'attendee';
    }

    await applicant.save();

    return res.json({
      message: decision === 'approved'
        ? 'Tutor application approved. The applicant can now access the Tutor Portal.'
        : 'Tutor application rejected. The applicant remains an attendee.',
    });
  } catch (error) {
    console.error('Tutor application review error:', error.message);

    return res.status(500).json({
      message: 'Unable to review tutor application.',
    });
  }
}
