import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { LotusDivider } from './SacredMotifs';

export function DarshanScheduleSection({ schedule, siteInfo }) {
  const morningItems = schedule.filter((item) => item.period === 'Morning');
  const eveningItems = schedule.filter((item) => item.period === 'Evening');

  return (
    <section id="darshan" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">Nitya Seva &amp; Arati</span>
          <h2>Daily Darshan &amp; Temple Schedule</h2>
          <p className="section-lead">
            Devotees are welcome throughout morning ({siteInfo.morningHours}) and evening (
            {siteInfo.eveningHours}) darshan hours. Please observe traditional temple etiquette
            within the sanctum.
          </p>
          <LotusDivider />
        </div>

        <div className="schedule-columns">
          <div className="schedule-card">
            <div className="schedule-card-header">
              <Sun size={20} />
              <div>
                <h3>Morning Darshan</h3>
                <span>{siteInfo.morningHours}</span>
              </div>
            </div>
            <ul className="schedule-list">
              {morningItems.map((item) => (
                <li key={item.id} className="schedule-row">
                  <span className="schedule-time">{item.time}</span>
                  <div className="schedule-details">
                    <strong>{item.ritual}</strong>
                    <p>{item.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="schedule-card">
            <div className="schedule-card-header">
              <Moon size={20} />
              <div>
                <h3>Evening Darshan</h3>
                <span>{siteInfo.eveningHours}</span>
              </div>
            </div>
            <ul className="schedule-list">
              {eveningItems.map((item) => (
                <li key={item.id} className="schedule-row">
                  <span className="schedule-time">{item.time}</span>
                  <div className="schedule-details">
                    <strong>{item.ritual}</strong>
                    <p>{item.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
