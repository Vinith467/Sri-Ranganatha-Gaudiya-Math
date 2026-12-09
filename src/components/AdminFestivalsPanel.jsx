import React, { useState } from 'react';
import { CheckCircle2, Eye, Languages, Pencil, Sparkles, Trash2, Upload } from 'lucide-react';
import { DEFAULT_EVENTS } from '../data/templeContent';
import { FESTIVALS_TRANSLATIONS_KN } from '../data/translations';
import { uploadToCloudinary } from '../lib/cloudinary';
import { translateEnglishToKannada } from '../lib/translate';
import {
  createFestivalEvent,
  deleteFestivalEvent,
  updateFestivalEvent,
} from '../services/eventService';

const EMPTY_FESTIVAL_FORM = {
  title: '',
  titleKn: '',
  category: 'Mahotsav',
  categoryKn: 'ಮಹೋತ್ಸವ',
  dateLabel: '',
  dateLabelKn: '',
  timeLabel: '',
  timeLabelKn: '',
  location: 'Sri Ranganatha Gaudiya Mutt',
  locationKn: 'ಶ್ರೀ ರಂಗನಾಥ ಗೌಡೀಯ ಮಠ',
  description: '',
  descriptionKn: '',
  isVisible: true,
  endDate: '',
};

const SUGGESTED_CATEGORIES = ['Satsang', 'Ekadashi', 'Mahotsav', 'Jayanti', 'Utsava'];

export function AdminFestivalsPanel({
  festivals = [],
  onReloadFestivals,
  onNotice,
}) {
  const [form, setForm] = useState(EMPTY_FESTIVAL_FORM);
  const [editingFestivalId, setEditingFestivalId] = useState(null);
  const [existingImagePublicId, setExistingImagePublicId] = useState('');
  const [bannerFile, setBannerFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [importingDefaults, setImportingDefaults] = useState(false);
  const [autoTranslateEnabled, setAutoTranslateEnabled] = useState(true);
  const [translatingAll, setTranslatingAll] = useState(false);

  const startEdit = (fest) => {
    setEditingFestivalId(fest.id);
    setExistingImagePublicId(fest.imagePublicId || '');
    setBannerFile(null);
    setForm({
      title: fest.title || '',
      titleKn: fest.titleKn || '',
      category: fest.category || 'Mahotsav',
      categoryKn: fest.categoryKn || '',
      dateLabel: fest.dateLabel || '',
      dateLabelKn: fest.dateLabelKn || '',
      timeLabel: fest.timeLabel || '',
      timeLabelKn: fest.timeLabelKn || '',
      location: fest.location || '',
      locationKn: fest.locationKn || '',
      description: fest.description || '',
      descriptionKn: fest.descriptionKn || '',
      isVisible: fest.isVisible !== false,
      endDate: fest.endDate || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingFestivalId(null);
    setExistingImagePublicId('');
    setBannerFile(null);
    setForm(EMPTY_FESTIVAL_FORM);
  };

  const handleAutoTranslateField = async (enValue, knKey) => {
    if (!autoTranslateEnabled || !enValue.trim() || form[knKey]?.trim()) return;
    try {
      const translated = await translateEnglishToKannada(enValue);
      if (translated) {
        setForm((prev) => (prev[knKey]?.trim() ? prev : { ...prev, [knKey]: translated }));
      }
    } catch {
      // Ignore silent auto-translate failures on blur
    }
  };

  const handleTranslateAllToKannada = async () => {
    onNotice?.('');
    setTranslatingAll(true);
    try {
      const pairs = [
        ['title', 'titleKn'],
        ['category', 'categoryKn'],
        ['dateLabel', 'dateLabelKn'],
        ['timeLabel', 'timeLabelKn'],
        ['location', 'locationKn'],
        ['description', 'descriptionKn'],
      ];

      const results = await Promise.all(
        pairs.map(async ([enKey, knKey]) => {
          const val = form[enKey]?.trim();
          if (!val) return [knKey, form[knKey] || ''];
          const knVal = await translateEnglishToKannada(val);
          return [knKey, knVal || form[knKey] || ''];
        })
      );

      setForm((prev) => {
        const next = { ...prev };
        for (const [knKey, val] of results) {
          next[knKey] = val;
        }
        return next;
      });
      onNotice?.('Kannada translations filled! Review and click Publish / Save.');
    } catch (err) {
      onNotice?.(err?.message || 'Auto-translation failed.');
    } finally {
      setTranslatingAll(false);
    }
  };

  const handleSaveFestival = async (e) => {
    e.preventDefault();
    onNotice?.('');
    setSaving(true);
    try {
      const payloadToSave = { ...form };

      if (autoTranslateEnabled) {
        const pairs = [
          ['title', 'titleKn'],
          ['category', 'categoryKn'],
          ['dateLabel', 'dateLabelKn'],
          ['timeLabel', 'timeLabelKn'],
          ['location', 'locationKn'],
          ['description', 'descriptionKn'],
        ];
        await Promise.all(
          pairs.map(async ([enKey, knKey]) => {
            if (payloadToSave[enKey]?.trim() && !payloadToSave[knKey]?.trim()) {
              try {
                payloadToSave[knKey] = await translateEnglishToKannada(payloadToSave[enKey]);
              } catch {
                // Keep empty if offline
              }
            }
          })
        );
      }

      let imagePublicId =
        existingImagePublicId || 'sri-ranganatha-gaudiya-math/festival-banner';
      if (bannerFile) {
        const uploaded = await uploadToCloudinary(
          bannerFile,
          'sri-ranganatha-gaudiya-math/festivals'
        );
        imagePublicId = uploaded.secure_url;
      }

      if (editingFestivalId) {
        await updateFestivalEvent(editingFestivalId, {
          ...payloadToSave,
          imagePublicId,
        });
        await onReloadFestivals?.();
        cancelEdit();
        onNotice?.('Festival updated and live on the website!');
      } else {
        await createFestivalEvent({
          ...payloadToSave,
          imagePublicId,
        });
        cancelEdit();
        await onReloadFestivals?.();
        onNotice?.('Festival created and published to the website!');
      }
    } catch (err) {
      onNotice?.(err?.message || 'Could not save festival.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportDefaults = async () => {
    setImportingDefaults(true);
    onNotice?.('');
    try {
      for (const item of DEFAULT_EVENTS) {
        const kn = FESTIVALS_TRANSLATIONS_KN[item.id] || {};
        await createFestivalEvent({
          title: item.title,
          titleKn: kn.title || '',
          category: item.category,
          categoryKn: kn.category || '',
          dateLabel: item.dateLabel,
          dateLabelKn: kn.dateLabel || '',
          timeLabel: item.timeLabel,
          timeLabelKn: kn.timeLabel || '',
          location: item.location,
          locationKn: kn.location || '',
          description: item.description,
          descriptionKn: kn.description || '',
          imagePublicId: item.imagePublicId || '',
        });
      }
      await onReloadFestivals?.();
      onNotice?.('Loaded 3 default festivals into Firestore! You can now edit or upload banners for each.');
    } catch (err) {
      onNotice?.(err?.message || 'Failed to load default festivals.');
    } finally {
      setImportingDefaults(false);
    }
  };

  const handleDeleteFestival = async (fest) => {
    if (!window.confirm(`Delete festival "${fest.title}"?`)) return;
    try {
      await deleteFestivalEvent(fest.id);
      if (editingFestivalId === fest.id) cancelEdit();
      await onReloadFestivals?.();
      onNotice?.('Festival deleted.');
    } catch (err) {
      onNotice?.(err?.message || 'Failed to delete festival.');
    }
  };

  const handleToggleFestivalVisibility = async (fest) => {
    const nextVisible = fest.isVisible === false;
    try {
      await updateFestivalEvent(fest.id, { isVisible: nextVisible });
      await onReloadFestivals?.();
      onNotice?.(
        nextVisible
          ? `"${fest.title}" reopened as Active on the website.`
          : `"${fest.title}" marked Completed ✓ (shown with grey photo & tick on website).`
      );
    } catch (err) {
      onNotice?.(err?.message || 'Could not update festival visibility.');
    }
  };

  return (
    <div className="admin-events-split">
      <form className="create-event-form" onSubmit={handleSaveFestival}>
        <div className="section-row-between" style={{ flexWrap: 'wrap' }}>
          <h4>
            {editingFestivalId
              ? `Edit Festival Event: ${form.title}`
              : 'Create & Publish New Festival'}
          </h4>
          <div className="admin-row-btns" style={{ flexWrap: 'wrap' }}>
            <label className="checkbox-inline" style={{ fontSize: '0.82rem' }}>
              <input
                type="checkbox"
                checked={autoTranslateEnabled}
                onChange={(e) => setAutoTranslateEnabled(e.target.checked)}
              />
              <span>Auto-fill Kannada</span>
            </label>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleTranslateAllToKannada}
              disabled={translatingAll}
            >
              <Languages size={14} />{' '}
              {translatingAll ? 'Translating...' : 'Translate EN → ಕನ್ನಡ'}
            </button>
            {editingFestivalId && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={cancelEdit}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </div>

        <div className="form-grid-2">
          <label className="field-group">
            <span>Festival Title (English) *</span>
            <input
              type="text"
              required
              placeholder="e.g., Sri Gaura Purnima Mahotsav"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              onBlur={(e) => handleAutoTranslateField(e.target.value, 'titleKn')}
            />
          </label>
          <label className="field-group">
            <span>Festival Title (ಕನ್ನಡ - Auto/Editable)</span>
            <input
              type="text"
              value={form.titleKn}
              onChange={(e) => setForm({ ...form, titleKn: e.target.value })}
            />
          </label>

          <label className="field-group">
            <span>Category (English) *</span>
            <input
              type="text"
              required
              list="festival-category-presets"
              placeholder="Satsang, Ekadashi, Mahotsav..."
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              onBlur={(e) => handleAutoTranslateField(e.target.value, 'categoryKn')}
            />
            <datalist id="festival-category-presets">
              {SUGGESTED_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </label>
          <label className="field-group">
            <span>Category (ಕನ್ನಡ - Auto/Editable)</span>
            <input
              type="text"
              placeholder="ಮಹೋತ್ಸವ / ಸತ್ಸಂಗ / ಏಕಾದಶಿ"
              value={form.categoryKn}
              onChange={(e) => setForm({ ...form, categoryKn: e.target.value })}
            />
          </label>

          <label className="field-group">
            <span>Date / Frequency (EN) *</span>
            <input
              type="text"
              required
              placeholder="e.g., Every Sunday or March 14"
              value={form.dateLabel}
              onChange={(e) => setForm({ ...form, dateLabel: e.target.value })}
              onBlur={(e) => handleAutoTranslateField(e.target.value, 'dateLabelKn')}
            />
          </label>
          <label className="field-group">
            <span>Date Label (ಕನ್ನಡ - Auto/Editable)</span>
            <input
              type="text"
              value={form.dateLabelKn}
              onChange={(e) => setForm({ ...form, dateLabelKn: e.target.value })}
            />
          </label>

          <label className="field-group">
            <span>Time / Session Info (EN)</span>
            <input
              type="text"
              placeholder="e.g., 5:30 PM – 8:30 PM"
              value={form.timeLabel}
              onChange={(e) => setForm({ ...form, timeLabel: e.target.value })}
              onBlur={(e) => handleAutoTranslateField(e.target.value, 'timeLabelKn')}
            />
          </label>
          <label className="field-group">
            <span>Time Label (ಕನ್ನಡ - Auto/Editable)</span>
            <input
              type="text"
              value={form.timeLabelKn}
              onChange={(e) => setForm({ ...form, timeLabelKn: e.target.value })}
            />
          </label>

          <label className="field-group">
            <span>Location (EN)</span>
            <input
              type="text"
              placeholder="e.g., Main Kirtan Hall"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              onBlur={(e) => handleAutoTranslateField(e.target.value, 'locationKn')}
            />
          </label>
          <label className="field-group">
            <span>Location (ಕನ್ನಡ - Auto/Editable)</span>
            <input
              type="text"
              value={form.locationKn}
              onChange={(e) => setForm({ ...form, locationKn: e.target.value })}
            />
          </label>
        </div>

        <div className="form-grid-2">
          <label className="field-group">
            <span>Description (English) *</span>
            <textarea
              rows={2}
              required
              placeholder="Describe kirtan, abhisheka, prasadam, and spiritual discourses..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              onBlur={(e) => handleAutoTranslateField(e.target.value, 'descriptionKn')}
            />
          </label>
          <label className="field-group">
            <span>Description (ಕನ್ನಡ - Auto/Editable)</span>
            <textarea
              rows={2}
              value={form.descriptionKn}
              onChange={(e) => setForm({ ...form, descriptionKn: e.target.value })}
            />
          </label>
          <label className="field-group">
            <span>Mark Completed After Date (Optional)</span>
            <input
              type="date"
              value={form.endDate || ''}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </label>
          <label className="checkbox-inline" style={{ alignSelf: 'end', paddingBottom: '0.45rem' }}>
            <input
              type="checkbox"
              checked={form.isVisible !== false}
              onChange={(e) => setForm({ ...form, isVisible: e.target.checked })}
            />
            <span>Active Festival (uncheck to mark Completed ✓)</span>
          </label>
        </div>

        <div className="event-create-bottom">
          <label className="upload-trigger">
            <Upload size={15} />
            <span>
              {bannerFile
                ? bannerFile.name
                : editingFestivalId
                  ? 'Replace Festival Banner Image (Optional)'
                  : 'Upload Festival Banner Image (Optional)'}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setBannerFile(e.target.files?.[0] || null)}
              hidden
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving
              ? editingFestivalId
                ? 'Saving Changes...'
                : 'Publishing...'
              : editingFestivalId
                ? 'Save Festival Changes'
                : 'Publish Festival'}
          </button>
        </div>
      </form>

      <div className="existing-events-list">
        <h4>Published Festivals ({festivals.length})</h4>
        {festivals.length === 0 ? (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            <p className="muted-hint">
              No custom festivals saved in Firestore yet (the site currently shows the 3 default
              festival cards). Add a new festival on the left, or import the 3 defaults to upload
              banners and edit them:
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ width: 'fit-content' }}
              disabled={importingDefaults}
              onClick={handleImportDefaults}
            >
              <Sparkles size={14} />{' '}
              {importingDefaults ? 'Importing...' : 'Load 3 Default Festivals'}
            </button>
          </div>
        ) : (
          <div className="admin-events-cards">
            {festivals.map((fest) => {
              const isLive = fest.isVisible !== false;
              return (
                <div
                  key={fest.id}
                  className={`admin-event-row ${!isLive ? 'is-switched-off' : ''}`}
                >
                  <div>
                    <strong>
                      {fest.title}{' '}
                      {!isLive && <em className="festival-off-tag is-completed">✓ Completed</em>}
                    </strong>
                    <span>
                      {fest.category ? `${fest.category} • ` : ''}
                      {fest.dateLabel}
                      {fest.endDate ? ` • Ends ${fest.endDate}` : ''}
                    </span>
                  </div>
                  <div className="admin-row-btns">
                    <button
                      type="button"
                      className={`btn btn-sm ${isLive ? 'btn-outline' : 'btn-primary'}`}
                      onClick={() => handleToggleFestivalVisibility(fest)}
                      title={
                        isLive
                          ? 'Mark festival completed (shows grey photo & finish tick)'
                          : 'Reopen festival as live & colored'
                      }
                    >
                      {isLive ? <CheckCircle2 size={14} /> : <Eye size={14} />}
                      <span>{isLive ? 'Mark Completed' : 'Reopen Live'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => startEdit(fest)}
                    >
                      <Pencil size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      className="icon-remove-btn"
                      onClick={() => handleDeleteFestival(fest)}
                      aria-label="Delete festival"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
