import { useEffect, useRef, useState } from 'react';
import { getMediaLibrary, uploadMedia } from '../../api.js';

const TABS = [
  { id: 'url', label: '🔗 URL' },
  { id: 'upload', label: '⬆️ Upload' },
  { id: 'library', label: '🖼️ Bibliothèque' }
];

export default function MediaPickerOverlay({ currentUrl, onSelect, onClose }) {
  const [tab, setTab] = useState('url');
  const [urlInput, setUrlInput] = useState(currentUrl || '');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [library, setLibrary] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (tab !== 'library' || library !== null) return;
    getMediaLibrary()
      .then(setLibrary)
      .catch((e) => setError(e.message || 'Impossible de charger la bibliothèque.'));
  }, [tab, library]);

  function handleUrlSubmit(e) {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onSelect(urlInput.trim());
  }

  async function handleFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const { url } = await uploadMedia(file);
      onSelect(url);
    } catch (err) {
      setError(err.message || "Échec de l'upload.");
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="media-overlay-backdrop" onClick={onClose}>
      <div className="media-overlay" onClick={(e) => e.stopPropagation()}>
        <div className="media-overlay-header">
          <h3>Choisir une image</h3>
          <button type="button" className="small secondary" onClick={onClose}>✕</button>
        </div>

        <div className="media-overlay-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`media-overlay-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && <p className="error-msg">{error}</p>}

        {tab === 'url' && (
          <form className="media-overlay-url-form" onSubmit={handleUrlSubmit}>
            <input
              type="text"
              placeholder="https://exemple.com/image.jpg"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              autoFocus
            />
            <button type="submit" className="small">Utiliser cette image</button>
          </form>
        )}

        {tab === 'upload' && (
          <div className="media-overlay-upload">
            <button
              type="button"
              className="small"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? 'Envoi en cours…' : '📁 Choisir un fichier'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>
        )}

        {tab === 'library' && (
          <div className="media-library-grid">
            {library === null && <p className="muted">Chargement…</p>}
            {library && library.length === 0 && <p className="muted">Aucune image envoyée pour l'instant.</p>}
            {library && library.map((item) => (
              <button
                key={item.url}
                type="button"
                className="media-library-item"
                onClick={() => onSelect(item.url)}
              >
                <img src={item.url} alt="" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
