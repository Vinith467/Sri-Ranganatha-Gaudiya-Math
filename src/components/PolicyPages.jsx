import React from 'react';
import { ArrowLeft, Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';

const POLICY_TABS = [
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms & Conditions' },
  { id: 'refund', label: 'Refund & Cancellation' },
  { id: 'contact', label: 'Contact Us' },
];

const LAST_UPDATED = 'December 29, 2026';

export function PolicyPages({ activePolicy, siteInfo, onSelectPolicy, onBack }) {
  const current = POLICY_TABS.some((t) => t.id === activePolicy) ? activePolicy : 'privacy';
  const orgName = siteInfo?.name || 'Sri Ranganatha Gaudiya Mutt';
  const email = siteInfo?.email || 'sriranganathagaudiyamath@gmail.com';
  const phone = siteInfo?.phone || '';
  const address = siteInfo?.address || '';
  const hours = [
    siteInfo?.morningHours ? `Morning: ${siteInfo.morningHours}` : '',
    siteInfo?.eveningHours ? `Evening: ${siteInfo.eveningHours}` : '',
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="policy-page-shell">
      <header className="policy-topbar">
        <div className="container policy-topbar-inner">
          <button type="button" className="btn btn-outline btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> Back to Website
          </button>
          <div className="policy-brand">
            <img src="/images/logo.png" alt={orgName} className="policy-brand-logo" />
            <div>
              <strong>{orgName}</strong>
              <span>Official Policies &amp; Contact</span>
            </div>
          </div>
        </div>
      </header>

      <main className="container policy-main">
        <nav className="policy-tabs" aria-label="Policy navigation">
          {POLICY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`policy-tab-btn ${current === tab.id ? 'is-active' : ''}`}
              onClick={() => onSelectPolicy(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <article className="policy-card">
          <div className="policy-card-head">
            <span className="policy-kicker">
              <ShieldCheck size={14} /> Last updated: {LAST_UPDATED}
            </span>
          </div>

          {current === 'privacy' && (
            <div className="policy-content">
              <h1>Privacy Policy</h1>
              <p>
                <strong>{orgName}</strong> (operating <code>https://www.srgmutt.com</code>) respects
                the privacy of every devotee, donor, and visitor. This Privacy Policy explains how
                we collect, use, and protect personal information submitted through our website.
              </p>

              <h2>1. Information We Collect</h2>
              <ul>
                <li>
                  <strong>Event &amp; Padayatra Registrations:</strong> Name, contact number, email
                  address, date of birth/age, address, identification details (when required for
                  pilgrimage safety/administration), and optional participant photograph.
                </li>
                <li>
                  <strong>Seva &amp; Donation Contributions:</strong> Contributor name, contact
                  details, seva category, and transaction reference details. We do not store card
                  numbers, CVVs, or banking passwords on our servers.
                </li>
                <li>
                  <strong>Live Padayatra Location Sharing (Optional):</strong> Only when a
                  participant explicitly enters their name and grants browser GPS permission, live
                  coordinates are shared on the event route map until they stop sharing.
                </li>
              </ul>

              <h2>2. How We Use Information</h2>
              <ul>
                <li>To coordinate temple events, festivals, Padayatra registrations, and seva.</li>
                <li>To communicate event schedules, approvals, receipts, and important notices.</li>
                <li>To maintain safety and real-time route coordination during Padayatra events.</li>
              </ul>

              <h2>3. Data Protection &amp; Sharing</h2>
              <p>
                We do <strong>not</strong> sell, rent, or trade personal information to third
                parties. Data is stored securely using trusted cloud infrastructure (Firebase /
                Cloudinary) with role-based access limited to authorized temple administrators.
                Online payments, where enabled, are processed through PCI-DSS compliant payment
                gateway partners.
              </p>

              <h2>4. Your Choices &amp; Contact</h2>
              <p>
                You may request correction or deletion of your registration details by contacting us
                at <a href={`mailto:${email}`}>{email}</a>
                {phone ? ` or calling ${phone}` : ''}.
              </p>
            </div>
          )}

          {current === 'terms' && (
            <div className="policy-content">
              <h1>Terms &amp; Conditions</h1>
              <p>
                Welcome to the official website of <strong>{orgName}</strong> (
                <code>https://www.srgmutt.com</code>). By accessing this website, registering for
                events, or making voluntary seva offerings, you agree to these terms.
              </p>

              <h2>1. Purpose of the Website</h2>
              <p>
                This website provides information about daily darshan schedules, temple festivals,
                Ekadashi observances, Padayatra registrations, live route updates, and voluntary
                seva / annadan contributions in Indian Rupees (INR).
              </p>

              <h2>2. Voluntary Seva &amp; Contributions</h2>
              <p>
                All seva offerings, annadan sponsorships, and festival contributions made through
                this website or official payment links are voluntary charitable/religious offerings
                utilized for temple worship, prasadam distribution, festivals, and spiritual
                outreach activities of {orgName}.
              </p>

              <h2>3. Event &amp; Padayatra Participation</h2>
              <p>
                Participants registering for events or Padayatra agree to provide accurate details,
                follow organizer safety instructions, and respect temple etiquette. {orgName}{' '}
                reserves the right to approve, reschedule, or modify event arrangements for safety
                or administrative reasons.
              </p>

              <h2>4. Intellectual Property</h2>
              <p>
                All text, temple imagery, schedules, logos, and media published on this website
                belong to {orgName} or are used with permission. Please do not republish content for
                commercial purposes without prior approval.
              </p>

              <h2>5. Governing Law</h2>
              <p>
                These Terms &amp; Conditions are governed by the laws of India, and any disputes
                shall be subject to the jurisdiction of the courts in Bengaluru, Karnataka.
              </p>
            </div>
          )}

          {current === 'refund' && (
            <div className="policy-content">
              <h1>Cancellation &amp; Refund Policy</h1>
              <p>
                <strong>{orgName}</strong> deeply appreciates the devotion and generosity of every
                supporter and devotee. Please read our cancellation and refund policy carefully
                before making a seva offering or contribution.
              </p>

              <h2>1. Voluntary Seva &amp; Donations</h2>
              <p>
                As all contributions, annadan sponsorships, and seva offerings are voluntary
                religious/charitable offerings, they are generally{' '}
                <strong>non-refundable and non-cancellable</strong> once successfully completed.
              </p>

              <h2>2. Duplicate or Erroneous Transactions</h2>
              <p>
                If a duplicate payment or accidental erroneous debit occurs due to a technical
                error, please notify us within <strong>7 days</strong> of the transaction date with
                your full name, phone number, date/amount, and payment transaction ID/UTR at{' '}
                <a href={`mailto:${email}`}>{email}</a>.
              </p>

              <h2>3. Refund Processing Timeline</h2>
              <p>
                Once verified by the temple office and payment partner, approved refunds for
                duplicate or failed-but-debited transactions are processed back to the{' '}
                <strong>original payment method</strong> within{' '}
                <strong>5–7 business days</strong> (actual bank credit timing may vary by bank).
              </p>

              <h2>4. Event / Seva Cancellation by the Mutt</h2>
              <p>
                In the rare case an event or scheduled seva is cancelled by {orgName}, contributors
                will be notified and offered either rescheduling to a future date or a refund upon
                request.
              </p>
            </div>
          )}

          {current === 'contact' && (
            <div className="policy-content">
              <h1>Contact Us</h1>
              <p>
                For inquiries regarding darshan timings, Padayatra registrations, festivals, seva
                contributions, receipts, or refund requests, please reach out to the temple office
                using the official details below:
              </p>

              <div className="policy-contact-grid">
                <div className="policy-contact-item">
                  <MapPin size={20} />
                  <div>
                    <strong>Legal Name &amp; Temple Address</strong>
                    <p>
                      {orgName}
                      {address ? (
                        <>
                          <br />
                          {address}
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>

                {hours && (
                  <div className="policy-contact-item">
                    <Clock size={20} />
                    <div>
                      <strong>Darshan &amp; Office Hours</strong>
                      <p>{hours}</p>
                    </div>
                  </div>
                )}

                {phone && (
                  <div className="policy-contact-item">
                    <Phone size={20} />
                    <div>
                      <strong>Phone Number</strong>
                      <p>
                        <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>
                      </p>
                    </div>
                  </div>
                )}

                <div className="policy-contact-item">
                  <Mail size={20} />
                  <div>
                    <strong>Official Email</strong>
                    <p>
                      <a href={`mailto:${email}`}>{email}</a>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
