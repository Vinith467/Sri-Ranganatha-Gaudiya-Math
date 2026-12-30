import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  ArrowLeft,
  Award,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock3,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Languages,
  Lock,
  LogOut,
  Mail,
  Navigation,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  Table,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import { uploadToCloudinary } from '../lib/cloudinary';
import { getPadayatriSeniority } from '../lib/padayatraHelpers';
import { formatInrAmount } from '../lib/razorpay';
import { translateEnglishToKannada } from '../lib/translate';
import {
  createMathEvent,
  deleteMathEvent,
  fetchAllFestivals,
  fetchAllMathEvents,
  fetchEventApplications,
  fetchEventSponsors,
  updateMathEvent,
} from '../services/eventService';
import { AdminApplicationDetailModal } from './AdminApplicationDetailModal';
import { AdminEventSponsorsPanel } from './AdminEventSponsorsPanel';
import { AdminFestivalsPanel } from './AdminFestivalsPanel';
import { AdminRouteMapPanel } from './AdminRouteMapPanel';
import { EventRegistrationPage } from './EventRegistrationPage';
import { TilakEmblem } from './SacredMotifs';

function isPdfDocument(app) {
  return (
    app?.aadhaarFormat?.toLowerCase() === 'pdf' ||
    app?.aadhaarOriginalName?.toLowerCase().endsWith('.pdf') ||
    app?.aadhaarUrl?.toLowerCase().includes('.pdf')
  );
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getAppPaymentStatus(app) {
  if (app?.paymentStatus) return app.paymentStatus;
  return app?.paymentRequired ? 'Pending' : 'Not Required';
}

function getPaymentStatusSlug(status) {
  return String(status || 'not-required')
    .toLowerCase()
    .replace(/\s+/g, '-');
}

const EMPTY_EVENT_FORM = {
  title: '',
  titleKn: '',
  dateLabel: '',
  dateLabelKn: '',
  timeLabel: '',
  timeLabelKn: '',
  location: '',
  locationKn: '',
  description: '',
  descriptionKn: '',
  registrationOpen: true,
  paymentEnabled: false,
  registrationFee: '',
  paymentNote: '',
  paymentNoteKn: '',
  videoUrl: '',
};

const VALID_ADMIN_TABS = ['applications', 'sponsors', 'route', 'events', 'festivals'];
const ADMIN_EVENT_SESSION_KEY = 'srgm_admin_selected_event';

function getTabFromHash() {
  if (typeof window === 'undefined') return 'applications';
  const match = window.location.hash.match(/^#admin\/([a-z]+)/i);
  const tab = match?.[1]?.toLowerCase();
  return VALID_ADMIN_TABS.includes(tab) ? tab : 'applications';
}

function getSavedAdminEventId() {
  try {
    return sessionStorage.getItem(ADMIN_EVENT_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function AdminPortal({ onBackToSite, onEventsChanged, onFestivalsChanged }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(auth));
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState(() => getTabFromHash()); // 'applications' | 'sponsors' | 'events' | 'festivals'
  const [events, setEvents] = useState([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [festivals, setFestivals] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(() => getSavedAdminEventId());
  const [applications, setApplications] = useState([]);
  const [loadedEventId, setLoadedEventId] = useState('');
  const [sponsors, setSponsors] = useState([]);
  const [loadedSponsorsEventId, setLoadedSponsorsEventId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [sortOrder, setSortOrder] = useState('name-asc'); // 'name-asc' | 'name-desc' | 'newest'
  const appsTableWrapRef = useRef(null);

  const [viewingApp, setViewingApp] = useState(null);
  const [editingAppInForm, setEditingAppInForm] = useState(null);

  const [newEvent, setNewEvent] = useState(EMPTY_EVENT_FORM);
  const [editingEventId, setEditingEventId] = useState(null);
  const [existingImagePublicId, setExistingImagePublicId] = useState('');
  const [bannerFile, setBannerFile] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [videoUploadPct, setVideoUploadPct] = useState(null);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [autoTranslateEnabled, setAutoTranslateEnabled] = useState(true);
  const [translatingAll, setTranslatingAll] = useState(false);
  const [adminNotice, setAdminNotice] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const nextHash = activeTab === 'applications' ? '#admin' : `#admin/${activeTab}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [activeTab]);

  useEffect(() => {
    try {
      if (selectedEventId) {
        sessionStorage.setItem(ADMIN_EVENT_SESSION_KEY, selectedEventId);
      }
    } catch {
      // Ignore private browsing storage limits
    }
  }, [selectedEventId]);

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const loadEventsList = async () => {
    try {
      const list = await fetchAllMathEvents();
      setEvents(list);
      if (list.length > 0 && !list.some((e) => e.id === selectedEventId)) {
        setSelectedEventId(list[0].id);
      }
      onEventsChanged?.(list);
    } catch (err) {
      console.error('Failed to fetch events:', err);
    }
  };

  const loadFestivalsList = async () => {
    try {
      const list = await fetchAllFestivals();
      setFestivals(list);
      onFestivalsChanged?.(list);
    } catch (err) {
      console.error('Failed to fetch festivals:', err);
    }
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchAllMathEvents()
      .then((list) => {
        if (!active) return;
        setEvents(list);
        setEventsLoaded(true);
        if (list.length > 0) {
          setSelectedEventId((prev) =>
            prev && list.some((e) => e.id === prev) ? prev : list[0].id
          );
        }
        onEventsChanged?.(list);
      })
      .catch((err) => {
        if (active) setEventsLoaded(true);
        console.error('Failed to fetch events:', err);
      });
    fetchAllFestivals()
      .then((list) => {
        if (!active) return;
        setFestivals(list);
        onFestivalsChanged?.(list);
      })
      .catch((err) => {
        console.error('Failed to fetch festivals:', err);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!user || !selectedEventId) return;
    let active = true;
    fetchEventApplications(selectedEventId)
      .then((rows) => {
        if (active) {
          setApplications(rows);
          setLoadedEventId(selectedEventId);
        }
      })
      .catch((err) => {
        console.error('Error loading applications:', err);
        if (active) {
          setAdminNotice(
            err?.code === 'permission-denied'
              ? 'Permission denied by Firestore Rules. Please ensure your updated firestore.rules are published and your email is listed in isAdmin().'
              : err?.message || 'Unable to load applications.'
          );
          setLoadedEventId(selectedEventId);
        }
      });
    fetchEventSponsors(selectedEventId)
      .then((rows) => {
        if (active) {
          setSponsors(rows);
          setLoadedSponsorsEventId(selectedEventId);
        }
      })
      .catch((err) => {
        console.error('Error loading sponsors:', err);
        if (active) {
          setSponsors([]);
          setLoadedSponsorsEventId(selectedEventId);
          if (err?.code === 'permission-denied') {
            setAdminNotice(
              'Permission denied for Sponsors by Firestore Rules. Please ensure your updated firestore.rules (with match /sponsors/{sponsorId}) are published.'
            );
          }
        }
      });
    return () => {
      active = false;
    };
  }, [user, selectedEventId]);

  const loadingApps = Boolean(user && selectedEventId && loadedEventId !== selectedEventId);
  const loadingSponsors = Boolean(
    user && selectedEventId && loadedSponsorsEventId !== selectedEventId
  );

  const stats = useMemo(() => {
    const pending = applications.filter(
      (a) => (a.officeStatus || 'Pending') === 'Pending'
    ).length;
    const permitted = applications.filter((a) => a.officeStatus === 'Permitted').length;
    const paidApps = applications.filter((a) => getAppPaymentStatus(a) === 'Paid');
    const collectedAmount = paidApps.reduce(
      (sum, a) => sum + (Number(a.paymentAmount) || 0),
      0
    );
    return {
      totalEvents: events.length,
      totalApps: applications.length,
      pending,
      permitted,
      paidCount: paidApps.length,
      collectedAmount,
    };
  }, [events.length, applications]);

  const filteredApplications = useMemo(() => {
    if (!user || !selectedEventId) return [];
    const q = searchTerm.trim().toLowerCase();
    const compactQ = q.replace(/\s+/g, '');

    const filtered = applications.filter((a) => {
      const currentStatus = a.officeStatus || 'Pending';
      const currentPayment = getAppPaymentStatus(a);
      if (statusFilter !== 'All' && currentStatus !== statusFilter) return false;
      if (paymentFilter !== 'All' && currentPayment !== paymentFilter) return false;
      if (!q) return true;
      const seniority = getPadayatriSeniority(a.pastPadayatraCount);
      return [
        a.fullName,
        a.phone,
        a.email,
        a.applicationNo,
        a.aadhaarNumber,
        a.heardAboutUs,
        seniority.shortLabel,
        currentStatus,
        currentPayment,
        a.razorpayPaymentId,
        a.razorpayOrderId,
        a.paymentNote,
      ]
        .filter(Boolean)
        .some((val) => {
          const text = String(val).toLowerCase();
          if (text.includes(q)) return true;
          if (compactQ && text.replace(/\s+/g, '').includes(compactQ)) return true;
          return false;
        });
    });

    if (sortOrder === 'newest') return filtered;

    return [...filtered].sort((a, b) => {
      const nameA = String(a.fullName || '').trim();
      const nameB = String(b.fullName || '').trim();
      if (!nameA && !nameB) return 0;
      if (!nameA) return 1;
      if (!nameB) return -1;
      const cmp = nameA.localeCompare(nameB, 'en', { sensitivity: 'base' });
      return sortOrder === 'name-desc' ? -cmp : cmp;
    });
  }, [applications, searchTerm, statusFilter, paymentFilter, sortOrder, user, selectedEventId]);

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!auth) {
      setAuthError('Firebase Auth is not configured.');
      return;
    }
    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
    } catch (err) {
      setAuthError(
        err?.message ||
          'Login failed. Please verify your admin email and password in Firebase Authentication.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    if (!auth) {
      setAuthError('Firebase Auth is not configured.');
      return;
    }
    setSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(err?.message || 'Google Sign-In failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    if (auth) await signOut(auth);
  };

  const startEditEvent = (evt) => {
    setEditingEventId(evt.id);
    setExistingImagePublicId(evt.imagePublicId || '');
    setBannerFile(null);
    setVideoFile(null);
    setNewEvent({
      title: evt.title || '',
      titleKn: evt.titleKn || '',
      dateLabel: evt.dateLabel || '',
      dateLabelKn: evt.dateLabelKn || '',
      timeLabel: evt.timeLabel || '',
      timeLabelKn: evt.timeLabelKn || '',
      location: evt.location || '',
      locationKn: evt.locationKn || '',
      description: evt.description || '',
      descriptionKn: evt.descriptionKn || '',
      registrationOpen: evt.registrationOpen !== false,
      paymentEnabled: Boolean(evt.paymentEnabled),
      registrationFee:
        evt.registrationFee !== undefined && evt.registrationFee !== null && Number(evt.registrationFee) > 0
          ? String(evt.registrationFee)
          : '',
      paymentNote: evt.paymentNote || '',
      paymentNoteKn: evt.paymentNoteKn || '',
      videoUrl: evt.videoUrl || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditEvent = () => {
    setEditingEventId(null);
    setExistingImagePublicId('');
    setBannerFile(null);
    setVideoFile(null);
    setNewEvent(EMPTY_EVENT_FORM);
  };

  const handleAutoTranslateField = async (enValue, knKey) => {
    if (!autoTranslateEnabled || !enValue.trim() || newEvent[knKey]?.trim()) return;
    try {
      const translated = await translateEnglishToKannada(enValue);
      if (translated) {
        setNewEvent((prev) => (prev[knKey]?.trim() ? prev : { ...prev, [knKey]: translated }));
      }
    } catch {
      // Silently ignore on blur; user can click Translate All or type manually
    }
  };

  const handleTranslateAllToKannada = async () => {
    setAdminNotice('');
    setTranslatingAll(true);
    try {
      const pairs = [
        ['title', 'titleKn'],
        ['dateLabel', 'dateLabelKn'],
        ['timeLabel', 'timeLabelKn'],
        ['location', 'locationKn'],
        ['description', 'descriptionKn'],
        ['paymentNote', 'paymentNoteKn'],
      ];

      const results = await Promise.all(
        pairs.map(async ([enKey, knKey]) => {
          const val = newEvent[enKey]?.trim();
          if (!val) return [knKey, newEvent[knKey] || ''];
          const knVal = await translateEnglishToKannada(val);
          return [knKey, knVal || newEvent[knKey] || ''];
        })
      );

      setNewEvent((prev) => {
        const next = { ...prev };
        for (const [knKey, val] of results) {
          next[knKey] = val;
        }
        return next;
      });
      setAdminNotice('Kannada translations filled! Review and click Save / Publish.');
    } catch (err) {
      setAdminNotice(err?.message || 'Auto-translation failed.');
    } finally {
      setTranslatingAll(false);
    }
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setAdminNotice('');
    setCreatingEvent(true);
    try {
      const feeNum = newEvent.paymentEnabled
        ? Math.max(0, Number(newEvent.registrationFee) || 0)
        : 0;
      if (newEvent.paymentEnabled && feeNum <= 0) {
        setAdminNotice('Please enter a valid registration fee (₹) greater than 0, or turn off Online Payment.');
        setCreatingEvent(false);
        return;
      }

      const payloadToSave = {
        ...newEvent,
        paymentEnabled: Boolean(newEvent.paymentEnabled),
        registrationFee: feeNum,
        paymentNote: newEvent.paymentEnabled ? String(newEvent.paymentNote || '').trim() : '',
        paymentNoteKn: newEvent.paymentEnabled ? String(newEvent.paymentNoteKn || '').trim() : '',
      };

      if (autoTranslateEnabled) {
        const pairs = [
          ['title', 'titleKn'],
          ['dateLabel', 'dateLabelKn'],
          ['timeLabel', 'timeLabelKn'],
          ['location', 'locationKn'],
          ['description', 'descriptionKn'],
          ['paymentNote', 'paymentNoteKn'],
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
        existingImagePublicId || 'sri-ranganatha-gaudiya-math/event-banner';
      if (bannerFile) {
        const uploaded = await uploadToCloudinary(
          bannerFile,
          'sri-ranganatha-gaudiya-math/events'
        );
        imagePublicId = uploaded.secure_url;
      }

      let videoUrl = String(newEvent.videoUrl || '').trim();
      if (videoFile) {
        setVideoUploadPct(0);
        const uploadedVideo = await uploadToCloudinary(
          videoFile,
          'sri-ranganatha-gaudiya-math/event-videos',
          {
            onProgress: (pct) => setVideoUploadPct(pct),
          }
        );
        videoUrl = uploadedVideo.secure_url;
      }

      payloadToSave.videoUrl = videoUrl;

      if (editingEventId) {
        await updateMathEvent(editingEventId, {
          ...payloadToSave,
          imagePublicId,
        });
        await loadEventsList();
        cancelEditEvent();
        setAdminNotice('Event changes saved and updated on the website!');
      } else {
        const createdId = await createMathEvent({
          ...payloadToSave,
          imagePublicId,
        });
        cancelEditEvent();
        await loadEventsList();
        setSelectedEventId(createdId);
        setAdminNotice('Event created and published to the website!');
      }
    } catch (err) {
      setAdminNotice(err?.message || 'Could not save event.');
    } finally {
      setVideoUploadPct(null);
      setCreatingEvent(false);
    }
  };

  const handleToggleEventOpen = async (evt) => {
    try {
      await updateMathEvent(evt.id, { registrationOpen: evt.registrationOpen === false });
      await loadEventsList();
    } catch (err) {
      setAdminNotice(err?.message || 'Failed to update event status.');
    }
  };

  const handleDeleteEvent = async (evt) => {
    if (!window.confirm(`Delete event "${evt.title}"?`)) return;
    try {
      await deleteMathEvent(evt.id);
      await loadEventsList();
    } catch (err) {
      setAdminNotice(err?.message || 'Failed to delete event.');
    }
  };

  const openApplicationDetail = (app) => {
    setViewingApp(app);
  };

  const handleApplicationUpdated = (updatedApp) => {
    setApplications((prev) =>
      prev.map((a) => (a.id === updatedApp.id ? updatedApp : a))
    );
    setViewingApp(updatedApp);
    setAdminNotice('Application details updated!');
  };

  const handleSponsorsUpdated = (eventId, updatedSponsors, topSponsors) => {
    if (eventId === selectedEventId) {
      setSponsors(updatedSponsors);
    }
    setEvents((prev) => {
      const next = prev.map((evt) =>
        evt.id === eventId ? { ...evt, topSponsors } : evt
      );
      onEventsChanged?.(next);
      return next;
    });
  };

  const handleRouteSaved = (eventId, routeFields) => {
    setEvents((prev) => {
      const next = prev.map((evt) =>
        evt.id === eventId ? { ...evt, ...routeFields } : evt
      );
      onEventsChanged?.(next);
      return next;
    });
  };

  const handleExportCsv = () => {
    const headers = [
      'Application No',
      'Name',
      'Phone Number',
      'Email ID',
      'Aadhaar Number',
      'Past Padayatras',
      'Seniority Level',
      'How They Found Us',
      'Gender',
      'Age',
      'DOB',
      'Guardian Name',
      'Address',
      'Blood Group',
      'Emergency Contact',
      'Emergency Phone',
      'Photo URL',
      'Aadhaar URL',
      'Payment Status',
      'Payment Amount (INR)',
      'Payment Verified',
      'Payment Source',
      'Payment Mode',
      'Razorpay Payment ID',
      'Razorpay Order ID',
      'Payment Note',
      'Office Status',
      'Office Reasons',
    ];

    const rows = filteredApplications.map((a) => {
      const seniority = getPadayatriSeniority(a.pastPadayatraCount);
      return [
        a.applicationNo || a.id,
        a.fullName,
        a.phone,
        a.email,
        a.aadhaarNumber || '',
        seniority.count,
        seniority.shortLabel,
        a.heardAboutUs || '',
        a.gender,
        a.age,
        a.dob,
        a.guardianName,
        a.address,
        a.health?.bloodGroup,
        a.emergencyContact?.name,
        a.emergencyContact?.phone,
        a.photoUrl,
        a.aadhaarUrl,
        getAppPaymentStatus(a),
        a.paymentAmount ?? '',
        a.paymentVerified ? 'Yes' : 'No',
        a.paymentSource || '',
        a.paymentMethod || '',
        a.razorpayPaymentId || '',
        a.razorpayOrderId || '',
        a.paymentNote || a.paymentFailureReason || '',
        a.officeStatus || 'Pending',
        a.officeReasons || '',
      ];
    });

    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `event-applications-${selectedEventId || 'export'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (editingAppInForm) {
    const editingEventObj =
      events.find((evt) => evt.id === selectedEventId) || {
        id: selectedEventId,
        title: editingAppInForm.eventTitle || 'Padayatra Application',
      };
    return (
      <EventRegistrationPage
        event={editingEventObj}
        editingApplication={editingAppInForm}
        onBack={() => {
          setEditingAppInForm(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onApplicationSaved={(updatedApp) => {
          handleApplicationUpdated(updatedApp);
          setEditingAppInForm(null);
          setViewingApp(updatedApp);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div className="admin-portal-page">
      {/* Top Admin Navigation Shell */}
      <header className="admin-topbar">
        <div className="container admin-topbar-inner">
          <div className="admin-brand-group">
            <img
              src="/images/logo.png"
              alt="Sri Ranganatha Gaudiya Mutt"
              className="brand-logo-img brand-logo-sm"
            />
            <div>
              <span className="admin-brand-kicker">Sri Ranganatha Gaudiya Mutt</span>
              <h1>Events &amp; Applications Admin Portal</h1>
            </div>
          </div>

          <div className="admin-topbar-actions">
            {user && (
              <span className="admin-user-chip">
                <ShieldCheck size={14} />
                {user.email}
              </span>
            )}
            <button type="button" className="btn btn-outline btn-sm" onClick={onBackToSite}>
              <ArrowLeft size={15} /> Back to Website
            </button>
            {user && (
              <button type="button" className="btn btn-primary btn-sm" onClick={handleLogout}>
                <LogOut size={15} /> Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="admin-portal-main">
        {!isFirebaseConfigured ? (
          <div className="container">
            <div className="form-alert-error">
              Firebase is not configured in `.env.local`. Please add your Firebase keys first.
            </div>
          </div>
        ) : authLoading ? (
          <div className="admin-auth-stage">
            <div className="admin-loading-card">
              <TilakEmblem size={42} className="brand-emblem" />
              <p>Verifying admin session...</p>
            </div>
          </div>
        ) : !user ? (
          /* Redesigned Split Auth Experience */
          <div className="admin-auth-stage">
            <div className="admin-auth-split-card">
              <aside className="admin-auth-aside">
                <div className="auth-aside-badge">
                  <TilakEmblem size={36} />
                  <span>Sriranga Pavana Padayatra Samiti</span>
                </div>

                <h2>Sacred Seva &amp; Event Administration</h2>
                <p className="auth-aside-lead">
                  Manage Mutt events, review devotee consent declarations, and inspect Padayatra
                  applications in a unified workspace.
                </p>

                <ul className="auth-feature-list">
                  <li>
                    <CalendarPlus size={18} />
                    <div>
                      <strong>Create &amp; Publish Events</strong>
                      <span>Add bilingual English &amp; Kannada events with Cloudinary banners</span>
                    </div>
                  </li>
                  <li>
                    <FileSpreadsheet size={18} />
                    <div>
                      <strong>Excel-Style Applicant Sheet</strong>
                      <span>View Name, Phone, Photo, Aadhaar &amp; Email in a filterable grid</span>
                    </div>
                  </li>
                  <li>
                    <ClipboardList size={18} />
                    <div>
                      <strong>Office Review &amp; Print</strong>
                      <span>Inspect full application forms and record Permitted / Not Permitted decisions</span>
                    </div>
                  </li>
                </ul>
              </aside>

              <section className="admin-auth-form-pane">
                <div className="auth-form-head">
                  <span className="reg-step-pill">Authorized Access Only</span>
                  <h3>Admin Sign In</h3>
                  <p>Sign in with your registered Firebase Admin credentials.</p>
                </div>

                {authError && <div className="form-alert-error">{authError}</div>}

                <form className="auth-form-fields" onSubmit={handleEmailLogin}>
                  <label className="field-group">
                    <span>Admin Email</span>
                    <div className="input-with-icon">
                      <Mail size={16} className="input-icon-left" />
                      <input
                        type="email"
                        required
                        placeholder="sriranganathagaudiyamath@gmail.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                      />
                    </div>
                  </label>

                  <label className="field-group">
                    <span>Password</span>
                    <div className="input-with-icon">
                      <Lock size={16} className="input-icon-left" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Enter your password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="password-eye-btn"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </label>

                  <button
                    type="submit"
                    className="btn btn-primary auth-submit-btn"
                    disabled={signingIn}
                  >
                    {signingIn ? 'Signing In...' : 'Sign In to Dashboard'}
                  </button>
                </form>

                <div className="auth-divider">
                  <span>or</span>
                </div>

                <button
                  type="button"
                  className="btn btn-outline google-signin-btn"
                  onClick={handleGoogleLogin}
                  disabled={signingIn}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  Continue with Google
                </button>
              </section>
            </div>
          </div>
        ) : (
          /* Signed-in Full-Width Admin Dashboard */
          <div className="container admin-dashboard-wrap">
            {/* KPI Summary Row */}
            <div className="admin-kpi-grid">
              <div className="kpi-card">
                <div className="kpi-icon">
                  <Calendar size={20} />
                </div>
                <div>
                  <span>Published Events</span>
                  <strong>{stats.totalEvents}</strong>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon">
                  <Users size={20} />
                </div>
                <div>
                  <span>Applications (Selected)</span>
                  <strong>{stats.totalApps}</strong>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon kpi-pending">
                  <Clock3 size={20} />
                </div>
                <div>
                  <span>Pending Review</span>
                  <strong>{stats.pending}</strong>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon kpi-permitted">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <span>Permitted</span>
                  <strong>{stats.permitted}</strong>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon kpi-paid">
                  <IndianRupee size={20} />
                </div>
                <div>
                  <span>Paid ({stats.paidCount})</span>
                  <strong>{formatInrAmount(stats.collectedAmount)}</strong>
                </div>
              </div>
            </div>

            {/* Workspace Tabs */}
            <div className="admin-tabs-bar">
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'applications' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('applications')}
              >
                <Table size={16} /> Applications Sheet (Excel View)
              </button>
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'sponsors' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('sponsors')}
              >
                <Award size={16} /> Sponsors (Excel View)
              </button>
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'route' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('route')}
              >
                <Navigation size={16} /> Route &amp; Live Map
              </button>
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'events' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('events')}
              >
                <CalendarPlus size={16} /> Create &amp; Manage Events
              </button>
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'festivals' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('festivals')}
              >
                <Sparkles size={16} /> Create &amp; Manage Festivals
              </button>
            </div>

            {adminNotice && (
              <div className="admin-notice-bar">
                <span>{adminNotice}</span>
                <button type="button" onClick={() => setAdminNotice('')}>
                  ×
                </button>
              </div>
            )}

            {activeTab === 'applications' && (
              <div className="admin-panel-card">
                <div className="excel-toolbar-stack">
                  <div className="excel-toolbar-row">
                    <label className="toolbar-select">
                      <span>Event:</span>
                      <select
                        value={selectedEventId}
                        onChange={(e) => setSelectedEventId(e.target.value)}
                      >
                        {events.length === 0 ? (
                          <option value="">No events created in Firestore yet</option>
                        ) : (
                          events.map((evt) => (
                            <option key={evt.id} value={evt.id}>
                              {evt.title}
                            </option>
                          ))
                        )}
                      </select>
                    </label>

                    <form
                      className="toolbar-search-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        appsTableWrapRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <div className="toolbar-search">
                        <Search size={15} />
                        <input
                          type="text"
                          placeholder="Search by name, phone, Aadhaar number, or email..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          aria-label="Search applications by name, phone, Aadhaar number, or email"
                        />
                        {searchTerm && (
                          <button
                            type="button"
                            className="toolbar-search-clear"
                            onClick={() => setSearchTerm('')}
                            aria-label="Clear search"
                            title="Clear search"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <button type="submit" className="btn btn-primary btn-sm toolbar-search-btn">
                        <Search size={14} /> Search
                      </button>
                    </form>

                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleExportCsv}
                      disabled={filteredApplications.length === 0}
                    >
                      <Download size={15} /> Export Excel (CSV)
                    </button>
                  </div>

                  <div className="excel-toolbar-subrow">
                    <div className="toolbar-status-pills">
                      {['All', 'Pending', 'Permitted', 'Not Permitted'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`filter-pill ${statusFilter === st ? 'is-active' : ''}`}
                          onClick={() => setStatusFilter(st)}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <div className="excel-toolbar-right">
                      <label className="toolbar-select">
                        <span>Payment:</span>
                        <select
                          value={paymentFilter}
                          onChange={(e) => setPaymentFilter(e.target.value)}
                          aria-label="Filter applications by payment status"
                        >
                          <option value="All">All Payments</option>
                          <option value="Paid">Paid</option>
                          <option value="Pending">Pending</option>
                          <option value="Failed">Failed</option>
                          <option value="Waived">Waived</option>
                          <option value="Refunded">Refunded</option>
                          <option value="Not Required">Not Required</option>
                        </select>
                      </label>
                      <label className="toolbar-select">
                        <span>Sort:</span>
                        <select
                          value={sortOrder}
                          onChange={(e) => setSortOrder(e.target.value)}
                          aria-label="Sort applications"
                        >
                          <option value="name-asc">Alphabetical (A → Z)</option>
                          <option value="name-desc">Alphabetical (Z → A)</option>
                          <option value="newest">Newest First</option>
                        </select>
                      </label>
                      <span className="excel-row-count">
                        Showing <strong>{filteredApplications.length}</strong> of{' '}
                        <strong>{applications.length}</strong> applications
                      </span>
                    </div>
                  </div>
                </div>

                {events.length === 0 ? (
                  <div className="empty-events-box">
                    <p>
                      No events exist in Firestore yet. Switch to{' '}
                      <strong>Create &amp; Manage Events</strong> to publish your first event!
                    </p>
                  </div>
                ) : loadingApps ? (
                  <p className="muted-hint" style={{ padding: '1rem' }}>
                    Loading submitted applications...
                  </p>
                ) : filteredApplications.length === 0 ? (
                  <div className="empty-events-box">
                    <p>No applications match this filter yet.</p>
                  </div>
                ) : (
                  <div className="excel-table-wrap" ref={appsTableWrapRef}>
                    <table className="excel-table">
                      <thead>
                        <tr>
                          <th className="col-ref"># / Ref</th>
                          <th>
                            <button
                              type="button"
                              className="table-sort-th-btn"
                              onClick={() =>
                                setSortOrder((prev) =>
                                  prev === 'name-asc' ? 'name-desc' : 'name-asc'
                                )
                              }
                              title="Toggle alphabetical sort"
                            >
                              Name{' '}
                              <span>
                                {sortOrder === 'name-asc'
                                  ? '↑ A–Z'
                                  : sortOrder === 'name-desc'
                                    ? '↓ Z–A'
                                    : ''}
                              </span>
                            </button>
                          </th>
                          <th>Phone</th>
                          <th className="col-center">Photo</th>
                          <th>Aadhaar</th>
                          <th>Email ID</th>
                          <th>Seniority</th>
                          <th>Heard Via</th>
                          <th>Payment</th>
                          <th>Status</th>
                          <th className="col-sticky-action">Application</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredApplications.map((app, index) => {
                          const seniority = getPadayatriSeniority(app.pastPadayatraCount);
                          return (
                            <tr key={app.id}>
                              <td className="col-ref">
                                <div className="cell-mono">
                                  <strong>{index + 1}</strong>
                                  <span className="sub-ref">
                                    {app.applicationNo || app.id.slice(0, 6)}
                                  </span>
                                </div>
                              </td>
                              <td className="cell-name cell-nowrap">{app.fullName}</td>
                              <td className="cell-nowrap">{app.phone}</td>
                              <td className="col-center">
                                {app.photoUrl ? (
                                  <a
                                    href={app.photoUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="table-photo-link"
                                    title="Open full photo"
                                  >
                                    <img
                                      src={app.photoUrl}
                                      alt={app.fullName}
                                      className="table-photo-thumb"
                                    />
                                  </a>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td>
                                <div className="aadhaar-cell">
                                  {app.aadhaarNumber && (
                                    <span className="aadhaar-num-mono">{app.aadhaarNumber}</span>
                                  )}
                                  {app.aadhaarUrl ? (
                                    isPdfDocument(app) ? (
                                      <a
                                        href={app.aadhaarUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="aadhaar-doc-link"
                                      >
                                        <FileText size={13} /> PDF <ExternalLink size={11} />
                                      </a>
                                    ) : (
                                      <a
                                        href={app.aadhaarUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="aadhaar-doc-link"
                                      >
                                        <img
                                          src={app.aadhaarUrl}
                                          alt="Aadhaar preview"
                                          className="table-photo-thumb"
                                        />
                                        <span>View</span>
                                      </a>
                                    )
                                  ) : (
                                    !app.aadhaarNumber && '—'
                                  )}
                                </div>
                              </td>
                              <td className="cell-nowrap">{app.email}</td>
                              <td className="cell-nowrap">
                                <div className="seniority-cell">
                                  <span className={`seniority-pill tier-${seniority.tier}`}>
                                    {seniority.shortLabel}
                                  </span>
                                  <span className="sub-ref">
                                    {seniority.count} past
                                  </span>
                                </div>
                              </td>
                              <td className="cell-source">{app.heardAboutUs || '—'}</td>
                              <td className="cell-nowrap">
                                {(() => {
                                  const pStatus = getAppPaymentStatus(app);
                                  const pSlug = getPaymentStatusSlug(pStatus);
                                  return (
                                    <div className="payment-cell">
                                      <span className={`payment-status-pill status-${pSlug}`}>
                                        {pStatus}
                                      </span>
                                      {Number(app.paymentAmount) > 0 && (
                                        <span className="sub-ref">
                                          {formatInrAmount(app.paymentAmount)}
                                          {app.paymentVerified ? ' • ✓' : ''}
                                        </span>
                                      )}
                                      {app.razorpayPaymentId && (
                                        <span
                                          className="sub-ref cell-mono"
                                          title={`Razorpay Payment ID: ${app.razorpayPaymentId}`}
                                        >
                                          {String(app.razorpayPaymentId).slice(0, 14)}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td className="cell-nowrap">
                                <span
                                  className={`office-pill status-${(app.officeStatus || 'pending')
                                    .toLowerCase()
                                    .replace(/\s+/g, '-')}`}
                                >
                                  {app.officeStatus || 'Pending'}
                                </span>
                              </td>
                              <td className="col-sticky-action">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm table-view-btn"
                                  title="View full application form"
                                  onClick={() => openApplicationDetail(app)}
                                >
                                  <Eye size={14} /> View Form
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'sponsors' && (
              <AdminEventSponsorsPanel
                events={events}
                selectedEventId={selectedEventId}
                onSelectEvent={setSelectedEventId}
                sponsors={sponsors}
                loadingSponsors={loadingSponsors}
                onSponsorsUpdated={handleSponsorsUpdated}
                onNotice={setAdminNotice}
              />
            )}

            {activeTab === 'route' && (
              <AdminRouteMapPanel
                events={events}
                loadingEvents={!eventsLoaded}
                selectedEventId={selectedEventId}
                onSelectEvent={setSelectedEventId}
                onRouteSaved={handleRouteSaved}
                onNotice={setAdminNotice}
              />
            )}

            {activeTab === 'festivals' && (
              <AdminFestivalsPanel
                festivals={festivals}
                onReloadFestivals={loadFestivalsList}
                onNotice={setAdminNotice}
              />
            )}

            {activeTab === 'events' && (
              <div className="admin-events-split">
                <form className="create-event-form" onSubmit={handleSaveEvent}>
                  <div className="section-row-between" style={{ flexWrap: 'wrap' }}>
                    <h4>
                      {editingEventId
                        ? `Edit Published Event: ${newEvent.title}`
                        : 'Create & Publish New Event'}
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
                      {editingEventId && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={cancelEditEvent}
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="form-grid-2">
                    <label className="field-group">
                      <span>Event Title (English) *</span>
                      <input
                        type="text"
                        required
                        value={newEvent.title}
                        onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                        onBlur={(e) => handleAutoTranslateField(e.target.value, 'titleKn')}
                      />
                    </label>
                    <label className="field-group">
                      <span>Event Title (ಕನ್ನಡ - Auto/Editable)</span>
                      <input
                        type="text"
                        value={newEvent.titleKn}
                        onChange={(e) => setNewEvent({ ...newEvent, titleKn: e.target.value })}
                      />
                    </label>

                    <label className="field-group">
                      <span>Date / Registration Window (EN) *</span>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Oct 1 – Nov 1"
                        value={newEvent.dateLabel}
                        onChange={(e) => setNewEvent({ ...newEvent, dateLabel: e.target.value })}
                        onBlur={(e) => handleAutoTranslateField(e.target.value, 'dateLabelKn')}
                      />
                    </label>
                    <label className="field-group">
                      <span>Date Label (ಕನ್ನಡ - Auto/Editable)</span>
                      <input
                        type="text"
                        value={newEvent.dateLabelKn}
                        onChange={(e) => setNewEvent({ ...newEvent, dateLabelKn: e.target.value })}
                      />
                    </label>

                    <label className="field-group">
                      <span>Time / Samiti Info (EN)</span>
                      <input
                        type="text"
                        placeholder="e.g., 6:00 AM – 8:00 PM"
                        value={newEvent.timeLabel}
                        onChange={(e) => setNewEvent({ ...newEvent, timeLabel: e.target.value })}
                        onBlur={(e) => handleAutoTranslateField(e.target.value, 'timeLabelKn')}
                      />
                    </label>
                    <label className="field-group">
                      <span>Time Label (ಕನ್ನಡ - Auto/Editable)</span>
                      <input
                        type="text"
                        value={newEvent.timeLabelKn}
                        onChange={(e) => setNewEvent({ ...newEvent, timeLabelKn: e.target.value })}
                      />
                    </label>

                    <label className="field-group">
                      <span>Location (EN)</span>
                      <input
                        type="text"
                        value={newEvent.location}
                        onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                        onBlur={(e) => handleAutoTranslateField(e.target.value, 'locationKn')}
                      />
                    </label>
                    <label className="field-group">
                      <span>Location (ಕನ್ನಡ - Auto/Editable)</span>
                      <input
                        type="text"
                        value={newEvent.locationKn}
                        onChange={(e) => setNewEvent({ ...newEvent, locationKn: e.target.value })}
                      />
                    </label>
                  </div>

                  <div className="form-grid-2">
                    <label className="field-group">
                      <span>Description (English) *</span>
                      <textarea
                        rows={2}
                        required
                        value={newEvent.description}
                        onChange={(e) =>
                          setNewEvent({ ...newEvent, description: e.target.value })
                        }
                        onBlur={(e) =>
                          handleAutoTranslateField(e.target.value, 'descriptionKn')
                        }
                      />
                    </label>
                    <label className="field-group">
                      <span>Description (ಕನ್ನಡ - Auto/Editable)</span>
                      <textarea
                        rows={2}
                        value={newEvent.descriptionKn}
                        onChange={(e) =>
                          setNewEvent({ ...newEvent, descriptionKn: e.target.value })
                        }
                      />
                    </label>
                  </div>

                  {/* Per-Event Online Payment Settings (Razorpay) */}
                  <div className="admin-payment-config-box">
                    <div className="admin-payment-config-head">
                      <label className="checkbox-inline">
                        <input
                          type="checkbox"
                          checked={Boolean(newEvent.paymentEnabled)}
                          onChange={(e) =>
                            setNewEvent({ ...newEvent, paymentEnabled: e.target.checked })
                          }
                        />
                        <span>
                          <CreditCard size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                          <strong>Enable Online Registration Fee (Razorpay)</strong>
                        </span>
                      </label>
                    </div>

                    {newEvent.paymentEnabled && (
                      <div className="form-grid-3" style={{ marginTop: '0.75rem' }}>
                        <label className="field-group">
                          <span>Registration Fee (₹ INR) *</span>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            required={Boolean(newEvent.paymentEnabled)}
                            placeholder="e.g., 500"
                            value={newEvent.registrationFee}
                            onChange={(e) =>
                              setNewEvent({ ...newEvent, registrationFee: e.target.value })
                            }
                          />
                        </label>
                        <label className="field-group">
                          <span>Fee Note (EN - Optional)</span>
                          <input
                            type="text"
                            placeholder="e.g., Covers prasadam & kit"
                            value={newEvent.paymentNote}
                            onChange={(e) =>
                              setNewEvent({ ...newEvent, paymentNote: e.target.value })
                            }
                            onBlur={(e) =>
                              handleAutoTranslateField(e.target.value, 'paymentNoteKn')
                            }
                          />
                        </label>
                        <label className="field-group">
                          <span>Fee Note (ಕನ್ನಡ - Auto/Editable)</span>
                          <input
                            type="text"
                            value={newEvent.paymentNoteKn}
                            onChange={(e) =>
                              setNewEvent({ ...newEvent, paymentNoteKn: e.target.value })
                            }
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Completed Event Video Upload / URL */}
                  <div className="admin-video-config-box">
                    <div className="admin-payment-config-head">
                      <span className="admin-video-title">
                        <Video size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                        <strong>Completed Event Video (Optional)</strong>
                      </span>
                      {(newEvent.videoUrl || videoFile) && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setVideoFile(null);
                            setNewEvent({ ...newEvent, videoUrl: '' });
                          }}
                        >
                          Remove Video
                        </button>
                      )}
                    </div>
                    <div className="admin-video-controls">
                      <label className="upload-trigger">
                        <Upload size={15} />
                        <span>
                          {videoFile
                            ? `${videoFile.name} (${Math.max(1, Math.round(videoFile.size / (1024 * 1024)))} MB)`
                            : newEvent.videoUrl
                              ? 'Replace Video File (MP4 / WebM)'
                              : 'Upload Video File (MP4 / WebM)'}
                        </span>
                        <input
                          type="file"
                          accept="video/*"
                          onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                          hidden
                        />
                      </label>
                      <input
                        type="url"
                        className="admin-video-url-input"
                        placeholder="Or paste YouTube / direct video URL (https://...)"
                        value={newEvent.videoUrl || ''}
                        onChange={(e) =>
                          setNewEvent({ ...newEvent, videoUrl: e.target.value })
                        }
                      />
                    </div>
                    <p className="admin-video-hint">
                      Direct upload works best for videos under 95 MB. For longer HD videos, upload
                      to YouTube (Unlisted or Public) and paste the link above.
                    </p>
                  </div>

                  <div className="event-create-bottom">
                    <label className="upload-trigger">
                      <Upload size={15} />
                      <span>
                        {bannerFile
                          ? bannerFile.name
                          : editingEventId
                            ? 'Replace Event Banner Image (Optional)'
                            : 'Upload Event Banner Image (Optional)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setBannerFile(e.target.files?.[0] || null)}
                        hidden
                      />
                    </label>

                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={newEvent.registrationOpen}
                        onChange={(e) =>
                          setNewEvent({ ...newEvent, registrationOpen: e.target.checked })
                        }
                      />
                      <span>Registration Open</span>
                    </label>

                    <button type="submit" className="btn btn-primary" disabled={creatingEvent}>
                      {creatingEvent
                        ? videoUploadPct !== null
                          ? `Uploading Video... ${videoUploadPct}%`
                          : editingEventId
                            ? 'Saving Changes...'
                            : 'Publishing...'
                        : editingEventId
                          ? 'Save Changes'
                          : 'Publish Event'}
                    </button>
                  </div>
                </form>

                <div className="existing-events-list">
                  <h4>Published Events ({events.length})</h4>
                  {events.length === 0 ? (
                    <p className="muted-hint">No events published in Firestore yet.</p>
                  ) : (
                    <div className="admin-events-cards">
                      {events.map((evt) => (
                        <div key={evt.id} className="admin-event-row">
                          <div>
                            <strong>{evt.title}</strong>
                            <span>
                              {evt.dateLabel} •{' '}
                              {evt.registrationOpen !== false ? 'Open' : 'Closed'} •{' '}
                              {evt.paymentEnabled && Number(evt.registrationFee) > 0
                                ? `Fee: ${formatInrAmount(evt.registrationFee)}`
                                : 'No Fee'}
                              {evt.videoUrl ? ' • Video Attached' : ''}
                            </span>
                          </div>
                          <div className="admin-row-btns">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startEditEvent(evt)}
                            >
                              <Pencil size={14} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setSelectedEventId(evt.id);
                                setActiveTab('applications');
                              }}
                            >
                              Applications
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setSelectedEventId(evt.id);
                                setActiveTab('sponsors');
                              }}
                            >
                              Sponsors
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setSelectedEventId(evt.id);
                                setActiveTab('route');
                              }}
                            >
                              Route Map
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleToggleEventOpen(evt)}
                            >
                              {evt.registrationOpen !== false ? 'Close' : 'Reopen'}
                            </button>
                            <button
                              type="button"
                              className="icon-remove-btn"
                              onClick={() => handleDeleteEvent(evt)}
                              aria-label="Delete event"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Full Application Form Viewer & Editor Overlay */}
      {viewingApp && (
        <AdminApplicationDetailModal
          app={viewingApp}
          eventId={selectedEventId}
          onClose={() => setViewingApp(null)}
          onApplicationUpdated={handleApplicationUpdated}
          onOpenFullEditor={(targetApp) => {
            setViewingApp(null);
            setEditingAppInForm(targetApp);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onError={(msg) => setAdminNotice(msg)}
        />
      )}
    </div>
  );
}
