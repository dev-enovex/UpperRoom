import SEO from '../components/SEO';
import { useEffect, useState } from 'react';
import { X, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './Gallery.module.css';
import api from '../services/api';
const moments = [
  ['soar-summit-01.jpg', 'A speaker sharing during a SOAR Summit session'],
  ['soar-summit-02.jpg', 'A speaker teaching from the stage'],
  ['soar-summit-03.jpg', 'Summit participants and speakers gathered on stage'],
  ['soar-summit-04.jpg', 'A participant engaging during the programme'],
  ['soar-summit-05.jpg', 'A session participant sharing a contribution'],
  ['soar-summit-06.jpg', 'Participants listening and engaging'],
  ['soar-summit-07.jpg', 'Fellowship and connection among attendees'],
  ['soar-summit-08.jpg', 'A speaker addressing the gathering'],
  ['soar-summit-09.jpg', 'Participants sharing a moment together'],
  ['soar-summit-10.jpg', 'A teaching and worship moment'],
  ['soar-summit-11.jpg', 'A participant responding during a session'],
  ['soar-summit-12.jpg', 'A speaker ministering at the summit'],
  ['soar-summit-13.jpg', 'A summit attendee at the event venue'],
  ['soar-summit-14.jpg', 'A moment of worship and participation'],
  ['soar-summit-15.jpg', 'Participants lifting their hands in worship'],
  ['soar-summit-16.jpg', 'Attendees taking notes during a session'],
  ['soar-summit-17.jpg', 'The gathering during a summit session'],
  ['soar-summit-18.jpg', 'A group of attendees sharing fellowship'],
  ['soar-summit-19.jpg', 'A speaker sharing insights with attendees'],
  ['soar-summit-20.jpg', 'A collaborative moment during the programme']
];

export default function Gallery() {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [uploadedMedia, setUploadedMedia] = useState([]);

useEffect(() => {
  async function loadGalleryMedia() {
    try {
      const response = await api.get('/media/published', {
        params: {
          section: 'gallery',
          mediaType: 'image',
        },
      });

      setUploadedMedia(response.data.media || []);
    } catch (error) {
      console.error('Unable to load Gallery photographs:', error);
    }
  }

  loadGalleryMedia();
}, []);

  const localPhotos = moments.map(([filename, alt]) => ({
  src: `/gallery/${filename}`,
  alt,
  title: alt,
  filename,
}));

const uploadedPhotos = uploadedMedia.map((item) => ({
  src: item.url,
  alt: item.altText || item.title,
  title: item.title,
  filename: item.url.split('/').pop(),
  caption: item.caption,
  description: item.description,
  category: item.galleryCategory,
}));

const allPhotos = [...localPhotos, ...uploadedPhotos];

const galleryCollections = Object.values(
  uploadedPhotos.reduce((groups, photo) => {
    const category = photo.category;
    const id = category?._id || 'uncategorized';

    if (!groups[id]) {
      groups[id] = {
        id,
        title: category?.title || 'More Gallery Moments',
        description: category?.description || 'More memorable moments from UpperRoom SOAR.',
        photos: [],
      };
    }

    groups[id].photos.push(photo);
    return groups;
  }, {})
);

const selectedMoment =
  selectedIndex !== null ? allPhotos[selectedIndex] : null;

const imageUrl = selectedMoment ? selectedMoment.src : '';

const closeViewer = () => setSelectedIndex(null);

const showPrevious = () => {
  setSelectedIndex((current) =>
    current === 0 ? allPhotos.length - 1 : current - 1
  );
};

const showNext = () => {
  setSelectedIndex((current) =>
    current === allPhotos.length - 1 ? 0 : current + 1
  );
};

  useEffect(() => {
    if (selectedIndex === null) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeViewer();
      if (event.key === 'ArrowLeft') showPrevious();
      if (event.key === 'ArrowRight') showNext();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedIndex]);

    return (
    <>
      <SEO
        title="Photo Gallery | Upper Room SOAR Company"
        description="Explore photographs and memorable moments from Upper Room SOAR Summit, featuring Christian worship, biblical teaching, fellowship, learning and community."
      />
      <section className={styles.page}>

      {/* TOP BANNER */}
      <div className={styles.heading}>
        <div className={styles.headingContent}>
          <h1>Moments that bring<br />us together</h1>
        </div>
      </div>

      {/* GALLERY BODY */}
      <div className={styles.galleryContent}>
        <p className={styles.intro}>
          Take a look back at moments of learning, fellowship, worship and
          shared purpose from last year's summit.
        </p>

<section className={styles.collectionSection}>
  <h2 className={styles.collectionTitle}>Previous Summit Moments</h2>
  <p className={styles.collectionDescription}>
    Highlights from our previous gatherings, worship sessions and fellowship.
  </p>

  <div className={styles.grid}>
    {localPhotos.map((photo, index) => (
      <figure className={styles.photo} key={photo.filename}>
        <button
          type="button"
          className={styles.photoButton}
          onClick={() => setSelectedIndex(index)}
          aria-label={`View full image: ${photo.alt}`}
        >
          <img
            src={photo.src}
            alt={photo.alt}
            loading={index < 4 ? 'eager' : 'lazy'}
          />
          <span className={styles.zoomHint}>VIEW PHOTO</span>
        </button>

        <figcaption>
          <span>UPPER ROOM SOAR</span>
          <span>{String(index + 1).padStart(2, '0')}</span>
        </figcaption>
      </figure>
    ))}
  </div>
</section>

{galleryCollections.map((collection) => (
  <section className={styles.collectionSection} key={collection.id}>
    <h2 className={styles.collectionTitle}>{collection.title}</h2>

    {collection.description && (
      <p className={styles.collectionDescription}>
        {collection.description}
      </p>
    )}

    <div className={styles.grid}>
      {collection.photos.map((photo) => {
        const photoIndex = allPhotos.indexOf(photo);

        return (
          <figure className={styles.photo} key={`${collection.id}-${photoIndex}`}>
            <button
              type="button"
              className={styles.photoButton}
              onClick={() => setSelectedIndex(photoIndex)}
              aria-label={`View full image: ${photo.alt}`}
            >
              <img
                src={photo.src}
                alt={photo.alt}
                loading="lazy"
              />
              <span className={styles.zoomHint}>VIEW PHOTO</span>
            </button>

            <figcaption>
              <span>{collection.title}</span>
              <span>{String(photoIndex + 1).padStart(2, '0')}</span>
            </figcaption>
          </figure>
        );
      })}
    </div>
  </section>
))}

        <p className={styles.note}>
          A collection of moments from our previous gathering. More memories
          will be added as our journey continues.
        </p>
      </div>

      {/* FULL-SCREEN IMAGE VIEWER */}
      {selectedMoment && (
        <div
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          onClick={closeViewer}
        >
          <div
            className={styles.lightboxContent}
            onClick={(event) => event.stopPropagation()}
          >
            {/* TOP CONTROLS */}
            <div className={styles.lightboxToolbar}>
              <span className={styles.imageCounter}>
                {String(selectedIndex + 1).padStart(2, '0')} / {allPhotos.length}
              </span>

              <div className={styles.toolbarActions}>
                <a
                  href={imageUrl}
                  download={selectedMoment.filename}
                  className={styles.downloadButton}
                  aria-label="Download this photograph"
                  title="Download photograph"
                >
                  <Download size={19} />
                  <span>Download</span>
                </a>

                <button
                  type="button"
                  className={styles.closeButton}
                  onClick={closeViewer}
                  aria-label="Close image viewer"
                  title="Close"
                >
                  <X size={25} />
                </button>
              </div>
            </div>

            {/* PREVIOUS IMAGE */}
            <button
              type="button"
              className={`${styles.navButton} ${styles.previousButton}`}
              onClick={showPrevious}
              aria-label="Previous photograph"
            >
              <ChevronLeft size={30} />
            </button>

            {/* COMPLETE IMAGE */}
            <div className={styles.imageStage}>
              <img
                key={imageUrl}
                src={imageUrl}
                alt={selectedMoment.alt}
                className={styles.fullImage}
              />
            </div>

            {/* NEXT IMAGE */}
            <button
              type="button"
              className={`${styles.navButton} ${styles.nextButton}`}
              onClick={showNext}
              aria-label="Next photograph"
            >
              <ChevronRight size={30} />
            </button>

            {/* IMAGE DESCRIPTION */}
            <div className={styles.imageDescription}>
              <span>{selectedMoment.description || selectedMoment.caption || selectedMoment.title}</span>
              <span>
  {selectedMoment.category?.title || 'UPPER ROOM SOAR SUMMIT'}
</span>
            </div>
          </div>
        </div>
      )}
      </section>
    </>
  );
}
