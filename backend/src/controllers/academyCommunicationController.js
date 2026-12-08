
import mongoose from 'mongoose';
import AcademyCourse from '../models/AcademyCourse.js';
import AcademyEnrollment from '../models/AcademyEnrollment.js';
import AcademyConversation from '../models/AcademyConversation.js';
import AcademyMessage from '../models/AcademyMessage.js';
import User from '../models/User.js';

const MESSAGE_LIMIT = 50;

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function getParticipantRole(user) {
  if (user.role === 'attendee') return 'student';
  if (user.role === 'tutor') return 'tutor';
  return null;
}

async function getAuthorizedCourseConversation(user, courseId, otherUserId) {
  if (!isValidId(courseId) || !isValidId(otherUserId)) {
    return { error: 'Invalid course or participant ID.', status: 400 };
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return { error: 'Course not found.', status: 404 };
  }

  const role = getParticipantRole(user);

  if (role === 'student') {
    const tutorAssigned = course.tutors.some(
      tutorId => tutorId.toString() === otherUserId
    );

    if (!tutorAssigned) {
      return {
        error: 'This tutor is not assigned to the selected course.',
        status: 403
      };
    }

    const tutor = await User.findOne({
      _id: otherUserId,
      role: 'tutor',
      isActive: { $ne: false }
    });

    if (!tutor) {
      return {
        error: 'The selected tutor is unavailable.',
        status: 404
      };
    }

    const enrollment = await AcademyEnrollment.findOne({
      user: user._id,
      courseTitle: course.title,
      status: 'enrolled'
    });

    if (!enrollment) {
      return {
        error: 'You must be enrolled in this course to contact its tutor.',
        status: 403
      };
    }

    return {
      course,
      studentId: user._id,
      tutorId: otherUserId
    };
  }

  if (role === 'tutor') {
    if (user._id.toString() === otherUserId) {
      return {
        error: 'Please select a student to start a conversation.',
        status: 400
      };
    }

    const student = await User.findOne({
      _id: otherUserId,
      role: 'attendee',
      isActive: { $ne: false }
    });

    if (!student) {
      return {
        error: 'The selected student is unavailable.',
        status: 404
      };
    }


    const tutorAssigned = course.tutors.some(
      tutorId => tutorId.toString() === user._id.toString()
    );

    if (!tutorAssigned) {
      return {
        error: 'You are not assigned to this course.',
        status: 403
      };
    }

    const enrollment = await AcademyEnrollment.findOne({
      user: otherUserId,
      courseTitle: course.title,
      status: 'enrolled'
    });

    if (!enrollment) {
      return {
        error: 'This student is not enrolled in the course.',
        status: 403
      };
    }

    return {
      course,
      studentId: otherUserId,
      tutorId: user._id
    };
  }

  return {
    error: 'Academy student or tutor access required.',
    status: 403
  };
}


async function verifyConversationAccess(user, conversationId) {
  if (!isValidId(conversationId)) {
    return { error: 'Invalid conversation ID.', status: 400 };
  }

  const conversation = await AcademyConversation.findById(conversationId);

  if (!conversation) {
    return { error: 'Conversation not found.', status: 404 };
  }

  const userId = user._id.toString();
  const isStudent = conversation.student.toString() === userId;
  const isTutor = conversation.tutor.toString() === userId;

  if (!isStudent && !isTutor) {
    return { error: 'You cannot access this conversation.', status: 403 };
  }

  if (
    (isStudent && user.role !== 'attendee') ||
    (isTutor && user.role !== 'tutor')
  ) {
    return {
      error: 'Your account role does not permit access to this conversation.',
      status: 403
    };
  }

  const course = await AcademyCourse.findById(conversation.course);

  if (!course) {
    return { error: 'Course not found.', status: 404 };
  }

  const tutorAssigned = course.tutors.some(
    tutorId => tutorId.toString() === conversation.tutor.toString()
  );

  if (!tutorAssigned) {
    return {
      error: 'This tutor is no longer assigned to the course.',
      status: 403
    };
  }

  const enrollment = await AcademyEnrollment.findOne({
    user: conversation.student,
    courseTitle: course.title,
    status: 'enrolled'
  });

  if (!enrollment) {
    return {
      error: 'The student is no longer enrolled in this course.',
      status: 403
    };
  }

  return { conversation, course };
}

export async function openConversation(req, res, next) {
  try {
    const { courseId, participantId } = req.body;

    const access = await getAuthorizedCourseConversation(
      req.user,
      courseId,
      participantId
    );

    if (access.error) {
      return res.status(access.status).json({
        message: access.error
      });
    }

    let conversation = await AcademyConversation.findOne({
      student: access.studentId,
      tutor: access.tutorId,
      course: access.course._id
    });

    if (!conversation) {
      try {
        conversation = await AcademyConversation.create({
          student: access.studentId,
          tutor: access.tutorId,
          course: access.course._id
        });
      } catch (error) {
        if (error.code !== 11000) throw error;

        conversation = await AcademyConversation.findOne({
          student: access.studentId,
          tutor: access.tutorId,
          course: access.course._id
        });
      }
    }

    const populated = await AcademyConversation.findById(conversation._id)
      .populate('student', 'firstName lastName profilePhoto')
      .populate('tutor', 'firstName lastName profilePhoto')
      .populate('course', 'title');

    return res.json({ conversation: populated });
  } catch (error) {
    next(error);
  }
}


export async function listConversations(req, res, next) {
  try {
    const role = getParticipantRole(req.user);

    if (!role) {
      return res.status(403).json({
        message: 'Academy student or tutor access required.'
      });
    }

    const filter = role === 'student'
      ? { student: req.user._id }
      : { tutor: req.user._id };

    const conversations = await AcademyConversation.find(filter)
      .populate('student', 'firstName lastName profilePhoto')
      .populate('tutor', 'firstName lastName profilePhoto')
      .populate('course', 'title tutors')
      .sort({ lastMessageAt: -1 });

    const results = await Promise.all(
      conversations.map(async conversation => {
        const course = conversation.course;

        if (!course) return null;

        const tutorAssigned = course.tutors.some(
          tutorId =>
            tutorId.toString() === conversation.tutor._id.toString()
        );

        if (!tutorAssigned) return null;

        const enrollment = await AcademyEnrollment.findOne({
          user: conversation.student._id,
          courseTitle: course.title,
          status: 'enrolled'
        });

        if (!enrollment) return null;

        const unreadCount = await AcademyMessage.countDocuments({
          conversation: conversation._id,
          recipient: req.user._id,
          readAt: null
        });

        const result = conversation.toObject();

        result.course = {
          _id: course._id,
          title: course.title
        };

        result.unreadCount = unreadCount;

        return result;
      })
    );

    return res.json({
      conversations: results.filter(Boolean)
    });
  } catch (error) {
    next(error);
  }
}


export async function listMessages(req, res, next) {
  try {
    const access = await verifyConversationAccess(
      req.user,
      req.params.conversationId
    );

    if (access.error) {
      return res.status(access.status).json({
        message: access.error
      });
    }

    const filter = {
      conversation: access.conversation._id
    };

    if (req.query.before) {
      if (!isValidId(req.query.before)) {
        return res.status(400).json({
          message: 'Invalid message history cursor.'
        });
      }

      const cursorMessage = await AcademyMessage.findOne({
        _id: req.query.before,
        conversation: access.conversation._id
      }).select('createdAt');

      if (!cursorMessage) {
        return res.status(400).json({
          message: 'Invalid message history cursor.'
        });
      }

      filter.$or = [
        { createdAt: { $lt: cursorMessage.createdAt } },
        {
          createdAt: cursorMessage.createdAt,
          _id: { $lt: cursorMessage._id }
        }
      ];
    }

    const fetchedMessages = await AcademyMessage.find(filter)
      .populate('sender', 'firstName lastName profilePhoto')
      .populate('recipient', 'firstName lastName profilePhoto')
      .sort({ createdAt: -1, _id: -1 })
      .limit(MESSAGE_LIMIT + 1);

    const hasMore = fetchedMessages.length > MESSAGE_LIMIT;

    const messages = fetchedMessages
      .slice(0, MESSAGE_LIMIT)
      .reverse();

    if (messages.length > 0) {
      await AcademyMessage.updateMany(
        {
          _id: { $in: messages.map(message => message._id) },
          recipient: req.user._id,
          readAt: null
        },
        {
          $set: { readAt: new Date() }
        }
      );
    }

    return res.json({
      messages,
      hasMore,
      nextCursor: hasMore ? messages[0]._id : null
    });
  } catch (error) {
    next(error);
  }
}


export async function sendMessage(req, res, next) {
  try {
    const { content } = req.body;

    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({
        message: 'Message content is required.'
      });
    }

    if (content.trim().length > 5000) {
      return res.status(400).json({
        message: 'Messages cannot exceed 5,000 characters.'
      });
    }

    const access = await verifyConversationAccess(
      req.user,
      req.params.conversationId
    );

    if (access.error) {
      return res.status(access.status).json({
        message: access.error
      });
    }

    const senderId = req.user._id;
    const isStudent =
      access.conversation.student.toString() === senderId.toString();

    const recipientId = isStudent
      ? access.conversation.tutor
      : access.conversation.student;

    const message = await AcademyMessage.create({
      conversation: access.conversation._id,
      sender: senderId,
      recipient: recipientId,
      content: content.trim()
    });

    access.conversation.lastMessage = content.trim().slice(0, 300);
    access.conversation.lastMessageAt = message.createdAt;

    await access.conversation.save();

    const populated = await AcademyMessage.findById(message._id)
      .populate('sender', 'firstName lastName profilePhoto')
      .populate('recipient', 'firstName lastName profilePhoto');

    return res.status(201).json({ message: populated });
  } catch (error) {
    next(error);
  }
}

export async function getUnreadMessageCount(req, res, next) {
  try {
    const role = getParticipantRole(req.user);

    if (!role) {
      return res.status(403).json({
        message: 'Academy student or tutor access required.'
      });
    }

    const unreadCount = await AcademyMessage.countDocuments({
      recipient: req.user._id,
      readAt: null
    });

    return res.json({ unreadCount });
  } catch (error) {
    next(error);
  }
}


export async function listStudentTutors(req, res, next) {
  try {
    if (req.user.role !== 'attendee') {
      return res.status(403).json({
        message: 'Student access required.'
      });
    }

    const enrollments = await AcademyEnrollment.find({
      user: req.user._id,
      status: 'enrolled'
    }).select('courseTitle');

    const courseTitles = [
      ...new Set(enrollments.map(item => item.courseTitle))
    ];

    if (courseTitles.length === 0) {
      return res.json({ tutors: [] });
    }

    const courses = await AcademyCourse.find({
      title: { $in: courseTitles },
      published: true
    }).populate({
      path: 'tutors',
      select: 'firstName lastName profilePhoto role isActive',
      match: {
        role: 'tutor',
        isActive: { $ne: false }
      }
    });

    const tutorMap = new Map();

    for (const course of courses) {
      for (const tutor of course.tutors) {
        if (!tutor) continue;

        const tutorId = tutor._id.toString();

        if (!tutorMap.has(tutorId)) {
          tutorMap.set(tutorId, {
            _id: tutor._id,
            firstName: tutor.firstName,
            lastName: tutor.lastName,
            profilePhoto: tutor.profilePhoto,
            courses: []
          });
        }

        tutorMap.get(tutorId).courses.push({
          _id: course._id,
          title: course.title
        });
      }
    }

    return res.json({
      tutors: Array.from(tutorMap.values())
    });
  } catch (error) {
    next(error);
  }
}

