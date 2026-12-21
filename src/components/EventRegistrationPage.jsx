import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  CreditCard,
  Edit3,
  FileText,
  IndianRupee,
  Languages,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { REGISTRATION_TEXT } from '../data/registrationTranslations';
import { uploadToCloudinary } from '../lib/cloudinary';
import {
  clearRegistrationDraft,
  loadDraftFiles,
  loadRegistrationDraft,
  saveActiveRegistrationEvent,
  saveDraftFile,
  saveRegistrationDraft,
} from '../lib/draftStorage';
import { formatAadhaarInput, getPadayatriSeniority } from '../lib/padayatraHelpers';
import { formatInrAmount, loadRazorpayCheckout } from '../lib/razorpay';
import {
  submitEventApplication,
  updateEventApplication,
} from '../services/eventService';
import { CameraCaptureModal } from './CameraCaptureModal';

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function generateApplicationNo() {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const yy = String(new Date().getFullYear()).slice(-2);
  return `SRGM-${yy}-${rand}`;
}

function getInitialConsent() {
  return {
    fullName: '',
    relationType: 'S/o',
    guardianName: '',
    age: '',
    address: '',
    phone: '',
    declarationDate: getTodayIso(),
    acknowledged: false,
  };
}

function getInitialForm() {
  return {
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
  };
}

function mapApplicationToWizard(app) {
  const rawHeard = app?.heardAboutUs || '';
  const isOther = rawHeard.startsWith('Other: ');
  const normalizedHeard = isOther
    ? 'Other'
    : rawHeard === 'Math / Temple Visit'
      ? 'Mutt / Temple Visit'
      : rawHeard;

  return {
    consent: {
      fullName: app?.declaration?.fullName || app?.fullName || '',
      relationType: app?.declaration?.relationType || 'S/o',
      guardianName: app?.declaration?.guardianName || app?.guardianName || '',
      age: String(app?.declaration?.age ?? app?.age ?? ''),
      address: app?.declaration?.address || app?.address || '',
      phone: app?.declaration?.phone || app?.phone || '',
      declarationDate: app?.declaration?.declarationDate || getTodayIso(),
      acknowledged: Boolean(app?.declaration?.acknowledged),
    },
    form: {
      aadhaarNumber: app?.aadhaarNumber || '',
      gender: app?.gender || 'Male',
      email: app?.email || '',
      education: app?.education || '',
      occupation: app?.occupation || '',
      dob: app?.dob || '',
      familyConsentName: app?.familyConsent?.name || '',
      familyConsentRelation: app?.familyConsent?.relation || 'Father',
      familyConsentConfirmed: Boolean(app?.familyConsent?.confirmed),
      children: Array.isArray(app?.children) ? app.children : [],
      emergencyName: app?.emergencyContact?.name || '',
      emergencyPhone: app?.emergencyContact?.phone || '',
      bloodGroup: app?.health?.bloodGroup || 'O+',
      diabetes: app?.health?.diabetes || 'No',
      bpOrVision: app?.health?.bpOrVision || 'No',
      surgeryUndergone: app?.health?.surgeryUndergone || 'No',
      surgeryDetails: app?.health?.surgeryDetails || '',
      pastPadayatraCount: String(app?.pastPadayatraCount ?? 0),
      heardAboutUs: normalizedHeard,
      heardAboutUsOther: isOther ? rawHeard.slice(7) : '',
      purpose: app?.purpose || '',
      recommenderName: app?.recommendation?.name || '',
      recommenderNote: app?.recommendation?.note || '',
      place: app?.selfDeclarationSignOff?.place || 'Bengaluru',
      signDate: app?.selfDeclarationSignOff?.date || getTodayIso(),
      digitalSignature: app?.selfDeclarationSignOff?.signature || app?.fullName || '',
      finalAgreed: Boolean(app?.selfDeclarationSignOff?.agreed),
    },
  };
}

export function EventRegistrationPage({
  event,
  onBack,
  editingApplication = null,
  onApplicationSaved,
}) {
  const { lang, toggleLang } = useLanguage();
  const t = REGISTRATION_TEXT[lang];
  const eventTitle = lang === 'kn' && event.titleKn ? event.titleKn : event.title;
  const isEditMode = Boolean(editingApplication);
  const feeInr = Number(event.registrationFee || 0);
  const isPaymentRequired = !isEditMode && Boolean(event.paymentEnabled) && Number.isFinite(feeInr) && feeInr > 0;
  const paymentNoteText =
    lang === 'kn' && event.paymentNoteKn ? event.paymentNoteKn : event.paymentNote || '';

  const initialEditData = useMemo(
    () => (editingApplication ? mapApplicationToWizard(editingApplication) : null),
    [editingApplication]
  );

  const initialDraft = useMemo(
    () => (isEditMode ? null : loadRegistrationDraft(event.id)),
    [event.id, isEditMode]
  );

  const [step, setStep] = useState(() => {
    if (isEditMode) return 1;
    const savedStep = initialDraft?.step;
    return [1, 2, 3, 4].includes(savedStep) ? savedStep : 1;
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedAppNo, setSubmittedAppNo] = useState('');
  const [submittedAppId, setSubmittedAppId] = useState('');
  const [paymentState, setPaymentState] = useState({
    status: 'not_required', // 'not_required' | 'pending' | 'processing' | 'paid' | 'failed'
    amountInr: 0,
    orderId: '',
    paymentId: '',
    method: '',
    error: '',
    warning: '',
  });
  const [isPaying, setIsPaying] = useState(false);
  const [editingBasic, setEditingBasic] = useState(false);
  const [rulesExpanded, setRulesExpanded] = useState(true);

  const [consent, setConsent] = useState(() => ({
    ...getInitialConsent(),
    ...(isEditMode ? initialEditData?.consent : initialDraft?.consent || {}),
  }));

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(() =>
    isEditMode ? editingApplication?.photoUrl || '' : ''
  );
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [aadhaarFile, setAadhaarFile] = useState(null);

  const [form, setForm] = useState(() => ({
    ...getInitialForm(),
    ...(isEditMode ? initialEditData?.form : initialDraft?.form || {}),
  }));

  // Restore any cached Photo / Aadhaar File blobs from IndexedDB on mount (public form only)
  useEffect(() => {
    if (isEditMode) return;
    let active = true;
    loadDraftFiles(event.id).then(({ photoFile: cachedPhoto, aadhaarFile: cachedAadhaar }) => {
      if (!active) return;
      if (cachedPhoto) {
        setPhotoFile(cachedPhoto);
        const reader = new FileReader();
        reader.onload = () => {
          if (active) setPhotoPreview(String(reader.result || ''));
        };
        reader.readAsDataURL(cachedPhoto);
      }
      if (cachedAadhaar) {
        setAadhaarFile(cachedAadhaar);
      }
    });
    return () => {
      active = false;
    };
  }, [event.id, isEditMode]);

  // Persist draft fields + active step to localStorage whenever edited (public form only)
  useEffect(() => {
    if (isEditMode || step === 'success') return;
    saveRegistrationDraft(event.id, {
      step,
      consent,
      form,
      updatedAt: Date.now(),
    });
  }, [event.id, step, consent, form, isEditMode]);

  const seniorityInfo = useMemo(
    () => getPadayatriSeniority(form.pastPadayatraCount, lang),
    [form.pastPadayatraCount, lang]
  );

  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    if (!isEditMode) saveDraftFile(event.id, 'photo', file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleAadhaarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAadhaarFile(file);
    if (!isEditMode) saveDraftFile(event.id, 'aadhaar', file);
  };

  const handleClearDraft = async () => {
    await clearRegistrationDraft(event.id);
    setConsent(getInitialConsent());
    setForm(getInitialForm());
    setPhotoFile(null);
    setPhotoPreview('');
    setAadhaarFile(null);
    setStep(1);
    setErrorMsg('');
    scrollTop();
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
    setStep(3);
    scrollTop();
  };

  const handleStep3Next = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStep(4);
    scrollTop();
  };

  const startRazorpayPayment = async ({
    appId,
    appNo,
    applicantName,
    applicantEmail,
    applicantPhone,
  }) => {
    setErrorMsg('');
    setIsPaying(true);
    setPaymentState((prev) => ({
      ...prev,
      status: 'processing',
      amountInr: feeInr,
      error: '',
      warning: '',
    }));

    try {
      const orderRes = await fetch('/api/payment-create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          applicationId: appId,
          applicationNo: appNo,
        }),
      });
      const orderData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok || !orderData?.orderId || !orderData?.keyId) {
        throw new Error(
          orderData?.error || 'Could not start online payment. Please try again.'
        );
      }

      const RazorpayCtor = await loadRazorpayCheckout();
      const cleanPhone = String(applicantPhone || '').replace(/\D/g, '').slice(-10);

      setPaymentState((prev) => ({
        ...prev,
        orderId: orderData.orderId,
        amountInr: Number(orderData.amountInr || feeInr),
      }));

      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'Sri Ranganatha Gaudiya Mutt',
        description: `${eventTitle} • Ref ${appNo}`,
        image: `${window.location.origin}/images/logo.png`,
        order_id: orderData.orderId,
        prefill: {
          name: String(applicantName || '').trim(),
          email: String(applicantEmail || '').trim(),
          contact: cleanPhone,
        },
        notes: {
          eventId: event.id,
          applicationId: appId,
          applicationNo: appNo,
        },
        theme: {
          color: '#6f1d1b',
        },
        handler: async (response) => {
          setPaymentState((prev) => ({ ...prev, status: 'processing', error: '' }));
          try {
            const verifyRes = await fetch('/api/payment-verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                eventId: event.id,
                applicationId: appId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData?.verified) {
              throw new Error(verifyData?.error || 'Payment verification failed.');
            }
            setPaymentState({
              status: 'paid',
              amountInr: Number(verifyData.amountInr ?? orderData.amountInr ?? feeInr),
              orderId: verifyData.orderId || response.razorpay_order_id,
              paymentId: verifyData.paymentId || response.razorpay_payment_id,
              method: verifyData.paymentMethod || '',
              error: '',
              warning: verifyData.warning || '',
            });
          } catch (verifyErr) {
            setPaymentState((prev) => ({
              ...prev,
              status: 'pending',
              orderId: response.razorpay_order_id || prev.orderId,
              paymentId: response.razorpay_payment_id || prev.paymentId,
              error:
                verifyErr?.message ||
                'Payment received, but verification could not complete right now. Please contact the temple office with your Payment ID.',
            }));
          } finally {
            setIsPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentState((prev) =>
              prev.status === 'paid'
                ? prev
                : {
                    ...prev,
                    status: 'pending',
                  }
            );
            setIsPaying(false);
          },
        },
      });

      rzp.on('payment.failed', async (failEvt) => {
        const errInfo = failEvt?.error || {};
        const reason = errInfo.description || errInfo.reason || 'Payment failed';
        setPaymentState((prev) => ({
          ...prev,
          status: 'failed',
          orderId: orderData.orderId,
          paymentId: errInfo.metadata?.payment_id || '',
          error: reason,
        }));
        setIsPaying(false);
        try {
          await fetch('/api/payment-mark-failed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              eventId: event.id,
              applicationId: appId,
              razorpay_order_id: orderData.orderId,
              razorpay_payment_id: errInfo.metadata?.payment_id || '',
              reason,
            }),
          });
        } catch {
          // Non-fatal
        }
      });

      rzp.open();
    } catch (err) {
      setPaymentState((prev) => ({
        ...prev,
        status: 'pending',
        amountInr: feeInr,
        error: err?.message || 'Unable to open Razorpay payment window.',
      }));
      setIsPaying(false);
    }
  };

  const handleSaveOrSubmit = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const folder = `sri-ranganatha-gaudiya-math/events/${event.id}`;
      const [photoUpload, aadhaarUpload] = await Promise.all([
        photoFile ? uploadToCloudinary(photoFile, `${folder}/photos`) : Promise.resolve(null),
        aadhaarFile ? uploadToCloudinary(aadhaarFile, `${folder}/aadhaar`) : Promise.resolve(null),
      ]);

      const applicationNo = isEditMode
        ? editingApplication.applicationNo || editingApplication.id
        : generateApplicationNo();

      const payload = {
        applicationNo,
        eventId: event.id,
        eventTitle: event.title,
        languageSubmitted: isEditMode
          ? editingApplication.languageSubmitted || lang
          : lang,
        fullName: consent.fullName.trim(),
        phone: consent.phone.trim(),
        email: form.email.trim(),
        photoUrl: photoUpload?.secure_url || (isEditMode ? editingApplication.photoUrl || '' : ''),
        photoPublicId:
          photoUpload?.public_id || (isEditMode ? editingApplication.photoPublicId || '' : ''),
        aadhaarNumber: form.aadhaarNumber.trim(),
        aadhaarUrl:
          aadhaarUpload?.secure_url || (isEditMode ? editingApplication.aadhaarUrl || '' : ''),
        aadhaarPublicId:
          aadhaarUpload?.public_id || (isEditMode ? editingApplication.aadhaarPublicId || '' : ''),
        aadhaarFormat:
          aadhaarUpload?.format || (isEditMode ? editingApplication.aadhaarFormat || '' : ''),
        aadhaarResourceType:
          aadhaarUpload?.resource_type ||
          (isEditMode ? editingApplication.aadhaarResourceType || 'image' : 'image'),
        aadhaarOriginalName:
          aadhaarFile?.name || (isEditMode ? editingApplication.aadhaarOriginalName || '' : ''),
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
        ...(!isEditMode
          ? {
              paymentRequired: isPaymentRequired,
              paymentStatus: isPaymentRequired ? 'Pending' : 'Not Required',
              paymentAmount: isPaymentRequired ? feeInr : 0,
              paymentCurrency: 'INR',
              paymentVerified: false,
            }
          : {}),
      };

      if (isEditMode) {
        await updateEventApplication(event.id, editingApplication.id, payload);
        onApplicationSaved?.({
          ...editingApplication,
          ...payload,
        });
        return;
      }

      const createdAppId = await submitEventApplication(event.id, payload);
      await clearRegistrationDraft(event.id);
      saveActiveRegistrationEvent(null);
      setSubmittedAppId(createdAppId);
      setSubmittedAppNo(applicationNo);
      setPaymentState({
        status: isPaymentRequired ? 'pending' : 'not_required',
        amountInr: isPaymentRequired ? feeInr : 0,
        orderId: '',
        paymentId: '',
        method: '',
        error: '',
        warning: '',
      });
      setStep('success');
      scrollTop();

      if (isPaymentRequired) {
        await startRazorpayPayment({
          appId: createdAppId,
          appNo: applicationNo,
          applicantName: payload.fullName,
          applicantEmail: payload.email,
          applicantPhone: payload.phone,
        });
      }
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
              <ArrowLeft size={15} /> {isEditMode ? 'Back to Admin Portal' : t.backToEvents}
            </button>
            <div className="reg-brand-title">
              <img
                src="/images/logo.png"
                alt="Sri Ranganatha Gaudiya Mutt"
                className="brand-logo-img brand-logo-sm"
              />
              <div>
                <span className="admin-brand-kicker">
                  {isEditMode
                    ? `Admin Edit • Ref ${editingApplication.applicationNo || editingApplication.id}`
                    : t.samitiSubtitle}
                </span>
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
          {/* Stepper Bar (clickable to jump freely across steps) */}
          {step !== 'success' && (
            <div className="wizard-stepper-wrap">
              <nav className="wizard-stepper" aria-label="Application Progress">
                {t.wizardSteps.map((ws) => {
                  const isDone = typeof step === 'number' && step > ws.id;
                  const isActive = step === ws.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      className={`wizard-step-item wizard-step-btn ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
                      onClick={() => {
                        setStep(ws.id);
                        scrollTop();
                      }}
                    >
                      <span className="wizard-step-circle">
                        {isDone ? <Check size={14} /> : ws.id}
                      </span>
                      <span className="wizard-step-label">{ws.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="draft-status-strip">
                {isEditMode ? (
                  <>
                    <span>
                      Editing saved application for{' '}
                      <strong>{editingApplication.fullName || 'Applicant'}</strong> • Jump to any
                      step to fill missing fields
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isSubmitting}
                      onClick={() => handleSaveOrSubmit()}
                    >
                      <Save size={14} />{' '}
                      {isSubmitting ? 'Saving Updates...' : 'Save Application Changes'}
                    </button>
                  </>
                ) : (
                  <>
                    <span>
                      {lang === 'kn'
                        ? 'ವಿವರಗಳು ಸ್ವಯಂ-ಉಳಿಸಲ್ಪಡುತ್ತವೆ (ರಿಫ್ರೆಶ್ ಆದರೂ ಉಳಿಯುತ್ತದೆ)'
                        : 'Progress auto-saved locally (preserved on refresh)'}
                    </span>
                    <button
                      type="button"
                      className="draft-reset-btn"
                      onClick={handleClearDraft}
                    >
                      <RotateCcw size={13} />{' '}
                      {lang === 'kn' ? 'ಫಾರ್ಮ್ ತೆರವುಗೊಳಿಸಿ' : 'Clear Draft'}
                    </button>
                  </>
                )}
              </div>
            </div>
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
                  <span>{t.declNameLabel}</span>
                  <input
                    type="text"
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
                      <option value="C/o">C/o</option>
                    </select>
                  </label>
                  <label className="field-group">
                    <span>{t.declGuardianLabel}</span>
                    <input
                      type="text"
                      value={consent.guardianName}
                      onChange={(e) => setConsent({ ...consent, guardianName: e.target.value })}
                    />
                  </label>
                </div>

                <label className="field-group">
                  <span>{t.declAgeLabel}</span>
                  <input
                    type="number"
                    min="5"
                    max="110"
                    value={consent.age}
                    onChange={(e) => setConsent({ ...consent, age: e.target.value })}
                  />
                </label>

                <label className="field-group">
                  <span>{t.declPhoneLabel}</span>
                  <input
                    type="tel"
                    value={consent.phone}
                    onChange={(e) => setConsent({ ...consent, phone: e.target.value })}
                  />
                </label>
              </div>

              <label className="field-group">
                <span>{t.declAddressLabel}</span>
                <textarea
                  rows={2}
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
                />
                <span>{t.acknowledgeCheckbox}</span>
              </label>

              <div className="wizard-actions-bar">
                <button type="button" className="btn btn-outline" onClick={onBack}>
                  {t.backToEvents}
                </button>
                <button type="submit" className="btn btn-primary">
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
                      {consent.fullName || '—'} ({consent.relationType}{' '}
                      {consent.guardianName || '—'}) • {consent.age || '—'} yrs •{' '}
                      {consent.phone || '—'}
                    </strong>
                    <span>{consent.address || '—'}</span>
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
                  <div className={`upload-drop-card ${photoFile || photoPreview ? 'is-uploaded' : ''}`}>
                    <div className="upload-drop-info">
                      <strong>{t.fields.photo}</strong>
                      <p>{t.fields.photoHint}</p>
                      <div className="photo-action-row">
                        <label className="btn btn-outline btn-sm upload-btn-label">
                          <Upload size={15} />
                          <span>
                            {photoFile || photoPreview ? t.changePhotoBtn : t.choosePhotoBtn}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoChange}
                            hidden
                          />
                        </label>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm upload-btn-label"
                          onClick={() => setShowCameraModal(true)}
                        >
                          <Camera size={15} />
                          <span>{t.capturePhotoBtn}</span>
                        </button>
                      </div>
                    </div>
                    {photoPreview && (
                      <img
                        src={photoPreview}
                        alt="Applicant preview"
                        className="photo-preview-thumb"
                      />
                    )}
                  </div>

                  <div
                    className={`upload-drop-card ${
                      aadhaarFile || (isEditMode && editingApplication?.aadhaarUrl)
                        ? 'is-uploaded'
                        : ''
                    }`}
                  >
                    <div className="upload-drop-info">
                      <strong>{t.fields.aadhaar}</strong>
                      <p>{t.fields.aadhaarHint}</p>
                      <label className="btn btn-outline btn-sm upload-btn-label">
                        <FileText size={15} />
                        <span>
                          {aadhaarFile || (isEditMode && editingApplication?.aadhaarUrl)
                            ? t.changeAadhaarBtn
                            : t.chooseAadhaarBtn}
                        </span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={handleAadhaarChange}
                          hidden
                        />
                      </label>
                      {aadhaarFile ? (
                        <span className="file-selected-tag">✓ {aadhaarFile.name}</span>
                      ) : (
                        isEditMode &&
                        editingApplication?.aadhaarUrl && (
                          <a
                            href={editingApplication.aadhaarUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="file-selected-tag"
                            style={{ textDecoration: 'underline' }}
                          >
                            ✓ Aadhaar on file (View)
                          </a>
                        )
                      )}
                    </div>
                  </div>
                </div>

                <label className="field-group" style={{ maxWidth: '360px' }}>
                  <span>{t.fields.aadhaarNumber}</span>
                  <input
                    type="text"
                    inputMode="numeric"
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
                    <span>{t.fields.gender}</span>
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
                    <span>{t.fields.email}</span>
                    <input
                      type="email"
                      placeholder="name@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.dob}</span>
                    <input
                      type="date"
                      value={form.dob}
                      onChange={(e) => handleDobChange(e.target.value)}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.age}</span>
                    <input
                      type="number"
                      value={consent.age}
                      onChange={(e) => setConsent({ ...consent, age: e.target.value })}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.education}</span>
                    <input
                      type="text"
                      value={form.education}
                      onChange={(e) => setForm({ ...form, education: e.target.value })}
                    />
                  </label>

                  <label className="field-group">
                    <span>{t.fields.occupation}</span>
                    <input
                      type="text"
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
                    <span>{t.fields.familyConsentName}</span>
                    <input
                      type="text"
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
                      {t.fields.familyRelationOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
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
                    <span>{t.fields.emergencyName}</span>
                    <input
                      type="text"
                      value={form.emergencyName}
                      onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.emergencyPhone}</span>
                    <input
                      type="tel"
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
                    <span>{t.fields.surgeryDetails}</span>
                    <input
                      type="text"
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
                    <span>{t.fields.pastPadayatraCount}</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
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
                    <span>{t.fields.heardAboutUs}</span>
                    <select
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
                      <span>{t.fields.heardAboutUsOther}</span>
                      <input
                        type="text"
                        value={form.heardAboutUsOther}
                        onChange={(e) =>
                          setForm({ ...form, heardAboutUsOther: e.target.value })
                        }
                      />
                    </label>
                  )}
                </div>

                <label className="field-group">
                  <span>{t.fields.purpose}</span>
                  <textarea
                    rows={3}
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
            <form className="wizard-card" onSubmit={handleSaveOrSubmit}>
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
                    <span>{t.fields.place}</span>
                    <input
                      type="text"
                      value={form.place}
                      onChange={(e) => setForm({ ...form, place: e.target.value })}
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.signDate}</span>
                    <input
                      type="date"
                      value={form.signDate}
                      onChange={(e) => setForm({ ...form, signDate: e.target.value })}
                    />
                  </label>
                  <label className="field-group">
                    <span>{t.fields.digitalSignature}</span>
                    <input
                      type="text"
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
                    checked={form.finalAgreed}
                    onChange={(e) => setForm({ ...form, finalAgreed: e.target.checked })}
                  />
                  <span>{t.fields.finalAgree}</span>
                </label>

                {isPaymentRequired && (
                  <div className="reg-payment-summary-box">
                    <div className="reg-payment-summary-left">
                      <span className="reg-payment-icon" aria-hidden="true">
                        <CreditCard size={20} />
                      </span>
                      <div>
                        <strong>{t.paymentSectionTitle}</strong>
                        <p>{paymentNoteText || t.paymentSectionHint}</p>
                        <span className="reg-payment-trust">
                          <ShieldCheck size={13} /> UPI • GPay • PhonePe • Cards • Netbanking
                        </span>
                      </div>
                    </div>
                    <div className="reg-payment-fee-chip">
                      <span>{t.paymentFeeLabel}</span>
                      <strong>{formatInrAmount(feeInr)}</strong>
                    </div>
                  </div>
                )}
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
                  {isSubmitting
                    ? isEditMode
                      ? 'Saving Changes...'
                      : t.fields.submitting
                    : isEditMode
                      ? 'Save Application Changes'
                      : isPaymentRequired
                        ? `${t.submitAndPayBtn} ${formatInrAmount(feeInr)}`
                        : t.fields.submitApp}
                </button>
              </div>
            </form>
          )}

          {/* SUCCESS & PAYMENT RECEIPT */}
          {step === 'success' && (
            <div className="wizard-card reg-success-box">
              {paymentState.status === 'failed' ? (
                <AlertCircle size={56} className="payment-icon-failed" />
              ) : paymentState.status === 'pending' || paymentState.status === 'processing' ? (
                <Clock3 size={56} className="payment-icon-pending" />
              ) : (
                <CheckCircle2 size={56} className="success-check-icon" />
              )}

              <h2>{t.successTitle}</h2>
              <p>
                {paymentState.status === 'paid'
                  ? t.paymentPaidHint
                  : paymentState.status === 'failed'
                    ? t.paymentFailedHint
                    : paymentState.status === 'pending' || paymentState.status === 'processing'
                      ? t.paymentPendingHint
                      : t.successMessage}
              </p>

              <div className="app-ref-chip">
                <span>{t.appNumberLabel}</span>
                <strong>{submittedAppNo}</strong>
              </div>

              {isPaymentRequired && (
                <div className={`receipt-payment-panel status-${paymentState.status}`}>
                  <div className="receipt-payment-header">
                    <span>{t.paymentStatusLabel}</span>
                    <strong className={`payment-status-pill status-${paymentState.status}`}>
                      {paymentState.status === 'paid'
                        ? t.paymentPaidBadge
                        : paymentState.status === 'failed'
                          ? t.paymentFailedBadge
                          : paymentState.status === 'processing'
                            ? t.verifyingPayment
                            : t.paymentPendingBadge}
                    </strong>
                  </div>

                  <div className="receipt-payment-grid">
                    <div>
                      <small>{t.paymentFeeLabel}</small>
                      <strong>
                        <IndianRupee size={13} style={{ verticalAlign: '-1px' }} />
                        {new Intl.NumberFormat('en-IN').format(
                          paymentState.amountInr || feeInr
                        )}
                      </strong>
                    </div>
                    {paymentState.paymentId && (
                      <div>
                        <small>{t.paymentIdLabel}</small>
                        <strong className="cell-mono">{paymentState.paymentId}</strong>
                      </div>
                    )}
                    {paymentState.orderId && (
                      <div>
                        <small>{t.paymentOrderLabel}</small>
                        <strong className="cell-mono">{paymentState.orderId}</strong>
                      </div>
                    )}
                    {paymentState.method && (
                      <div>
                        <small>{t.paymentMethodLabel}</small>
                        <strong>{paymentState.method}</strong>
                      </div>
                    )}
                  </div>

                  {paymentState.error && (
                    <div className="receipt-payment-error">{paymentState.error}</div>
                  )}
                  {paymentState.warning && (
                    <div className="receipt-payment-warning">
                      {t.paymentSavedNoSyncNote}
                    </div>
                  )}

                  {paymentState.status !== 'paid' && (
                    <button
                      type="button"
                      className="btn btn-primary receipt-pay-btn"
                      disabled={isPaying}
                      onClick={() =>
                        startRazorpayPayment({
                          appId: submittedAppId,
                          appNo: submittedAppNo,
                          applicantName: consent.fullName,
                          applicantEmail: form.email,
                          applicantPhone: consent.phone,
                        })
                      }
                    >
                      <CreditCard size={16} />
                      {isPaying
                        ? t.openingPayment
                        : paymentState.status === 'failed'
                          ? `${t.retryPaymentBtn} (${formatInrAmount(feeInr)})`
                          : `${t.payNowBtn} ${formatInrAmount(feeInr)}`}
                    </button>
                  )}
                </div>
              )}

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

      {showCameraModal && (
        <CameraCaptureModal
          lang={lang}
          onClose={() => setShowCameraModal(false)}
          onCapture={(file, dataUrl) => {
            setPhotoFile(file);
            setPhotoPreview(dataUrl);
            if (!isEditMode) saveDraftFile(event.id, 'photo', file);
            setShowCameraModal(false);
          }}
        />
      )}
    </div>
  );
}
