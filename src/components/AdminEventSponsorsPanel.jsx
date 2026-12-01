import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Download,
  Gift,
  IndianRupee,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createEventSponsor,
  deleteEventSponsor,
  updateEventSponsor,
} from '../services/eventService';

const EMPTY_SPONSOR_FORM = {
  name: '',
  phone: '',
  hasAmount: true,
  amount: '',
  paymentMode: 'Cash',
  upiReceiverName: '',
  hasItems: false,
  items: '',
};

function formatInr(amount) {
  return `₹ ${new Intl.NumberFormat('en-IN').format(Number(amount) || 0)}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminEventSponsorsPanel({
  events = [],
  selectedEventId,
  onSelectEvent,
  sponsors = [],
  loadingSponsors = false,
  onSponsorsUpdated,
  onNotice,
}) {
  const [form, setForm] = useState(EMPTY_SPONSOR_FORM);
  const [editingSponsorId, setEditingSponsorId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savingInlineId, setSavingInlineId] = useState('');
  const [receiverDrafts, setReceiverDrafts] = useState({});
  const [searchTerm, setSearchTerm] = useState('');

  const selectedEvent = useMemo(
    () => events.find((evt) => evt.id === selectedEventId) || null,
    [events, selectedEventId]
  );

  // Preserve 1-based ranking from the full sorted event sponsor list
  const rankedSponsors = useMemo(
    () =>
      sponsors.map((s, idx) => ({
        ...s,
        rank: idx + 1,
      })),
    [sponsors]
  );

  const filteredSponsors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rankedSponsors;
    return rankedSponsors.filter((s) =>
      [
        s.name,
        s.phone,
        s.items,
        s.paymentMode,
        s.upiReceiverName,
        s.hasAmount ? s.amount : '',
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [rankedSponsors, searchTerm]);

  const totalEventAmount = useMemo(
    () =>
      sponsors.reduce(
        (sum, s) => sum + (s.hasAmount ? Math.max(0, Number(s.amount) || 0) : 0),
        0
      ),
    [sponsors]
  );

  const paymentBreakdown = useMemo(() => {
    let filteredTotal = 0;
    let cashTotal = 0;
    let upiTotal = 0;
    let itemCount = 0;
    for (const s of filteredSponsors) {
      if (s.hasAmount) {
        const amt = Math.max(0, Number(s.amount) || 0);
        filteredTotal += amt;
        if (s.paymentMode === 'UPI') upiTotal += amt;
        else if (s.paymentMode === 'Cash') cashTotal += amt;
      }
      if (s.hasItems && s.items?.trim()) {
        itemCount += 1;
      }
    }
    return { filteredTotal, cashTotal, upiTotal, itemCount };
  }, [filteredSponsors]);

  const resetForm = () => {
    setForm(EMPTY_SPONSOR_FORM);
    setEditingSponsorId(null);
  };

  const handleStartEdit = (sponsor) => {
    setEditingSponsorId(sponsor.id);
    setForm({
      name: sponsor.name || '',
      phone: sponsor.phone || '',
      hasAmount: Boolean(sponsor.hasAmount),
      amount: sponsor.hasAmount && sponsor.amount ? String(sponsor.amount) : '',
      paymentMode: sponsor.paymentMode || 'Cash',
      upiReceiverName: sponsor.upiReceiverName || '',
      hasItems: Boolean(sponsor.hasItems),
      items: sponsor.hasItems && sponsor.items ? sponsor.items : '',
    });
  };

  const handleInlinePaymentUpdate = async (sponsor, nextPaymentMode, nextReceiverName) => {
    if (!selectedEventId || !sponsor?.id) return;
    setSavingInlineId(sponsor.id);
    try {
      const result = await updateEventSponsor(selectedEventId, sponsor.id, {
        ...sponsor,
        paymentMode: nextPaymentMode,
        upiReceiverName:
          nextPaymentMode === 'UPI' ? nextReceiverName ?? sponsor.upiReceiverName ?? '' : '',
      });
      onSponsorsUpdated?.(selectedEventId, result.sponsors, result.topSponsors);
    } catch (err) {
      onNotice?.(err?.message || 'Failed to update payment details.');
    } finally {
      setSavingInlineId('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEventId) return;

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      onNotice?.('Please enter the sponsor name.');
      return;
    }
    if (!form.hasAmount && !form.hasItems) {
      onNotice?.('Please select Amount and/or Items sponsorship.');
      return;
    }
    if (form.hasAmount && (!form.amount || Number(form.amount) <= 0)) {
      onNotice?.('Please enter a valid positive Amount (₹) or uncheck Amount.');
      return;
    }
    if (form.hasItems && !form.items.trim()) {
      onNotice?.('Please specify the sponsored item(s) or uncheck Items.');
      return;
    }

    setSaving(true);
    try {
      const result = editingSponsorId
        ? await updateEventSponsor(selectedEventId, editingSponsorId, form)
        : await createEventSponsor(selectedEventId, form);

      onSponsorsUpdated?.(selectedEventId, result.sponsors, result.topSponsors);
      onNotice?.(
        editingSponsorId
          ? 'Sponsor updated and public Top 10 ranking synced!'
          : 'Sponsor added and public Top 10 ranking synced!'
      );
      resetForm();
    } catch (err) {
      onNotice?.(
        err?.code === 'permission-denied'
          ? 'Permission denied by Firestore Rules. Please deploy the updated firestore.rules (with match /sponsors/{sponsorId}).'
          : err?.message || 'Failed to save sponsor.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sponsor) => {
    if (!window.confirm(`Remove sponsor "${sponsor.name}" from this event?`)) return;
    try {
      const result = await deleteEventSponsor(selectedEventId, sponsor.id);
      onSponsorsUpdated?.(selectedEventId, result.sponsors, result.topSponsors);
      if (editingSponsorId === sponsor.id) resetForm();
      onNotice?.('Sponsor removed and Top 10 ranking updated.');
    } catch (err) {
      onNotice?.(err?.message || 'Failed to delete sponsor.');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Rank',
      'Sponsor Name',
      'Phone Number',
      'Amount Checked',
      'Amount (INR)',
      'Payment Mode',
      'Paid To (UPI Receiver)',
      'Items Checked',
      'Items Sponsored',
    ];

    const rows = filteredSponsors.map((s) => [
      s.rank,
      s.name,
      s.phone || '',
      s.hasAmount ? 'Yes' : 'No',
      s.hasAmount ? Number(s.amount) || 0 : 0,
      s.hasAmount ? s.paymentMode || '' : '',
      s.hasAmount && s.paymentMode === 'UPI' ? s.upiReceiverName || '' : '',
      s.hasItems ? 'Yes' : 'No',
      s.hasItems ? s.items || '' : '',
    ]);

    rows.push([
      '',
      'TOTAL AMOUNT',
      '',
      '',
      paymentBreakdown.filteredTotal,
      `Cash: ${paymentBreakdown.cashTotal} | UPI: ${paymentBreakdown.upiTotal}`,
      '',
      '',
      '',
    ]);

    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `event-sponsors-${selectedEventId || 'export'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-panel-card admin-sponsors-panel">
      {/* Top Toolbar: Event selector, Search, CSV Export */}
      <div className="excel-toolbar-stack">
        <div className="excel-toolbar-row">
          <label className="toolbar-select">
            <span>Event:</span>
            <select
              value={selectedEventId}
              onChange={(e) => {
                resetForm();
                setReceiverDrafts({});
                onSelectEvent?.(e.target.value);
              }}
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

          <div className="toolbar-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search name, phone, UPI/Cash, receiver, item..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleExportCsv}
            disabled={filteredSponsors.length === 0}
          >
            <Download size={15} /> Export Excel (CSV)
          </button>
        </div>

        <div className="excel-toolbar-subrow">
          <span className="excel-row-count">
            Managing Sponsors for:{' '}
            <strong>{selectedEvent ? selectedEvent.title : '—'}</strong> • Public site displays{' '}
            <strong>Top 10</strong> ranked by highest amount (amounts kept private)
          </span>
          <span className="excel-row-count">
            Total Event Amount: <strong>{formatInr(totalEventAmount)}</strong> ({sponsors.length}{' '}
            sponsors)
          </span>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="empty-events-box">
          <p>
            No events exist in Firestore yet. Switch to <strong>Create &amp; Manage Events</strong>{' '}
            to publish your first event!
          </p>
        </div>
      ) : (
        <>
          {/* Add / Edit Sponsor Form */}
          <form className="sponsor-entry-card" onSubmit={handleSubmit}>
            <div className="sponsor-entry-header">
              <h4>
                <Award size={16} />{' '}
                {editingSponsorId ? 'Edit Event Sponsor' : 'Add Sponsor to Selected Event'}
              </h4>
              {editingSponsorId && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={resetForm}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="form-grid-2">
              <label className="field-group">
                <span>Sponsor Name *</span>
                <input
                  type="text"
                  required
                  placeholder="Enter full name / family / firm name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>

              <label className="field-group">
                <span>Phone Number</span>
                <input
                  type="tel"
                  placeholder="e.g., 9876543210"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
            </div>

            <div className="sponsor-checks-grid">
              {/* Amount Checkbox & Input + Payment Mode (Cash / UPI + Receiver) */}
              <div className={`sponsor-type-box ${form.hasAmount ? 'is-checked' : ''}`}>
                <label className="checkbox-inline sponsor-check-title">
                  <input
                    type="checkbox"
                    checked={form.hasAmount}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hasAmount: e.target.checked,
                        amount: e.target.checked ? prev.amount : '',
                        paymentMode: e.target.checked ? prev.paymentMode || 'Cash' : '',
                        upiReceiverName: e.target.checked ? prev.upiReceiverName : '',
                      }))
                    }
                  />
                  <IndianRupee size={15} />
                  <span>Amount Sponsored</span>
                </label>

                {form.hasAmount && (
                  <>
                    <label className="field-group">
                      <span>Amount (₹) *</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="Enter amount in rupees"
                        value={form.amount}
                        onChange={(e) => setForm({ ...form, amount: e.target.value })}
                      />
                    </label>

                    <div className="sponsor-payment-subgrid">
                      <label className="field-group">
                        <span>Payment Mode (UPI / Cash)</span>
                        <select
                          value={form.paymentMode}
                          onChange={(e) => {
                            const nextMode = e.target.value;
                            setForm((prev) => ({
                              ...prev,
                              paymentMode: nextMode,
                              upiReceiverName: nextMode === 'UPI' ? prev.upiReceiverName : '',
                            }));
                          }}
                        >
                          <option value="Cash">Cash</option>
                          <option value="UPI">UPI</option>
                        </select>
                      </label>

                      {form.paymentMode === 'UPI' && (
                        <label className="field-group">
                          <span>Paid To (Person Who Received UPI)</span>
                          <input
                            type="text"
                            placeholder="Enter receiver's name"
                            value={form.upiReceiverName}
                            onChange={(e) =>
                              setForm({ ...form, upiReceiverName: e.target.value })
                            }
                          />
                        </label>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Items Checkbox & Text Input */}
              <div className={`sponsor-type-box ${form.hasItems ? 'is-checked' : ''}`}>
                <label className="checkbox-inline sponsor-check-title">
                  <input
                    type="checkbox"
                    checked={form.hasItems}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hasItems: e.target.checked,
                        items: e.target.checked ? prev.items : '',
                      }))
                    }
                  />
                  <Gift size={15} />
                  <span>Items Sponsored</span>
                </label>

                {form.hasItems && (
                  <label className="field-group">
                    <span>Item(s) Sponsored Details *</span>
                    <input
                      type="text"
                      placeholder="e.g., Anna Prasadam, Water Bottles, Flower Garlands..."
                      value={form.items}
                      onChange={(e) => setForm({ ...form, items: e.target.value })}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="sponsor-entry-actions">
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                <Plus size={15} />
                {saving
                  ? 'Saving...'
                  : editingSponsorId
                    ? 'Save Sponsor Changes'
                    : 'Add Sponsor'}
              </button>
            </div>
          </form>

          {/* Excel-Style Sponsors Sheet */}
          {loadingSponsors ? (
            <p className="muted-hint" style={{ padding: '1rem' }}>
              Loading sponsors for this event...
            </p>
          ) : filteredSponsors.length === 0 ? (
            <div className="empty-events-box">
              <p>
                {sponsors.length === 0
                  ? 'No sponsors recorded for this event yet. Add the first sponsor above!'
                  : 'No sponsors match your search filter.'}
              </p>
            </div>
          ) : (
            <div className="excel-table-wrap">
              <table className="excel-table sponsors-excel-table">
                <thead>
                  <tr>
                    <th className="col-ref">Rank / #</th>
                    <th>Sponsor Name</th>
                    <th>Phone Number</th>
                    <th className="col-center">Amount?</th>
                    <th className="col-right">Amount (₹)</th>
                    <th>Payment Mode</th>
                    <th>Paid To (UPI Receiver)</th>
                    <th className="col-center">Items?</th>
                    <th>Item(s) Sponsored</th>
                    <th className="col-sticky-action">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSponsors.map((sponsor) => {
                    const draftReceiver =
                      receiverDrafts[sponsor.id] ?? sponsor.upiReceiverName ?? '';
                    const isDirtyReceiver =
                      draftReceiver.trim() !== (sponsor.upiReceiverName || '').trim();

                    return (
                      <tr key={sponsor.id}>
                        <td className="col-ref">
                          <div className="cell-mono">
                            <strong>#{sponsor.rank}</strong>
                            {sponsor.rank <= 10 && (
                              <span
                                className={`sponsor-admin-rank-pill rank-tier-${
                                  sponsor.rank <= 3 ? sponsor.rank : 'top10'
                                }`}
                              >
                                {sponsor.rank === 1
                                  ? 'Top 1'
                                  : sponsor.rank <= 3
                                    ? `Top ${sponsor.rank}`
                                    : 'Top 10'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="cell-name">{sponsor.name}</td>
                        <td className="cell-nowrap">{sponsor.phone || '—'}</td>
                        <td className="col-center">
                          {sponsor.hasAmount ? (
                            <span className="sponsor-check-pill is-yes">✓ Yes</span>
                          ) : (
                            <span className="sponsor-check-pill">—</span>
                          )}
                        </td>
                        <td className="col-right cell-nowrap cell-amount-num">
                          {sponsor.hasAmount ? (
                            <strong>{formatInr(sponsor.amount)}</strong>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="cell-nowrap">
                          {sponsor.hasAmount ? (
                            <select
                              className={`table-inline-select mode-${(
                                sponsor.paymentMode || 'unset'
                              ).toLowerCase()}`}
                              value={sponsor.paymentMode || ''}
                              disabled={savingInlineId === sponsor.id}
                              aria-label={`Payment mode for ${sponsor.name}`}
                              onChange={(e) =>
                                handleInlinePaymentUpdate(
                                  sponsor,
                                  e.target.value,
                                  draftReceiver
                                )
                              }
                            >
                              <option value="">Select UPI / Cash</option>
                              <option value="Cash">Cash</option>
                              <option value="UPI">UPI</option>
                            </select>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          {sponsor.hasAmount && sponsor.paymentMode === 'UPI' ? (
                            <div className="table-inline-receiver">
                              <input
                                type="text"
                                className="table-inline-input"
                                placeholder="Enter receiver name..."
                                value={draftReceiver}
                                disabled={savingInlineId === sponsor.id}
                                onChange={(e) =>
                                  setReceiverDrafts((prev) => ({
                                    ...prev,
                                    [sponsor.id]: e.target.value,
                                  }))
                                }
                                onBlur={() => {
                                  if (isDirtyReceiver) {
                                    handleInlinePaymentUpdate(sponsor, 'UPI', draftReceiver);
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleInlinePaymentUpdate(sponsor, 'UPI', draftReceiver);
                                  }
                                }}
                              />
                              {isDirtyReceiver && (
                                <button
                                  type="button"
                                  className="table-inline-save-btn"
                                  title="Save receiver name"
                                  disabled={savingInlineId === sponsor.id}
                                  onClick={() =>
                                    handleInlinePaymentUpdate(sponsor, 'UPI', draftReceiver)
                                  }
                                >
                                  <Check size={13} />
                                </button>
                              )}
                            </div>
                          ) : sponsor.hasAmount && sponsor.paymentMode === 'Cash' ? (
                            <span className="sub-ref">Cash</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="col-center">
                          {sponsor.hasItems ? (
                            <span className="sponsor-check-pill is-yes">✓ Yes</span>
                          ) : (
                            <span className="sponsor-check-pill">—</span>
                          )}
                        </td>
                        <td className="cell-source">
                          {sponsor.hasItems && sponsor.items ? sponsor.items : '—'}
                        </td>
                        <td className="col-sticky-action">
                          <div className="sponsor-table-actions">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              title="Edit sponsor"
                              onClick={() => handleStartEdit(sponsor)}
                            >
                              <Pencil size={13} /> Edit
                            </button>
                            <button
                              type="button"
                              className="icon-remove-btn"
                              title="Delete sponsor"
                              aria-label={`Delete ${sponsor.name}`}
                              onClick={() => handleDelete(sponsor)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="excel-total-row">
                    <td colSpan={3}>
                      <strong>
                        Total ({filteredSponsors.length}{' '}
                        {filteredSponsors.length === 1 ? 'Sponsor' : 'Sponsors'}
                        {searchTerm.trim() ? ` shown of ${sponsors.length}` : ''})
                      </strong>
                    </td>
                    <td className="col-center">—</td>
                    <td className="col-right cell-nowrap cell-amount-num">
                      <strong className="excel-grand-total">
                        {formatInr(paymentBreakdown.filteredTotal)}
                      </strong>
                    </td>
                    <td colSpan={2} className="cell-nowrap">
                      <span className="sub-ref">
                        Cash: <strong>{formatInr(paymentBreakdown.cashTotal)}</strong> • UPI:{' '}
                        <strong>{formatInr(paymentBreakdown.upiTotal)}</strong>
                      </span>
                    </td>
                    <td className="col-center">
                      <strong>{paymentBreakdown.itemCount}</strong>
                    </td>
                    <td colSpan={2} className="sub-ref">
                      {searchTerm.trim()
                        ? `All-event Total: ${formatInr(totalEventAmount)}`
                        : 'Sorted descending by highest Amount'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
