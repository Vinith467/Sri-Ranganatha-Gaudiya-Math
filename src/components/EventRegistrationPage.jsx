import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileText,
  Languages,
  Plus,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { REGISTRATION_TEXT } from '../data/registrationTranslations';
import { uploadToCloudinary } from '../lib/cloudinary';
import { formatAadhaarInput, getPadayatriSeniority } from '../lib/padayatraHelpers';
import { submitEventApplication } from '../services/eventService';

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function generateApplicationNo() {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const yy = String(new Date().getFullYear()).slice(-2);
  return `SRGM-${yy}-${rand}`;
}

export function EventRegistrationPage({ event, onBack }) {
  const { lang, toggleLang } = useLanguage();
  const t = REGISTRATION_TEXT[lang];
  const eventTitle = lang === 'kn' && event.titleKn ? event.titleKn : event.title;

  const [step, setStep] = useState(1); // 1 | 2 | 3 | 4 | 'success'
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedAppNo, setSubmittedAppNo] = useState('');
  const [editingBasic, setEditingBasic] = useState(false);
  const [rulesExpanded, setRulesExpanded] = useState(true);

  const [consent, setConsent] = useState({
    fullName: '',
    relationType: 'S/o',
    guardianName: '',
    age: '',
    address: '',
    phone: '',
    declarationDate: getTodayIso(),
    acknowledged: false,
  });

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [aadhaarFile, setAadhaarFile] = useState(null);

  const [form, setForm] = useState({
    aadhaarNumber: '',
    gender: 'Male',
    email: '',
    education: '',
    occupation: '',
    dob: '',
    familyConsentName: '',
    familyConsentRelation: 'Father',
    familyConsentConfirmed: false,
    children: [],
    emergencyName: '',
    emergencyPhone: '',
    bloodGroup: 'O+',
    diabetes: 'No',
    bpOrVision: 'No',
    surgeryUndergone: 'No',
    surgeryDetails: '',
    pastPadayatraCount: '0',
    heardAboutUs: '',
    heardAboutUsOther: '',
    purpose: '',
    recommenderName: '',
    recommenderNote: '',
    place: 'Bengaluru',
    signDate: getTodayIso(),
    digitalSignature: '',
    finalAgreed: false,
  });

  const seniorityInfo = useMemo(
    () => getPadayatriSeniority(form.pastPadayatraCount, lang),
    [form.pastPadayatraCount, lang]
  );

  const isConsentReady = useMemo(() => {
    return Boolean(
      consent.fullName.trim() &&
        consent.guardianName.trim() &&
        consent.age.trim() &&
        consent.address.trim() &&
        consent.phone.trim() &&
        consent.acknowledged
    );
  }, [consent]);

  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleAadhaarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAadhaarFile(file);
  };

  const handleDobChange = (dobValue) => {
    setForm((prev) => ({ ...prev, dob: dobValue }));
    if (dobValue) {
      const birth = new Date(dobValue);
      const now = new Date();
      let years = now.getFullYear() - birth.getFullYear();
      const m = now.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
        years -= 1;
      }
      if (years >= 0 && years < 120) {
        setConsent((prev) => ({ ...prev, age: String(years) }));
      }
    }
  };

  const addChildRow = () => {
    setForm((prev) => ({
      ...prev,
      children: [...prev.children, { name: '', education: '', occupation: '' }],
    }));
  };

  const updateChildRow = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      children: prev.children.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  };

  const removeChildRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      children: prev.children.filter((_, i) => i !== idx),
    }));
  };

  const handleStep1Next = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isConsentReady) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಎಲ್ಲಾ ಅಗತ್ಯ ವಿವರಗಳನ್ನು ಭರ್ತಿ ಮಾಡಿ ಮತ್ತು ಸಮ್ಮತಿ ಬಾಕ್ಸ್ ಅನ್ನು ಟಿಕ್ ಮಾಡಿ.'
          : 'Please complete all declaration fields and tick the acknowledgment checkbox.'
      );
      return;
    }
    setForm((prev) => ({
      ...prev,
      digitalSignature: prev.digitalSignature || consent.fullName,
    }));
    setStep(2);
    scrollTop();
  };

  const handleStep2Next = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!photoFile) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಅರ್ಜಿದಾರರ ಭಾವಚಿತ್ರವನ್ನು (Photo) ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
          : 'Please upload your stamp/passport size photograph.'
      );
      return;
    }
    if (!aadhaarFile) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಆಧಾರ್ ಕಾರ್ಡ್ (ಚಿತ್ರ ಅಥವಾ PDF) ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
          : 'Please upload your Aadhaar card (image or PDF).'
      );
      return;
    }
    const aadhaarDigits = form.aadhaarNumber.replace(/\D/g, '');
    if (aadhaarDigits.length !== 12) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ 12 ಅಂಕಿಯ ಆಧಾರ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter a valid 12-digit Aadhaar number.'
      );
      return;
    }
    if (!form.familyConsentConfirmed) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಕುಟುಂಬದ ಸಮ್ಮತಿ ಬಾಕ್ಸ್ ಅನ್ನು ದೃಢೀಕರಿಸಿ.'
          : 'Please confirm family consent before continuing.'
      );
      return;
    }
    setStep(3);
    scrollTop();
  };

  const handleStep3Next = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (form.surgeryUndergone === 'Yes' && !form.surgeryDetails.trim()) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಶಸ್ತ್ರಚಿಕಿತ್ಸೆಯ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ.'
          : 'Please provide details of your previous surgery.'
      );
      return;
    }
    setStep(4);
    scrollTop();
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.finalAgreed) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ನಿಯಮಗಳು ಮತ್ತು ಸ್ವಯಂ ಘೋಷಣೆಯನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಿ.'
          : 'Please tick the final self-declaration agreement checkbox.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const folder = `sri-ranganatha-gaudiya-math/events/${event.id}`;
      const [photoUpload, aadhaarUpload] = await Promise.all([
        uploadToCloudinary(photoFile, `${folder}/photos`),
        uploadToCloudinary(aadhaarFile, `${folder}/aadhaar`),
      ]);

      const applicationNo = generateApplicationNo();

      const payload = {
        applicationNo,
        eventId: event.id,
        eventTitle: event.title,
        languageSubmitted: lang,
        fullName: consent.fullName.trim(),
        phone: consent.phone.trim(),
        email: form.email.trim(),
        photoUrl: photoUpload.secure_url,
        photoPublicId: photoUpload.public_id,
        aadhaarNumber: form.aadhaarNumber.trim(),
        aadhaarUrl: aadhaarUpload.secure_url,
        aadhaarPublicId: aadhaarUpload.public_id,
        aadhaarFormat: aadhaarUpload.format || '',
        aadhaarResourceType: aadhaarUpload.resource_type || 'image',
        aadhaarOriginalName: aadhaarFile.name,
        pastPadayatraCount: seniorityInfo.count,
        seniorityTier: seniorityInfo.tier,
        seniorityLabel: seniorityInfo.shortLabel,
        heardAboutUs:
          form.heardAboutUs === 'Other' && form.heardAboutUsOther.trim()
            ? `Other: ${form.heardAboutUsOther.trim()}`
            : form.heardAboutUs,
        declaration: {
          fullName: consent.fullName.trim(),
          relationType: consent.relationType,
          guardianName: consent.guardianName.trim(),
          age: consent.age.trim(),
          address: consent.address.trim(),
          phone: consent.phone.trim(),
          declarationDate: consent.declarationDate,
          acknowledged: consent.acknowledged,
        },
        gender: form.gender,
        address: consent.address.trim(),
        guardianName: consent.guardianName.trim(),
        education: form.education.trim(),
        occupation: form.occupation.trim(),
        dob: form.dob,
        age: consent.age.trim(),
        familyConsent: {
          name: form.familyConsentName.trim(),
          relation: form.familyConsentRelation,
          confirmed: form.familyConsentConfirmed,
        },
        children: form.children.filter(
          (c) => c.name.trim() || c.education.trim() || c.occupation.trim()
        ),
        emergencyContact: {
          name: form.emergencyName.trim(),
          phone: form.emergencyPhone.trim(),
        },
        health: {
          bloodGroup: form.bloodGroup,
          diabetes: form.diabetes,
          bpOrVision: form.bpOrVision,
          surgeryUndergone: form.surgeryUndergone,
          surgeryDetails: form.surgeryUndergone === 'Yes' ? form.surgeryDetails.trim() : '',
        },
        purpose: form.purpose.trim(),
        recommendation: {
          name: form.recommenderName.trim(),
          note: form.recommenderNote.trim(),
        },
        selfDeclarationSignOff: {
          place: form.place.trim(),
          date: form.signDate,
          signature: form.digitalSignature.trim(),
          agreed: form.finalAgreed,
        },
      };

      await submitEventApplication(event.id, payload);
      setSubmittedAppNo(applicationNo);
      setStep('success');
      scrollTop();
    } catch (err) {
      console.error('Application submission failed:', err);
      setErrorMsg(err?.message || 'Submission failed. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="reg-page-shell">
      {/* Top Sticky Bar */}
      <header className="reg-topbar">
        <div className="container reg-topbar-inner">
          <div className="reg-brand-left">
            <button type="button" className="btn btn-outline btn-sm" onClick={onBack}>
              <ArrowLeft size={15} /> {t.backToEvents}
            </button>
            <div className="reg-brand-title">
              <img
                src="/images/logo.png"
                alt="Sri Ranganatha Gaudiya Math"
                className="brand-logo-img brand-logo-sm"
              />
              <div>
                <span className="admin-brand-kicker">{t.samitiSubtitle}</span>
                <h1>{eventTitle}</h1>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="lang-toggle-btn"
            onClick={toggleLang}
            aria-label="Toggle language between English and Kannada"
          >
            <Languages size={16} />
            <span>{lang === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
          </button>
        </div>
      </header>

      <main className="reg-page-main">
        <div className="reg-wizard-container">
          {/* Stepper Bar */}
          {step !== 'success' && (
            <nav className="wizard-stepper" aria-label="Application Progress">
              {t.wizardSteps.map((ws) => {
                const isDone = typeof step === 'number' && step > ws.id;
                const isActive = step === ws.id;
                return (
                  <div
                    key={ws.id}
                    className={`wizard-step-item ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
                  >
                    <span className="wizard-step-circle">
                      {isDone ? <Check size={14} /> : ws.id}
                    </span>
                    <span className="wizard-step-label">{ws.label}</span>
                  </div>
                );
              })}
            </nav>
          )}

          {errorMsg && (
            <div className="form-alert-error" role="alert">
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: Consent & Declaration Letter */}
          {step === 1 && (
            <form className="wizard-card" onSubmit={handleStep1Next}>
              <div className="wizard-card-head">
                <span className="reg-step-pill">{t.step1Badge}</span>
                <h2>{t.consentTitle}</h2>
                <p>{t.consentIntro}</p>
              </div>

              <div className="form-grid-2">
                <label className="field-group">
                  <span>{t.declNameLabel} *</span>
                  <input
                    type="text"
                    required
                    value={consent.fullName}
                    onChange={(e) => setConsent({ ...consent, fullName: e.target.value })}
                  />
                </label>

                <div className="field-row-split">
                  <label className="field-group">
                    <span>{t.declRelationTypeLabel}</span>
                    <select
                      value={consent.relationType}
                      onChange={(e) => setConsent({ ...consent, relationType: e.target.value })}
                    >
                      <option value="S/o">S/o</option>
                      <option value="D/o">D/o</option>
                      <option value="W/o">W/o</option>
                    </select>
                  </label>
                  <label className="field-group">
                    <span>{t.declGuardianLabel} *</span>
                    <input
                      type="text"
                      required
                      value={consent.guardianName}
                      onChange={(e) => setConsent({ ...consent, guardianName: e.target.value })}
                    />
                  </label>
                </div>

                <label className="field-group">
                  <span>{t.declAgeLabel} *</span>
                  <input
                    type="number"
                    min="5"
                    max="110"
                    required
                    value={consent.age}
                    onChange={(e) => setConsent({ ...consent, age: e.target.value })}
                  />
                </label>

                <label className="field-group">
                  <span>{t.declPhoneLabel} *</span>
                  <input
                    type="tel"
                    required
                    value={consent.phone}
                    onChange={(e) => setConsent({ ...consent, phone: e.target.value })}
                  />
                </label>
              </div>

              <label className="field-group">
                <span>{t.declAddressLabel} *</span>
                <textarea
                  rows={2}
                  required
                  value={consent.address}
                  onChange={(e) => setConsent({ ...consent, address: e.target.value })}
                />
              </label>

              <div className="declaration-letter-box">
                <p>{t.declBody1}</p>
                <p>{t.declBody2}</p>
                <p>
                  <strong>{t.declBody3}</strong>
                </p>
                <div className="declaration-meta-preview">
                  <span>
                    {t.declDateLabel}: <strong>{consent.declarationDate}</strong>
                  </span>
                  <span>
                    {t.declNameLabel}: <strong>{consent.fullName || '—'}</strong>
                  </span>
                </div>
              </div>

              <label className="checkbox-card">
                <input
                  type="checkbox"
                  checked={consent.acknowledged}
                  onChange={(e) => setConsent({ ...consent, acknowledged: e.target.checked })}
                  required
                />
                <span>{t.acknowledgeCheckbox}</span>
              </label>

              <div className="wizard-actions-bar">
                <button type="button" className="btn btn-outline" onClick={onBack}>
                  {t.backToEvents}
                </button>
                <button type="submit" className="btn btn-primary" disabled={!isConsentReady}>
                  {t.proceedBtn} <ArrowRight size={17} />
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: Personal, Family & Documents */}
          {step === 2 && (
            <form className="wizard-card" onSubmit={handleStep2Next}>
              <div className="wizard-card-head">
                <span className="reg-step-pill">{t.step2Badge}</span>
                <h2>{t.appFormTitle}</h2>
              </div>

              {/* Carried-over Summary Pill */}
              <div className="carried-summary-box">
                <div className="carried-summary-top">
                  <div>
                    <small>{t.carriedSummaryTitle}</small>
                    <strong>
                      {consent.fullName} ({consent.relationType} {consent.guardianName}) •{' '}
                      {consent.age} yrs • {consent.phone}
                    </strong>
                    <span>{consent.address}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setEditingBasic((v) => !v)}
                  >
                    <Edit3 size={14} />{' '}
                    {editingBasic ? t.hideBasicDetails : t.editBasicDetails}
                  </button>
                </div>

                {editingBasic && (
                  <div className="form-grid-2" style={{ marginTop: '0.85rem' }}>
                    <label className="field-group">
                      <span>{t.fields.fullName}</span>
                      <input
                        type="text"
                        value={consent.fullName}
                        onChange={(e) => setConsent({ ...consent, fullName: e.target.value })}
                      />
                    </label>
                    <label className="field-group">
                      <span>{t.fields.phone}</span>
                      <input
                        type="tel"
                        value={consent.phone}
                        onChange={(e) => setConsent({ ...consent, phone: e.target.value })}
                      />
                    </label>
                    <label className="field-group">
                      <span>{t.fields.guardianName}</span>
                      <input
                        type="text"
                        value={consent.guardianName}
                        onChange={(e) =>
                          setConsent({ ...consent, guardianName: e.target.value })
                        }
                      />
                    </label>
                    <label className="field-group">
                      <span>{t.fields.address}</span>
                      <input
                        type="text"
                        value={consent.address}
                        onChange={(e) => setConsent({ ...consent, address: e.target.value })}
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Documents Upload */}
              <div className="wizard-group">
                <h4>{t.sections.uploads}</h4>
                <div className="form-grid-2">
                  <div className={`upload-drop-card ${photoFile ? 'is-uploaded' : ''}`}>
                    <div className="upload-drop-info">
                      <strong>{t.fields.photo} *</strong>
                      <p>{t.fields.photoHint}</p>
                      <label className="btn btn-outline btn-sm upload-btn-label">
                        <Upload size={15} />
                        <span>{photoFile ? t.changePhotoBtn : t.choosePhotoBtn}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoChange}
                          hidden
                        />
                      </label>
                    </div>
                    {photoPreview && (
                      <img
                        src={photoPreview}
                        alt="Applicant preview"
                        className="photo-preview-thumb"
                      />
                    )}
                  </div>

                  <div className={`upload-drop-card ${aadhaarFile ? 'is-uploaded' : ''}`}>
                    <div className="upload-drop-info">
                      <strong>{t.fields.aadhaar} *</strong>
                      <p>{t.fields.aadhaarHint}</p>
                      <label className="btn btn-outline btn-sm upload-btn-label">
                        <FileText size={15} />
                        <span>{aadhaarFile ? t.changeAadhaarBtn : t.chooseAadhaarBtn}</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={handleAadhaarChange}
                          hidden
                        />
                      </label>
                      {aadhaarFile && (
                        <span className="file-selected-tag">✓ {aadhaarFile.name}</span>
                      )}
                    </div>
                  </div>
                </div>

                <label className="field-group" style={{ maxWidth: '360px' }}>
                  <span>{t.fields.aadhaarNumber} *</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder={t.fields.aadhaarNumberPlaceholder}
                    value={form.aadhaarNumber}
                    onChange={(e) =>
                      setForm({ ...form, aadhaarNumber: formatAadhaarInput(e.target.value) })
                    }
                  />
                </label>
              </div>

              {/* Personal & Education */}
              <div className="wizard-group">
                <h4>{t.sections.personal}</h4>
                <div className="form-grid-2">
                  <div className="field-group">
                    <span>{t.fields.gender} *</span>
                    <div className="segmented-pills">
                      {[
                        { val: 'Male', label: t.fields.male },
                        { val: 'Female', label: t.fields.female },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          className={`seg-pill ${form.gender === opt.val ? 'is-selected' : ''}`}
                          onClick={() => setForm({ ...form, gender: opt.val })}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="field-group">
                    <span>{t.fields.email} *</span>
                    <input
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.dob} *</span>
                    <input
                      type="date"
                      required
                      value={form.dob}
                      onChange={(e) => handleDobChange(e.target.value)}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.age} *</span>
                    <input
                      type="number"
                      required
                      value={consent.age}
                      onChange={(e) => setConsent({ ...consent, age: e.target.value })}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.education} *</span>
                    <input
                      type="text"
                      required
                      value={form.education}
                      onChange={(e) => setForm({ ...form, education: e.target.value })}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.occupation} *</span>
                    <input
                      type="text"
                      required
                      value={form.occupation}
                      onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              {/* Family Consent & Emergency */}
              <div className="wizard-group">
                <h4>{t.sections.familyConsent}</h4>
                <div className="form-grid-2">
                  <label className="field-group">
                    <span>{t.fields.familyConsentName} *</span>
                    <input
                      type="text"
                      required
                      value={form.familyConsentName}
                      onChange={(e) =>
                        setForm({ ...form, familyConsentName: e.target.value })
                      }
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.familyConsentRelation}</span>
                    <select
                      value={form.familyConsentRelation}
                      onChange={(e) =>
                        setForm({ ...form, familyConsentRelation: e.target.value })
                      }
                    >
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Husband">Husband</option>
                      <option value="Wife">Wife</option>
                    </select>
                  </label>
                </div>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    required
                    checked={form.familyConsentConfirmed}
                    onChange={(e) =>
                      setForm({ ...form, familyConsentConfirmed: e.target.checked })
                    }
                  />
                  <span>{t.fields.familyConsentCheck}</span>
                </label>
              </div>

              <div className="wizard-group">
                <h4>{t.sections.emergency}</h4>
                <div className="form-grid-2">
                  <label className="field-group">
                    <span>{t.fields.emergencyName} *</span>
                    <input
                      type="text"
                      required
                      value={form.emergencyName}
                      onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.emergencyPhone} *</span>
                    <input
                      type="tel"
                      required
                      value={form.emergencyPhone}
                      onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              {/* Children Details */}
              <div className="wizard-group">
                <div className="section-row-between">
                  <h4>{t.sections.children}</h4>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={addChildRow}
                  >
                    <Plus size={14} /> {t.fields.addChild}
                  </button>
                </div>
                {form.children.length === 0 ? (
                  <p className="muted-hint">{t.fields.noChildrenHint}</p>
                ) : (
                  <div className="children-rows">
                    {form.children.map((child, idx) => (
                      <div key={idx} className="child-row">
                        <input
                          type="text"
                          placeholder={t.fields.childName}
                          value={child.name}
                          onChange={(e) => updateChildRow(idx, 'name', e.target.value)}
                        />
                        <input
                          type="text"
                          placeholder={t.fields.childEducation}
                          value={child.education}
                          onChange={(e) => updateChildRow(idx, 'education', e.target.value)}
                        />
                        <input
                          type="text"
                          placeholder={t.fields.childOccupation}
                          value={child.occupation}
                          onChange={(e) => updateChildRow(idx, 'occupation', e.target.value)}
                        />
                        <button
                          type="button"
                          className="icon-remove-btn"
                          onClick={() => removeChildRow(idx)}
                          aria-label={t.fields.removeChild}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="wizard-actions-bar">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setErrorMsg('');
                    setStep(1);
                    scrollTop();
                  }}
                >
                  <ArrowLeft size={16} /> {t.prevStep}
                </button>
                <button type="submit" className="btn btn-primary">
                  {t.nextStep} <ArrowRight size={17} />
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Health, Purpose & Recommendation */}
          {step === 3 && (
            <form className="wizard-card" onSubmit={handleStep3Next}>
              <div className="wizard-card-head">
                <span className="reg-step-pill">{t.step3Badge}</span>
                <h2>{t.sections.health}</h2>
              </div>

              <div className="wizard-group">
                <div className="form-grid-2">
                  <label className="field-group">
                    <span>{t.fields.bloodGroup}</span>
                    <select
                      value={form.bloodGroup}
                      onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    >
                      {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-', 'Unknown'].map(
                        (bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  <div className="field-group">
                    <span>{t.fields.diabetes}</span>
                    <div className="segmented-pills">
                      {[
                        { val: 'No', label: t.fields.no },
                        { val: 'Yes', label: t.fields.yes },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          className={`seg-pill ${form.diabetes === opt.val ? 'is-selected' : ''}`}
                          onClick={() => setForm({ ...form, diabetes: opt.val })}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-group">
                    <span>{t.fields.bpVision}</span>
                    <div className="segmented-pills">
                      {[
                        { val: 'No', label: t.fields.no },
                        { val: 'Yes', label: t.fields.yes },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          className={`seg-pill ${form.bpOrVision === opt.val ? 'is-selected' : ''}`}
                          onClick={() => setForm({ ...form, bpOrVision: opt.val })}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-group">
                    <span>{t.fields.surgeryQuestion}</span>
                    <div className="segmented-pills">
                      {[
                        { val: 'No', label: t.fields.no },
                        { val: 'Yes', label: t.fields.yes },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          className={`seg-pill ${form.surgeryUndergone === opt.val ? 'is-selected' : ''}`}
                          onClick={() => setForm({ ...form, surgeryUndergone: opt.val })}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {form.surgeryUndergone === 'Yes' && (
                  <label className="field-group">
                    <span>{t.fields.surgeryDetails} *</span>
                    <input
                      type="text"
                      required
                      value={form.surgeryDetails}
                      onChange={(e) => setForm({ ...form, surgeryDetails: e.target.value })}
                    />
                  </label>
                )}
              </div>

              <div className="wizard-group">
                <h4>{t.sections.purpose}</h4>

                <div className="form-grid-2">
                  <label className="field-group">
                    <span>{t.fields.pastPadayatraCount} *</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      required
                      value={form.pastPadayatraCount}
                      onChange={(e) =>
                        setForm({ ...form, pastPadayatraCount: e.target.value })
                      }
                    />
                    <small className="muted-hint">{t.fields.pastPadayatraHint}</small>
                  </label>

                  <div className="field-group">
                    <span>{t.fields.seniorityLabel}</span>
                    <div className={`seniority-preview-box tier-${seniorityInfo.tier}`}>
                      <strong>{seniorityInfo.label}</strong>
                      <span>
                        {seniorityInfo.count}{' '}
                        {lang === 'kn' ? 'ಹಿಂದಿನ ಪಾದಯಾತ್ರೆಗಳು' : 'past padayatras'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="form-grid-2">
                  <label className="field-group">
                    <span>{t.fields.heardAboutUs} *</span>
                    <select
                      required
                      value={form.heardAboutUs}
                      onChange={(e) => setForm({ ...form, heardAboutUs: e.target.value })}
                    >
                      <option value="">{t.fields.heardAboutUsPlaceholder}</option>
                      {t.fields.heardAboutUsOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {form.heardAboutUs === 'Other' && (
                    <label className="field-group">
                      <span>{t.fields.heardAboutUsOther} *</span>
                      <input
                        type="text"
                        required
                        value={form.heardAboutUsOther}
                        onChange={(e) =>
                          setForm({ ...form, heardAboutUsOther: e.target.value })
                        }
                      />
                    </label>
                  )}
                </div>

                <label className="field-group">
                  <span>{t.fields.purpose} *</span>
                  <textarea
                    rows={3}
                    required
                    value={form.purpose}
                    onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  />
                </label>
              </div>

              <div className="wizard-group">
                <h4>{t.sections.recommendation}</h4>
                <div className="form-grid-2">
                  <label className="field-group">
                    <span>{t.fields.recommenderName}</span>
                    <input
                      type="text"
                      value={form.recommenderName}
                      onChange={(e) => setForm({ ...form, recommenderName: e.target.value })}
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.recommenderPhoneOrNote}</span>
                    <input
                      type="text"
                      value={form.recommenderNote}
                      onChange={(e) => setForm({ ...form, recommenderNote: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              <div className="wizard-actions-bar">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setErrorMsg('');
                    setStep(2);
                    scrollTop();
                  }}
                >
                  <ArrowLeft size={16} /> {t.prevStep}
                </button>
                <button type="submit" className="btn btn-primary">
                  {t.nextStep} <ArrowRight size={17} />
                </button>
              </div>
            </form>
          )}

          {/* STEP 4: Rules, Self-Declaration & Submit */}
          {step === 4 && (
            <form className="wizard-card" onSubmit={handleSubmitApplication}>
              <div className="wizard-card-head">
                <span className="reg-step-pill">{t.step4Badge}</span>
                <h2>{t.sections.rules}</h2>
              </div>

              <div className="rules-accordion-card">
                <button
                  type="button"
                  className="rules-accordion-toggle"
                  onClick={() => setRulesExpanded((v) => !v)}
                >
                  <span>
                    {t.sections.rules} &amp; {t.sections.selfDecl}
                  </span>
                  {rulesExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>

                {rulesExpanded && (
                  <div className="rules-accordion-body">
                    <h5>{t.sections.rules}</h5>
                    <ol className="rules-ordered-list">
                      {t.rulesList.map((rule, i) => (
                        <li key={i}>{rule}</li>
                      ))}
                    </ol>

                    <h5 style={{ marginTop: '1.25rem' }}>{t.sections.selfDecl}</h5>
                    <ol className="rules-ordered-list">
                      {t.selfDeclList.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>

                    <p className="office-bearers-line">{t.officeBearers}</p>
                  </div>
                )}
              </div>

              <div className="wizard-group">
                <div className="form-grid-3">
                  <label className="field-group">
                    <span>{t.fields.place} *</span>
                    <input
                      type="text"
                      required
                      value={form.place}
                      onChange={(e) => setForm({ ...form, place: e.target.value })}
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.signDate} *</span>
                    <input
                      type="date"
                      required
                      value={form.signDate}
                      onChange={(e) => setForm({ ...form, signDate: e.target.value })}
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.digitalSignature} *</span>
                    <input
                      type="text"
                      required
                      value={form.digitalSignature}
                      onChange={(e) =>
                        setForm({ ...form, digitalSignature: e.target.value })
                      }
                    />
                  </label>
                </div>

                <label className="checkbox-card">
                  <input
                    type="checkbox"
                    required
                    checked={form.finalAgreed}
                    onChange={(e) => setForm({ ...form, finalAgreed: e.target.checked })}
                  />
                  <span>{t.fields.finalAgree}</span>
                </label>
              </div>

              <div className="wizard-actions-bar">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setErrorMsg('');
                    setStep(3);
                    scrollTop();
                  }}
                >
                  <ArrowLeft size={16} /> {t.prevStep}
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? t.fields.submitting : t.fields.submitApp}
                </button>
              </div>
            </form>
          )}

          {/* SUCCESS RECEIPT */}
          {step === 'success' && (
            <div className="wizard-card reg-success-box">
              <CheckCircle2 size={56} className="success-check-icon" />
              <h2>{t.successTitle}</h2>
              <p>{t.successMessage}</p>
              <div className="app-ref-chip">
                <span>{t.appNumberLabel}</span>
                <strong>{submittedAppNo}</strong>
              </div>
              <div className="wizard-actions-bar" style={{ justifyContent: 'center', borderTop: 'none' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => window.print()}
                >
                  <Printer size={16} /> Print Receipt
                </button>
                <button type="button" className="btn btn-primary" onClick={onBack}>
                  {t.backToEvents}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
