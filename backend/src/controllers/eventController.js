import { randomUUID } from 'node:crypto';
import { put } from '@vercel/blob';
import Event from '../models/Event.js';

export async function listEvents(req, res) {
  const filter =
    req.query.all === 'true' && req.user?.role === 'admin'
      ? {}
      : { status: 'published' };

  const events = await Event.find(filter).sort({ date: 1 });

  res.json({ events });
}

export async function listAdminEvents(req, res) {
  try {
    const events = await Event.find({}).sort({ date: 1 });
    return res.json({ events });
  } catch (error) {
    console.error('List admin events error:', error);
    return res.status(500).json({
      message: 'Unable to load events.',
    });
  }
}

export async function getEvent(req, res) {
  const event = await Event.findById(req.params.id);

  if (
    !event ||
    (event.status !== 'published' && req.user?.role !== 'admin')
  ) {
    return res.status(404).json({ message: 'Event not found.' });
  }

  res.json({ event });
}

export async function createEvent(req, res) {
  try {
    const {
      title,
      description,
      date,
      venue,
      status,
      ticketTypes = [],
    } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({
        message: 'Event title is required.',
      });
    }

    let banner = '';

    if (req.file) {
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        return res.status(500).json({
          message: 'Flyer storage is not configured on the server.',
        });
      }

      const extension = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      }[req.file.mimetype];

      const blob = await put(
        `events/${Date.now()}-${randomUUID()}.${extension}`,
        req.file.buffer,
        {
          access: 'public',
          addRandomSuffix: false,
          contentType: req.file.mimetype,
        }
      );

      banner = blob.url;
    }

    const event = await Event.create({
      title: title.trim(),
      description,
      date: date || undefined,
      venue,
      status,
      banner,
      ticketTypes,
      createdBy: req.user._id,
    });

    res.status(201).json({ event });
  } catch (error) {
    console.error('Create event error:', error);

    res.status(500).json({
      message: 'Unable to create event. Please try again.',
    });
  }
}

export async function updateEventStatus(req, res) {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      'draft',
      'published',
      'cancelled',
      'completed',
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid event status.',
      });
    }

    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { status },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!event) {
      return res.status(404).json({
        message: 'Event not found.',
      });
    }

    return res.json({
      message: 'Event status updated successfully.',
      event,
    });
  } catch (error) {
    console.error('Update event status error:', error);

    return res.status(500).json({
      message: 'Unable to update event status.',
    });
  }
}
