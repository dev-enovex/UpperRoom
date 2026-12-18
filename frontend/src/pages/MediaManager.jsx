
import { useCallback, useEffect, useRef, useState } from 'react';
import { upload } from '@vercel/blob/client';
import api from '../services/api';
import styles from './MediaManager.module.css';

const sections = [
  { value: 'homepage', label: 'Homepage' },
  { value: 'initiatives', label: 'Initiatives' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'gallery', label: 'Gallery' },
];

const initiatives = [
  { value: 'soar-summit', label: 'SOAR Summit' },
  { value: 'community-outreach', label: 'Community Outreach' },
  { value: 'soar-academy', label: 'SOAR Academy' },
  { value: 'fellowship-discipleship', label: 'Fellowship & Discipleship' },
];

const emptyMedia = {
  title: '',
  caption: '',
  description: '',
  altText: '',
  sections: ['gallery'],
  initiativeCategory: '',
  galleryCategory: '',
};

export default function MediaManager({ view = 'upload' }) {
  const [media, setMedia] = useState([]);
  const [galleryCategories, setGalleryCategories] = useState([]);
  const [newCategoryTitle, setNewCategoryTitle] = useState('');
  const [newCategoryDescription, setNewCategoryDescription] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [mediaType, setMediaType] = useState('all');
  const [section, setSection] = useState('all');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [form, setForm] = useState(emptyMedia);
  const [editing, setEditing] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const fileInputRef = useRef(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (status !== 'all') params.status = status;
      if (mediaType !== 'all') params.mediaType = mediaType;
      if (section !== 'all') params.section = section;

      const response = await api.get('/media/admin', { params });
      setMedia(response.data.media || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load the media library.');
    } finally {
      setLoading(false);
    }
  }, [search, status, mediaType, section]);

    const loadGalleryCategories = useCallback(async () => {
    try {
      const response = await api.get('/media/gallery-categories');
      setGalleryCategories(response.data.categories || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load gallery categories.');
    }
  }, []);

  const createGalleryCategory = async () => {
  const title = newCategoryTitle.trim();
  const description = newCategoryDescription.trim();

  if (!title) {
    setError('Please enter a Gallery category title.');
    return;
  }

  setCreatingCategory(true);
  setError('');

  try {
    const response = await api.post('/media/gallery-categories', {
      title,
      description,
    });

    const category = response.data.category;

    await loadGalleryCategories();

    setForm((current) => ({
      ...current,
      sections: current.sections.includes('gallery')
        ? current.sections
        : [...current.sections, 'gallery'],
      galleryCategory: category._id,
    }));

    setNewCategoryTitle('');
    setNewCategoryDescription('');
    setMessage('Gallery category created successfully.');
  } catch (err) {
    setError(
      err.response?.data?.message || 'Unable to create Gallery category.'
    );
  } finally {
    setCreatingCategory(false);
  }
};

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  useEffect(() => {
  loadGalleryCategories();
}, [loadGalleryCategories]);

  useEffect(() => {
    const urls = selectedFiles.map(file => URL.createObjectURL(file));
    setPreviews(urls);

    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [selectedFiles]);

  function updateForm(field, value) {
    setForm(previous => ({ ...previous, [field]: value }));
  }

  function handleFilesChange(event) {
    setSelectedFiles(Array.from(event.target.files || []));
    setMessage('');
    setError('');
  }

function toggleSection(value) {
  setForm(previous => {
    const sections = previous.sections.includes(value)
      ? previous.sections.filter(item => item !== value)
      : [...previous.sections, value];

    return {
      ...previous,
      sections,
      galleryCategory: sections.includes('gallery')
        ? previous.galleryCategory
        : '',
    };
  });
}

  function resetEditor() {
  setEditing(null);
  setForm(emptyMedia);
  setSelectedFiles([]);
  setShowEditor(false);
  if (fileInputRef.current) fileInputRef.current.value = '';
}
  async function handleUpload(event) {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!form.title.trim()) {
      setError('Please enter a title for this media.');
      return;
    }

    if (!selectedFiles.length) {
      setError('Please select at least one image or video.');
      return;
    }

    if (form.sections.includes('initiatives') && !form.initiativeCategory) {
      setError('Please select an initiative category.');
      return;
    }

    const token = localStorage.getItem('urs_token');

    if (!token) {
      setError('Your session has expired. Please sign in again.');
      return;
    }

    setUploading(true);

    try {
      for (let index = 0; index < selectedFiles.length; index += 1) {
        const file = selectedFiles[index];

        if (file.size > 100 * 1024 * 1024) {
          throw new Error(`${file.name} exceeds the 100 MB file limit.`);
        }

        if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
          throw new Error(`${file.name} is not a supported image or video.`);
        }

        setMessage(`Uploading ${index + 1} of ${selectedFiles.length}: ${file.name}`);

        await upload(file.name, file, {
          access: 'public',
          handleUploadUrl: `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/media/upload`,
          headers: {
            Authorization: `Bearer ${token}`,
          },
          clientPayload: JSON.stringify({
            ...form,
            size: file.size,
          }),
          multipart: file.size > 5 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => {
            setMessage(
              `Uploading ${index + 1} of ${selectedFiles.length}: ${Math.round(percentage)}%`
            );
          },
        });
      }

      setMessage('All selected media uploaded successfully.');
      resetEditor();
      await loadMedia();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to upload media.');
    } finally {
      setUploading(false);
    }
  }

    function startEditing(item) {
    setEditing(item._id);
    setShowEditor(true);
    setForm({
      title: item.title || '',
      caption: item.caption || '',
      description: item.description || '',
      altText: item.altText || '',
      sections: item.sections || [],
      initiativeCategory: item.initiativeCategory || '',
      galleryCategory: item.galleryCategory?._id || item.galleryCategory || '',
    });
    setSelectedFiles([]);
    setMessage('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveChanges(event) {
    event.preventDefault();

    if (form.sections.includes('initiatives') && !form.initiativeCategory) {
      setError('Please select an initiative category.');
      return;
    }

    setSaving(true);
    setMessage('');
    setError('');

    try {
      await api.patch(`/media/${editing}`, form);
      setMessage('Media details updated successfully.');
      resetEditor();
      await loadMedia();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update media.');
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(item) {
    setError('');
    setMessage('');

    try {
      await api.patch(`/media/${item._id}`, {
        isPublished: !item.isPublished,
      });
      setMessage(item.isPublished ? 'Media moved to drafts.' : 'Media published.');
      await loadMedia();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to change publication status.');
    }
  }

  async function toggleFeatured(item) {
    setError('');
    setMessage('');

    try {
      await api.patch(`/media/${item._id}`, {
        isFeatured: !item.isFeatured,
      });
      setMessage('Featured status updated.');
      await loadMedia();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update featured status.');
    }
  }

  async function removeMedia(item) {
    const confirmed = window.confirm(
      `Delete "${item.title}" permanently? This removes the media file from storage and every website section using it.`
    );

    if (!confirmed) return;

    setError('');
    setMessage('');

    try {
      await api.delete(`/media/${item._id}`);
      setMessage('Media deleted successfully.');
      await loadMedia();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete media.');
    }
  }

  return (
    <div className={styles.manager}>
      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>WEBSITE CONTENT</span>
          <h2>{view === 'upload' ? 'Media Upload' : 'Uploaded Media'}</h2>
<p>
  {view === 'upload'
    ? 'Upload new photos and videos for the UpperRoom SOAR website.'
    : 'Manage existing photos and videos across the website.'}
</p>
        </div>
        {view === 'upload' && (
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => {
  resetEditor();
  setShowEditor(true);
}}
        >
          + Add Media
        </button>
        )}
      </div>

      {message && <div className={styles.success}>{message}</div>}
      {error && <div className={styles.error}>{error}</div>}

        {showEditor && (
        <section className={styles.editor}>
        <h3>{editing ? 'Edit Media Details' : 'Upload New Media'}</h3>

        <form onSubmit={editing ? saveChanges : handleUpload}>
          <div className={styles.formGrid}>
            <label>
              Title *
              <input
                value={form.title}
                onChange={e => updateForm('title', e.target.value)}
                maxLength={160}
                required
              />
            </label>

            <label>
              Caption
              <input
                value={form.caption}
                onChange={e => updateForm('caption', e.target.value)}
                maxLength={300}
              />
            </label>

            <label className={styles.fullWidth}>
              Description
              <textarea
                value={form.description}
                onChange={e => updateForm('description', e.target.value)}
                maxLength={2000}
                rows={3}
              />
            </label>

            <label className={styles.fullWidth}>
              Alternative text (accessibility)
              <input
                value={form.altText}
                onChange={e => updateForm('altText', e.target.value)}
                maxLength={300}
              />
            </label>

            <div className={styles.fullWidth}>
              <span className={styles.fieldTitle}>Website sections</span>
              <div className={styles.checkGrid}>
                {sections.map(item => (
                  <label key={item.value} className={styles.checkLabel}>
                    <input
                      type="checkbox"
                      checked={form.sections.includes(item.value)}
                      onChange={() => toggleSection(item.value)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>

            {form.sections.includes('initiatives') && (
              <label className={styles.fullWidth}>
                Initiative category
                <select
                  value={form.initiativeCategory}
                  onChange={e => updateForm('initiativeCategory', e.target.value)}
                >
                  <option value="">Select an initiative</option>
                  {initiatives.map(item => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {form.sections.includes('gallery') && (
  <div className={styles.fullWidth}>
    <label>
      Gallery collection
      <select
        value={form.galleryCategory}
        onChange={e => updateForm('galleryCategory', e.target.value)}
      >
        <option value="">Select a collection (optional)</option>
        {galleryCategories.map(category => (
          <option key={category._id} value={category._id}>
            {category.title}
          </option>
        ))}
      </select>
    </label>

    <div className={styles.categoryCreator}>
      <h4>Create a new Gallery collection</h4>

      <label>
        Collection title
        <input
          type="text"
          value={newCategoryTitle}
          onChange={e => setNewCategoryTitle(e.target.value)}
          placeholder="e.g. UpperRoomSummit2026"
          maxLength={160}
        />
      </label>

      <label>
        Collection description
        <textarea
          value={newCategoryDescription}
          onChange={e => setNewCategoryDescription(e.target.value)}
          placeholder="Describe this collection..."
          maxLength={2000}
          rows={3}
        />
      </label>

      <button
        type="button"
        className={styles.secondaryButton}
        onClick={createGalleryCategory}
        disabled={creatingCategory}
      >
        {creatingCategory ? 'Creating...' : 'Create Gallery Collection'}
      </button>
    </div>
  </div>
)}

            {!editing && (
              <div className={styles.fullWidth}>
                <label className={styles.filePicker}>
                  Select photos or videos
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,video/quicktime"
                    multiple
                    onChange={handleFilesChange}
                  />
                </label>

                {selectedFiles.length > 0 && (
                  <p className={styles.fileCount}>
                    {selectedFiles.length} file(s) selected
                  </p>
                )}

                <div className={styles.previewGrid}>
  {previews.map((url, index) => {
    const file = selectedFiles[index];

    if (!file) return null;

    return (
      <div className={styles.preview} key={url}>
        {file.type?.startsWith('video/') ? (
          <video src={url} controls />
        ) : (
          <img src={url} alt={file.name} />
        )}
        <span>{file.name}</span>
      </div>
    );
  })}
</div>
              </div>
            )}
          </div>

          <div className={styles.editorActions}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={uploading || saving}
            >
              {uploading
                ? 'Uploading...'
                : saving
                  ? 'Saving...'
                  : editing
                    ? 'Save Changes'
                    : 'Upload Selected Media'}
            </button>

              <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                resetEditor();
                setShowEditor(false);
              }}
              disabled={uploading || saving}
            >
              Cancel
            </button>
          </div>
           </form>
        </section>
      )}

    {view === 'library' && (
      <section className={styles.library}>
        <div className={styles.libraryHeader}>
          <div>
            <h3>Media Library</h3>
            <p>{media.length} item(s) displayed</p>
          </div>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={loadMedia}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        <div className={styles.filters}>
          <input
            placeholder="Search media..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </select>

          <select value={mediaType} onChange={e => setMediaType(e.target.value)}>
            <option value="all">All media</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
          </select>

          <select value={section} onChange={e => setSection(e.target.value)}>
            <option value="all">All sections</option>
            {sections.map(item => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className={styles.empty}>Loading your media library...</p>
        ) : media.length === 0 ? (
          <p className={styles.empty}>No media found. Upload your first item above.</p>
        ) : (
          <div className={styles.mediaGrid}>
            {media.map(item => (
              <article className={styles.mediaCard} key={item._id}>
                <div className={styles.mediaPreview}>
                  {item.mediaType === 'video' ? (
                    <video src={item.url} controls preload="metadata" />
                  ) : (
                    <img src={item.url} alt={item.altText || item.title} />
                  )}
                </div>

                <div className={styles.mediaInfo}>
                  <div className={styles.mediaTitle}>
                    <h4>{item.title}</h4>
                    <span className={item.isPublished ? styles.published : styles.draft}>
                      {item.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>

                  {item.caption && <p>{item.caption}</p>}

                  <div className={styles.tags}>
                    {(item.sections || []).map(value => (
                      <span key={value}>{value}</span>
                    ))}
                    {item.isFeatured && <span>Featured</span>}
                  </div>

                  <div className={styles.cardActions}>
                    <button type="button" onClick={() => startEditing(item)}>Edit</button>
                    <button type="button" onClick={() => togglePublished(item)}>
                      {item.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                    <button type="button" onClick={() => toggleFeatured(item)}>
                      {item.isFeatured ? 'Unfeature' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => removeMedia(item)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
       </section>
      )}
    </div>
  );
}
