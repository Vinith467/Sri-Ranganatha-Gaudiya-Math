import React, { useState } from 'react';
import {
  Camera,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { uploadToCloudinary } from '../lib/cloudinary';
import { formatAadhaarInput, getPadayatriSeniority } from '../lib/padayatraHelpers';
import { formatInrAmount } from '../lib/razorpay';
import {
  updateApplicationOfficeReview,
  updateEventApplication,
} from '../services/eventService';
import { CameraCaptureModal } from './CameraCaptureModal';

const HEARD_OPTIONS = [
  'Mutt / Temple Visit',
  'Senior Padayatri / Devotee',
  'Friends / Family',
  'WhatsApp / Social Media',
  'Pamphlet / Banner',
  'Website / Google Search',
  'Other',
];

export function AdminApplicationDetailModal({
  app,
  eventId,
  onClose,
  onApplicationUpdated,
  onOpenFullEditor,
  onError,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [savingApp, setSavingApp] = useState(false);
  const [savingReview, setSavingReview] = useState(false);

  const [officeStatus, setOfficeStatus] = useState(app.officeStatus || 'Pending');
  const [officeReasons, setOfficeReasons] = useState(app.officeReasons || '');
  const initialPaymentStatus =
    app.paymentStatus || (app.paymentRequired ? 'Pending' : 'Not Required');
  const [paymentStatus, setPaymentStatus] = useState(initialPaymentStatus);
  const [paymentAmount, setPaymentAmount] = useState(
    app.paymentAmount !== undefined && app.paymentAmount !== null ? String(app.paymentAmount) : ''
  );
  const [paymentNote, setPaymentNote] = useState(app.paymentNote || '');
  const [manualPaymentRef, setManualPaymentRef] = useState(app.razorpayPaymentId || '');

  const [newPhotoFile, setNewPhotoFile] = useState(null);
  const [showAdminCamera, setShowAdminCamera] = useState(false);
  const [newAadhaarFile, setNewAadhaarFile] = useState(null);

  const [draft, setDraft] = useState(() => ({
    fullName: app.fullName || '',
    gender: app.gender || 'Male',
    phone: app.phone || '',
    email: app.email || '',
    dob: app.dob || '',
    age: app.age || '',
    address: app.address || '',
    relationType: app.declaration?.relationType || 'S/o',
    guardianName: app.guardianName || '',
    education: app.education || '',
    occupation: app.occupation || '',
    aadhaarNumber: app.aadhaarNumber || '',
    familyConsentName: app.familyConsent?.name || '',
    familyConsentRelation: app.familyConsent?.relation || 'Father',
    familyConsentConfirmed: Boolean(app.familyConsent?.confirmed),
    children: Array.isArray(app.children) ? app.children : [],
    emergencyName: app.emergencyContact?.name || '',
    emergencyPhone: app.emergencyContact?.phone || '',
    bloodGroup: app.health?.bloodGroup || 'O+',
    diabetes: app.health?.diabetes || 'No',
    bpOrVision: app.health?.bpOrVision || 'No',
    surgeryUndergone: app.health?.surgeryUndergone || 'No',
    surgeryDetails: app.health?.surgeryDetails || '',
    pastPadayatraCount: String(app.pastPadayatraCount ?? 0),
    heardAboutUs: app.heardAboutUs || '',
    purpose: app.purpose || '',
    recommenderName: app.recommendation?.name || '',
    recommenderNote: app.recommendation?.note || '',
    declarationAcknowledged: Boolean(app.declaration?.acknowledged),
    declarationDate: app.declaration?.declarationDate || '',
    signPlace: app.selfDeclarationSignOff?.place || '',
    signDate: app.selfDeclarationSignOff?.date || '',
    digitalSignature: app.selfDeclarationSignOff?.signature || '',
    finalAgreed: Boolean(app.selfDeclarationSignOff?.agreed),
  }));

  const handleSaveOfficeReview = async () => {
    setSavingReview(true);
    try {
      const nextPaymentSource =
        paymentStatus === 'Paid' && !app.paymentVerified ? 'Manual / Office' : app.paymentSource;
      await updateApplicationOfficeReview(eventId, app.id, {
        officeStatus,
        officeReasons,
        paymentStatus,
        paymentAmount,
        paymentNote,
        paymentSource: nextPaymentSource,
        razorpayPaymentId: manualPaymentRef,
      });
      onApplicationUpdated({
        ...app,
        officeStatus,
        officeReasons,
        paymentStatus,
        paymentAmount: paymentAmount !== '' ? Number(paymentAmount) : app.paymentAmount,
        paymentNote: paymentNote.trim(),
        paymentSource: nextPaymentSource,
        razorpayPaymentId: manualPaymentRef.trim(),
      });
    } catch (err) {
      onError?.(err?.message || 'Failed to save office review.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleSaveFullApplication = async (e) => {
    e.preventDefault();
    setSavingApp(true);
    try {
      const folder = `sri-ranganatha-gaudiya-math/events/${eventId}`;
      const [photoUpload, aadhaarUpload] = await Promise.all([
        newPhotoFile ? uploadToCloudinary(newPhotoFile, `${folder}/photos`) : Promise.resolve(null),
        newAadhaarFile
          ? uploadToCloudinary(newAadhaarFile, `${folder}/aadhaar`)
          : Promise.resolve(null),
      ]);

      const seniority = getPadayatriSeniority(draft.pastPadayatraCount);

      const updatedFields = {
        fullName: draft.fullName.trim(),
        gender: draft.gender,
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        dob: draft.dob,
        age: draft.age.trim(),
        address: draft.address.trim(),
        guardianName: draft.guardianName.trim(),
        education: draft.education.trim(),
        occupation: draft.occupation.trim(),
        aadhaarNumber: draft.aadhaarNumber.trim(),
        photoUrl: photoUpload?.secure_url || app.photoUrl || '',
        photoPublicId: photoUpload?.public_id || app.photoPublicId || '',
        aadhaarUrl: aadhaarUpload?.secure_url || app.aadhaarUrl || '',
        aadhaarPublicId: aadhaarUpload?.public_id || app.aadhaarPublicId || '',
        aadhaarFormat: aadhaarUpload?.format || app.aadhaarFormat || '',
        aadhaarResourceType: aadhaarUpload?.resource_type || app.aadhaarResourceType || 'image',
        aadhaarOriginalName: newAadhaarFile?.name || app.aadhaarOriginalName || '',
        pastPadayatraCount: seniority.count,
        seniorityTier: seniority.tier,
        seniorityLabel: seniority.shortLabel,
        heardAboutUs: draft.heardAboutUs.trim(),
        declaration: {
          fullName: draft.fullName.trim(),
          relationType: draft.relationType,
          guardianName: draft.guardianName.trim(),
          age: draft.age.trim(),
          address: draft.address.trim(),
          phone: draft.phone.trim(),
          declarationDate: draft.declarationDate,
          acknowledged: draft.declarationAcknowledged,
        },
        familyConsent: {
          name: draft.familyConsentName.trim(),
          relation: draft.familyConsentRelation,
          confirmed: draft.familyConsentConfirmed,
        },
        children: draft.children.filter(
          (c) => c.name?.trim() || c.education?.trim() || c.occupation?.trim()
        ),
        emergencyContact: {
          name: draft.emergencyName.trim(),
          phone: draft.emergencyPhone.trim(),
        },
        health: {
          bloodGroup: draft.bloodGroup,
          diabetes: draft.diabetes,
          bpOrVision: draft.bpOrVision,
          surgeryUndergone: draft.surgeryUndergone,
          surgeryDetails:
            draft.surgeryUndergone === 'Yes' ? draft.surgeryDetails.trim() : '',
        },
        purpose: draft.purpose.trim(),
        recommendation: {
          name: draft.recommenderName.trim(),
          note: draft.recommenderNote.trim(),
        },
        selfDeclarationSignOff: {
          place: draft.signPlace.trim(),
          date: draft.signDate,
          signature: draft.digitalSignature.trim(),
          agreed: draft.finalAgreed,
        },
        officeStatus,
        officeReasons,
      };

      await updateEventApplication(eventId, app.id, updatedFields);
      onApplicationUpdated({
        ...app,
        ...updatedFields,
      });
      setNewPhotoFile(null);
      setNewAadhaarFile(null);
      setIsEditing(false);
    } catch (err) {
      onError?.(err?.message || 'Failed to update application details.');
    } finally {
      setSavingApp(false);
    }
  };

  const addChildRow = () => {
    setDraft((prev) => ({
      ...prev,
      children: [...prev.children, { name: '', education: '', occupation: '' }],
    }));
  };

  const updateChildRow = (idx, field, value) => {
    setDraft((prev) => ({
      ...prev,
      children: prev.children.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  };

  const removeChildRow = (idx) => {
    setDraft((prev) => ({
      ...prev,
      children: prev.children.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="modal-backdrop detail-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card detail-modal-card">
        <div className="reg-modal-header">
          <div>
            <span className="reg-step-pill">
              Application Ref: {app.applicationNo || app.id}
            </span>
            <h3>{app.fullName || 'Unnamed Applicant'} — Padayatra Application</h3>
          </div>
          <div className="admin-header-actions">
            <button
              type="button"
              className={`btn btn-sm ${isEditing ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                if (onOpenFullEditor) {
                  onOpenFullEditor(app);
                } else {
                  setIsEditing((v) => !v);
                }
              }}
            >
              <Pencil size={14} /> {isEditing ? 'Cancel Edit' : 'Edit / Fill Fields'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} /> Print
            </button>
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Close application view"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {!isEditing ? (
          <div className="detail-scroll-body">
            <div className="detail-top-profile">
              {app.photoUrl && (
                <img
                  src={app.photoUrl}
                  alt={app.fullName || 'Applicant'}
                  className="detail-stamp-photo"
                />
              )}
              <div className="detail-summary-grid">
                <div>
                  <small>Full Name</small>
                  <strong>{app.fullName || '—'}</strong>
                </div>
                <div>
                  <small>Gender</small>
                  <strong>{app.gender || '—'}</strong>
                </div>
                <div>
                  <small>Phone</small>
                  <strong>{app.phone || '—'}</strong>
                </div>
                <div>
                  <small>Email ID</small>
                  <strong>{app.email || '—'}</strong>
                </div>
                <div>
                  <small>DOB / Age</small>
                  <strong>
                    {app.dob || '—'} ({app.age || '—'} yrs)
                  </strong>
                </div>
                <div>
                  <small>Aadhaar Number &amp; Document</small>
                  <strong>{app.aadhaarNumber || 'Not entered'}</strong>
                  {app.aadhaarUrl ? (
                    <a
                      href={app.aadhaarUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="aadhaar-doc-link"
                      style={{ marginTop: '0.2rem' }}
                    >
                      <FileText size={14} /> Open Aadhaar <ExternalLink size={12} />
                    </a>
                  ) : (
                    <span> —</span>
                  )}
                </div>
              </div>
            </div>

            <div className="detail-table-grid">
              <div>
                <small>1. Address</small>
                <p>{app.address || '—'}</p>
              </div>
              <div>
                <small>2. Father&apos;s / Mother&apos;s / Husband&apos;s / Other Name</small>
                <p>
                  {app.declaration?.relationType || ''} {app.guardianName || '—'}
                </p>
              </div>
              <div>
                <small>3. Education &amp; Occupation</small>
                <p>
                  {app.education || '—'} • {app.occupation || '—'}
                </p>
              </div>
              <div>
                <small>5. Family Consent</small>
                <p>
                  {app.familyConsent?.name || '—'} ({app.familyConsent?.relation || '—'}) —{' '}
                  {app.familyConsent?.confirmed ? 'Confirmed' : 'Pending'}
                </p>
              </div>
              <div>
                <small>6. Details of Children</small>
                {app.children?.length > 0 ? (
                  <ul className="detail-children-list">
                    {app.children.map((c, i) => (
                      <li key={i}>
                        {c.name} | {c.education} | {c.occupation}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>None listed</p>
                )}
              </div>
              <div>
                <small>7. Emergency Contact</small>
                <p>
                  {app.emergencyContact?.name || '—'} — {app.emergencyContact?.phone || '—'}
                </p>
              </div>
              <div>
                <small>8. Health / Illness Details</small>
                <p>
                  Blood Group: <strong>{app.health?.bloodGroup || '—'}</strong> • Diabetes:{' '}
                  <strong>{app.health?.diabetes || '—'}</strong> • High BP / Vision:{' '}
                  <strong>{app.health?.bpOrVision || '—'}</strong>
                </p>
              </div>
              <div>
                <small>9. Surgical History</small>
                <p>
                  {app.health?.surgeryUndergone || '—'}
                  {app.health?.surgeryDetails ? ` — ${app.health.surgeryDetails}` : ''}
                </p>
              </div>
              <div>
                <small>10. Purpose, Past Padayatras &amp; Source</small>
                <p>
                  Past Padayatras:{' '}
                  <strong>
                    {getPadayatriSeniority(app.pastPadayatraCount).count} (
                    {getPadayatriSeniority(app.pastPadayatraCount).shortLabel})
                  </strong>
                  {' • '}Heard Via: <strong>{app.heardAboutUs || '—'}</strong>
                </p>
                <p>{app.purpose || '—'}</p>
              </div>
              <div>
                <small>11. Recommendation of Senior Padayatris / Devotees</small>
                <p>
                  {app.recommendation?.name || '—'}{' '}
                  {app.recommendation?.note ? `(${app.recommendation.note})` : ''}
                </p>
              </div>
              <div>
                <small>Consent &amp; Self-Declaration Sign-Off</small>
                <p>
                  Declaration Letter:{' '}
                  <strong>{app.declaration?.acknowledged ? 'Acknowledged' : 'No'}</strong> (
                  {app.declaration?.declarationDate || '—'}) • Signed:{' '}
                  <strong>{app.selfDeclarationSignOff?.signature || '—'}</strong> at{' '}
                  {app.selfDeclarationSignOff?.place || '—'} on{' '}
                  {app.selfDeclarationSignOff?.date || '—'}
                </p>
              </div>
              <div>
                <small>Payment Details</small>
                <p>
                  <span
                    className={`payment-status-pill status-${String(initialPaymentStatus)
                      .toLowerCase()
                      .replace(/\s+/g, '-')}`}
                  >
                    {initialPaymentStatus}
                  </span>
                  {Number(app.paymentAmount) > 0 && (
                    <>
                      {' • '}
                      <strong>{formatInrAmount(app.paymentAmount)}</strong>
                    </>
                  )}
                  {app.paymentVerified && ' • Verified via Razorpay'}
                  {!app.paymentVerified && app.paymentSource === 'Manual / Office' && ' • Manual / Office'}
                  {app.paymentMethod && ` • ${app.paymentMethod}`}
                </p>
                {(app.razorpayPaymentId || app.razorpayOrderId || app.paymentFailureReason || app.paymentNote) && (
                  <p style={{ marginTop: '0.25rem', fontSize: '0.82rem', opacity: 0.9 }}>
                    {app.razorpayPaymentId && (
                      <>
                        Payment ID: <strong className="cell-mono">{app.razorpayPaymentId}</strong>
                        {' • '}
                      </>
                    )}
                    {app.razorpayOrderId && (
                      <>
                        Order ID: <strong className="cell-mono">{app.razorpayOrderId}</strong>
                        {' • '}
                      </>
                    )}
                    {app.paymentFailureReason && (
                      <span style={{ color: '#9f1239' }}>
                        Failure: {app.paymentFailureReason}
                      </span>
                    )}
                    {app.paymentNote && <>Note: {app.paymentNote}</>}
                  </p>
                )}
              </div>
            </div>

            <div className="office-use-box">
              <h5>For Office Use Only</h5>
              <div className="form-grid-2">
                <label className="field-group">
                  <span>Candidate Permission Status</span>
                  <select
                    value={officeStatus}
                    onChange={(e) => setOfficeStatus(e.target.value)}
                  >
                    <option value="Pending">Pending Review</option>
                    <option value="Permitted">Permitted to Participate</option>
                    <option value="Not Permitted">Not Permitted</option>
                  </select>
                </label>
                <label className="field-group">
                  <span>Reasons / Office Notes</span>
                  <input
                    type="text"
                    value={officeReasons}
                    onChange={(e) => setOfficeReasons(e.target.value)}
                    placeholder="Optional reasons or committee notes"
                  />
                </label>
                <label className="field-group">
                  <span>Payment Status</span>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value)}
                  >
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="Failed">Failed</option>
                    <option value="Waived">Waived</option>
                    <option value="Refunded">Refunded</option>
                    <option value="Not Required">Not Required</option>
                  </select>
                </label>
                <label className="field-group">
                  <span>Amount (₹ INR)</span>
                  <input
                    type="number"
                    min="0"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="e.g., 500"
                  />
                </label>
                <label className="field-group">
                  <span>Payment ID / Receipt / UTR</span>
                  <input
                    type="text"
                    value={manualPaymentRef}
                    onChange={(e) => setManualPaymentRef(e.target.value)}
                    placeholder="Auto-filled by Razorpay or enter cash/UTR ref"
                  />
                </label>
                <label className="field-group">
                  <span>Payment Notes</span>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="e.g., Paid cash at office / UPI verified"
                  />
                </label>
              </div>
              <div className="office-save-row">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleSaveOfficeReview}
                  disabled={savingReview}
                >
                  {savingReview ? 'Saving...' : 'Save Office Decision'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Admin Edit Application Form Mode */
          <form className="detail-scroll-body" onSubmit={handleSaveFullApplication}>
            <div className="form-section-block">
              <h5>Personal &amp; Documents</h5>
              <div className="form-grid-2">
                <label className="field-group">
                  <span>Full Name</span>
                  <input
                    type="text"
                    value={draft.fullName}
                    onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Gender</span>
                  <select
                    value={draft.gender}
                    onChange={(e) => setDraft({ ...draft, gender: e.target.value })}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </label>
                <label className="field-group">
                  <span>Phone Number</span>
                  <input
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Email ID</span>
                  <input
                    type="email"
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Date of Birth</span>
                  <input
                    type="date"
                    value={draft.dob}
                    onChange={(e) => setDraft({ ...draft, dob: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Age</span>
                  <input
                    type="number"
                    value={draft.age}
                    onChange={(e) => setDraft({ ...draft, age: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Aadhaar Number</span>
                  <input
                    type="text"
                    value={draft.aadhaarNumber}
                    onChange={(e) =>
                      setDraft({ ...draft, aadhaarNumber: formatAadhaarInput(e.target.value) })
                    }
                  />
                </label>
                <div className="field-row-split">
                  <label className="field-group">
                    <span>Relation</span>
                    <select
                      value={draft.relationType}
                      onChange={(e) => setDraft({ ...draft, relationType: e.target.value })}
                    >
                      <option value="S/o">S/o</option>
                      <option value="D/o">D/o</option>
                      <option value="W/o">W/o</option>
                      <option value="C/o">C/o</option>
                    </select>
                  </label>
                  <label className="field-group">
                    <span>Father / Mother / Husband / Other Name</span>
                    <input
                      type="text"
                      value={draft.guardianName}
                      onChange={(e) => setDraft({ ...draft, guardianName: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              <label className="field-group">
                <span>Residential Address</span>
                <textarea
                  rows={2}
                  value={draft.address}
                  onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                />
              </label>

              <div className="form-grid-2">
                <div className="photo-action-row">
                  <label className="upload-trigger">
                    <Upload size={15} />
                    <span>
                      {newPhotoFile
                        ? newPhotoFile.name
                        : app.photoUrl
                          ? 'Replace Photo (Optional)'
                          : 'Upload Photo (Optional)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setNewPhotoFile(e.target.files?.[0] || null)}
                      hidden
                    />
                  </label>
                  <button
                    type="button"
                    className="upload-trigger"
                    onClick={() => setShowAdminCamera(true)}
                  >
                    <Camera size={15} />
                    <span>Capture Photo</span>
                  </button>
                </div>

                <label className="upload-trigger">
                  <FileText size={15} />
                  <span>
                    {newAadhaarFile
                      ? newAadhaarFile.name
                      : app.aadhaarUrl
                        ? 'Replace Aadhaar Image/PDF'
                        : 'Upload Aadhaar Image/PDF'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setNewAadhaarFile(e.target.files?.[0] || null)}
                    hidden
                  />
                </label>
              </div>
            </div>

            <div className="form-section-block">
              <h5>Education, Family &amp; Emergency</h5>
              <div className="form-grid-2">
                <label className="field-group">
                  <span>Education</span>
                  <input
                    type="text"
                    value={draft.education}
                    onChange={(e) => setDraft({ ...draft, education: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Occupation</span>
                  <input
                    type="text"
                    value={draft.occupation}
                    onChange={(e) => setDraft({ ...draft, occupation: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Family Consent Member Name</span>
                  <input
                    type="text"
                    value={draft.familyConsentName}
                    onChange={(e) =>
                      setDraft({ ...draft, familyConsentName: e.target.value })
                    }
                  />
                </label>
                <label className="field-group">
                  <span>Family Relationship</span>
                  <select
                    value={draft.familyConsentRelation}
                    onChange={(e) =>
                      setDraft({ ...draft, familyConsentRelation: e.target.value })
                    }
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Husband">Husband</option>
                    <option value="Wife">Wife</option>
                    <option value="Sister">Sister</option>
                    <option value="Brother">Brother</option>
                    <option value="Grandfather">Grandfather</option>
                    <option value="Grandmother">Grandmother</option>
                  </select>
                </label>
                <label className="field-group">
                  <span>Emergency Contact Name</span>
                  <input
                    type="text"
                    value={draft.emergencyName}
                    onChange={(e) => setDraft({ ...draft, emergencyName: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Emergency Contact Phone</span>
                  <input
                    type="tel"
                    value={draft.emergencyPhone}
                    onChange={(e) => setDraft({ ...draft, emergencyPhone: e.target.value })}
                  />
                </label>
              </div>

              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={draft.familyConsentConfirmed}
                  onChange={(e) =>
                    setDraft({ ...draft, familyConsentConfirmed: e.target.checked })
                  }
                />
                <span>Family consent confirmed</span>
              </label>

              <div className="section-row-between">
                <span className="upload-label">Children Details</span>
                <button type="button" className="btn btn-outline btn-sm" onClick={addChildRow}>
                  <Plus size={14} /> Add Child
                </button>
              </div>
              {draft.children.map((child, idx) => (
                <div key={idx} className="child-row">
                  <input
                    type="text"
                    placeholder="Child Name"
                    value={child.name || ''}
                    onChange={(e) => updateChildRow(idx, 'name', e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Education"
                    value={child.education || ''}
                    onChange={(e) => updateChildRow(idx, 'education', e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Occupation"
                    value={child.occupation || ''}
                    onChange={(e) => updateChildRow(idx, 'occupation', e.target.value)}
                  />
                  <button
                    type="button"
                    className="icon-remove-btn"
                    onClick={() => removeChildRow(idx)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="form-section-block">
              <h5>Health, Past Yatras &amp; Purpose</h5>
              <div className="form-grid-3">
                <label className="field-group">
                  <span>Blood Group</span>
                  <select
                    value={draft.bloodGroup}
                    onChange={(e) => setDraft({ ...draft, bloodGroup: e.target.value })}
                  >
                    {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-group">
                  <span>Diabetes</span>
                  <select
                    value={draft.diabetes}
                    onChange={(e) => setDraft({ ...draft, diabetes: e.target.value })}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </label>
                <label className="field-group">
                  <span>High BP / Vision</span>
                  <select
                    value={draft.bpOrVision}
                    onChange={(e) => setDraft({ ...draft, bpOrVision: e.target.value })}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field-group">
                  <span>Past Surgery?</span>
                  <select
                    value={draft.surgeryUndergone}
                    onChange={(e) => setDraft({ ...draft, surgeryUndergone: e.target.value })}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </label>
                <label className="field-group">
                  <span>Surgery Details</span>
                  <input
                    type="text"
                    value={draft.surgeryDetails}
                    onChange={(e) => setDraft({ ...draft, surgeryDetails: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Past Padayatras (under Sriranga Pavana Samiti)</span>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={draft.pastPadayatraCount}
                    onChange={(e) =>
                      setDraft({ ...draft, pastPadayatraCount: e.target.value })
                    }
                  />
                </label>
                <label className="field-group">
                  <span>Heard Via</span>
                  <select
                    value={
                      HEARD_OPTIONS.includes(draft.heardAboutUs)
                        ? draft.heardAboutUs
                        : draft.heardAboutUs
                          ? 'Other'
                          : ''
                    }
                    onChange={(e) => setDraft({ ...draft, heardAboutUs: e.target.value })}
                  >
                    <option value="">Select source</option>
                    {HEARD_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="field-group">
                <span>Purpose of Padayatra</span>
                <textarea
                  rows={2}
                  value={draft.purpose}
                  onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
                />
              </label>

              <div className="form-grid-2">
                <label className="field-group">
                  <span>Recommending Senior Padayatri</span>
                  <input
                    type="text"
                    value={draft.recommenderName}
                    onChange={(e) => setDraft({ ...draft, recommenderName: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Reference Note</span>
                  <input
                    type="text"
                    value={draft.recommenderNote}
                    onChange={(e) => setDraft({ ...draft, recommenderNote: e.target.value })}
                  />
                </label>
              </div>
            </div>

            <div className="form-section-block">
              <h5>Declaration, Sign-Off &amp; Office Status</h5>
              <div className="form-grid-3">
                <label className="field-group">
                  <span>Place</span>
                  <input
                    type="text"
                    value={draft.signPlace}
                    onChange={(e) => setDraft({ ...draft, signPlace: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Sign Date</span>
                  <input
                    type="date"
                    value={draft.signDate}
                    onChange={(e) => setDraft({ ...draft, signDate: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span>Digital Signature</span>
                  <input
                    type="text"
                    value={draft.digitalSignature}
                    onChange={(e) =>
                      setDraft({ ...draft, digitalSignature: e.target.value })
                    }
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={draft.declarationAcknowledged}
                    onChange={(e) =>
                      setDraft({ ...draft, declarationAcknowledged: e.target.checked })
                    }
                  />
                  <span>Declaration Letter Acknowledged</span>
                </label>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={draft.finalAgreed}
                    onChange={(e) => setDraft({ ...draft, finalAgreed: e.target.checked })}
                  />
                  <span>Rules &amp; Self-Declaration Agreed</span>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field-group">
                  <span>Office Permission Status</span>
                  <select
                    value={officeStatus}
                    onChange={(e) => setOfficeStatus(e.target.value)}
                  >
                    <option value="Pending">Pending Review</option>
                    <option value="Permitted">Permitted to Participate</option>
                    <option value="Not Permitted">Not Permitted</option>
                  </select>
                </label>
                <label className="field-group">
                  <span>Reasons / Office Notes</span>
                  <input
                    type="text"
                    value={officeReasons}
                    onChange={(e) => setOfficeReasons(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="reg-modal-footer">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingApp}>
                <Save size={15} /> {savingApp ? 'Saving Updates...' : 'Save Application'}
              </button>
            </div>
          </form>
        )}
      </div>

      {showAdminCamera && (
        <CameraCaptureModal
          lang="en"
          onClose={() => setShowAdminCamera(false)}
          onCapture={(file) => {
            setNewPhotoFile(file);
            setShowAdminCamera(false);
          }}
        />
      )}
    </div>
  );
}
