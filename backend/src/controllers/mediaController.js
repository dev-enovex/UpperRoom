import { randomUUID } from 'node:crypto';
import { del } from '@vercel/blob';
import { handleUpload } from '@vercel/blob/client';
import Media from '../models/Media.js';

const MAX_FILE_SIZE = 100 * 1024 * 1024;

const ALLOWED_TYPES = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'image/avif': 'image',
  'image/gif': 'image',
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/quicktime': 'video',
};

const ALLOWED_SECTIONS = [
  'homepage',
  'initiatives',
  'leadership',
  'gallery',
];

const ALLOWED_INITIATIVES = [
  'soar-summit',
  'community-outreach',
  'soar-academy',
  'fellowship-discipleship',
];

function cleanText(value, maxLength) {
  return typeof value === 'string'
    ? value.trim().slice(0, maxLength)
    : '';
}

function validateMetadata(payload) {
  const metadata = typeof payload === 'string'
    ? JSON.parse(payload)
    : payload;

  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new Error('Invalid media metadata.');
  }

  const title = cleanText(metadata.title, 160);

  if (!title) {
    throw new Error('Media title is required.');
  }

  const sections = Array.isArray(metadata.sections)
    ? [...new Set(metadata.sections.filter(section =>
        ALLOWED_SECTIONS.includes(section)
      ))]
    : [];

  const initiativeCategory = ALLOWED_INITIATIVES.includes(
    metadata.initiativeCategory
  )
    ? metadata.initiativeCategory
    : '';

  return {
    title,
    caption: cleanText(metadata.caption, 300),
    description: cleanText(metadata.description, 2000),
    altText: cleanText(metadata.altText, 300),
    sections,
    initiativeCategory,
  };
}

export async function handleMediaUpload(req, res) {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return res.status(500).json({
        message: 'Media storage is not configured on the server.',
      });
    }

    const body = req.body;

    if (!body || typeof body.type !== 'string') {
      return res.status(400).json({
        message: 'Invalid upload request.',
      });
    }

    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (body.type !== 'blob.generate-client-token') {
          throw new Error('Invalid upload request.');
        }

        const metadata = validateMetadata(clientPayload);

        const extension = pathname.split('.').pop()?.toLowerCase();
        const mimeType = Object.entries(ALLOWED_TYPES).find(([type]) => {
          const extensions = {
            'image/jpeg': ['jpg', 'jpeg'],
            'image/png': ['png'],
            'image/webp': ['webp'],
            'image/avif': ['avif'],
            'image/gif': ['gif'],
            'video/mp4': ['mp4'],
            'video/webm': ['webm'],
            'video/quicktime': ['mov'],
          };

          return extensions[type]?.includes(extension);
        })?.[0];

        if (!mimeType) {
          throw new Error('This file format is not supported.');
        }

        return {
          allowedContentTypes: [mimeType],
          maximumSizeInBytes: MAX_FILE_SIZE,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            ...metadata,
            uploadedBy: String(req.user._id),
            mediaType: ALLOWED_TYPES[mimeType],
            mimeType,
          }),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const metadata = validateMetadata(tokenPayload);
        const tokenData = JSON.parse(tokenPayload);

        await Media.findOneAndUpdate(
          { pathname: blob.pathname },
          {
            ...metadata,
            url: blob.url,
            pathname: blob.pathname,
            mediaType: tokenData.mediaType,
            mimeType: blob.contentType || tokenData.mimeType,
            size: blob.size,
            uploadedBy: tokenData.uploadedBy,
          },
          {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        );
      },
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error('Media upload error:', error);

    return res.status(400).json({
      message: error.message || 'Unable to process media upload.',
    });
  }
}

export async function listPublishedMedia(req, res) {
  try {
    const filter = {
      isPublished: true,
    };

    if (ALLOWED_SECTIONS.includes(req.query.section)) {
      filter.sections = req.query.section;
    }

    if (ALLOWED_INITIATIVES.includes(req.query.initiativeCategory)) {
      filter.initiativeCategory = req.query.initiativeCategory;
    }

    if (['image', 'video'].includes(req.query.mediaType)) {
      filter.mediaType = req.query.mediaType;
    }

    const media = await Media.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .select('-uploadedBy -pathname');

    return res.json({ media });
  } catch (error) {
    console.error('List published media error:', error);

    return res.status(500).json({
      message: 'Unable to load website media.',
    });
  }
}

export async function listAdminMedia(req, res) {
  try {
    const filter = {};

    if (ALLOWED_SECTIONS.includes(req.query.section)) {
      filter.sections = req.query.section;
    }

    if (['image', 'video'].includes(req.query.mediaType)) {
      filter.mediaType = req.query.mediaType;
    }

    if (req.query.status === 'published') {
      filter.isPublished = true;
    } else if (req.query.status === 'draft') {
      filter.isPublished = false;
    }

    if (ALLOWED_INITIATIVES.includes(req.query.initiativeCategory)) {
      filter.initiativeCategory = req.query.initiativeCategory;
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const search = req.query.search.trim().slice(0, 100);
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { caption: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
      ];
    }

    const media = await Media.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 });

    return res.json({ media });
  } catch (error) {
    console.error('List admin media error:', error);

    return res.status(500).json({
      message: 'Unable to load the media library.',
    });
  }
}

export async function updateMedia(req, res) {
  try {
    const media = await Media.findById(req.params.id);

    if (!media) {
      return res.status(404).json({
        message: 'Media item not found.',
      });
    }

    const {
      title,
      caption,
      description,
      altText,
      sections,
      initiativeCategory,
      isPublished,
      isFeatured,
      sortOrder,
    } = req.body;

    if (title !== undefined) {
      const cleanedTitle = cleanText(title, 160);

      if (!cleanedTitle) {
        return res.status(400).json({
          message: 'Media title is required.',
        });
      }

      media.title = cleanedTitle;
    }

    if (caption !== undefined) {
      media.caption = cleanText(caption, 300);
    }

    if (description !== undefined) {
      media.description = cleanText(description, 2000);
    }

    if (altText !== undefined) {
      media.altText = cleanText(altText, 300);
    }

    if (sections !== undefined) {
      if (!Array.isArray(sections) ||
          sections.some(section => !ALLOWED_SECTIONS.includes(section))) {
        return res.status(400).json({
          message: 'Invalid website sections.',
        });
      }

      media.sections = [...new Set(sections)];
    }

    if (initiativeCategory !== undefined) {
      if (
        initiativeCategory !== '' &&
        !ALLOWED_INITIATIVES.includes(initiativeCategory)
      ) {
        return res.status(400).json({
          message: 'Invalid initiative category.',
        });
      }

      media.initiativeCategory = initiativeCategory;
    }

    if (isPublished !== undefined) {
      if (typeof isPublished !== 'boolean') {
        return res.status(400).json({
          message: 'Invalid publication status.',
        });
      }

      media.isPublished = isPublished;
    }

    if (isFeatured !== undefined) {
      if (typeof isFeatured !== 'boolean') {
        return res.status(400).json({
          message: 'Invalid featured status.',
        });
      }

      media.isFeatured = isFeatured;
    }

    if (sortOrder !== undefined) {
      const order = Number(sortOrder);

      if (!Number.isInteger(order) || order < 0 || order > 100000) {
        return res.status(400).json({
          message: 'Invalid display order.',
        });
      }

      media.sortOrder = order;
    }

    await media.save();

    return res.json({
      message: 'Media updated successfully.',
      media,
    });
  } catch (error) {
    console.error('Update media error:', error);

    return res.status(500).json({
      message: 'Unable to update media.',
    });
  }
}

export async function deleteMedia(req, res) {
  try {
    const media = await Media.findById(req.params.id);

    if (!media) {
      return res.status(404).json({
        message: 'Media item not found.',
      });
    }

    await del(media.url);

    await Media.findByIdAndDelete(media._id);

    return res.json({
      message: 'Media deleted successfully.',
    });
  } catch (error) {
    console.error('Delete media error:', error);

    return res.status(500).json({
      message: 'Unable to delete media. Please try again.',
    });
  }
}
