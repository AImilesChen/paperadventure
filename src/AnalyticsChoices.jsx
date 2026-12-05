import { t as translateUi, localHref } from "./i18n/index.mjs";import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { analyticsAvailable, analyticsChoice, analyticsProviderNames, basicAnalyticsAllowed, saveAnalyticsPreferences, analyticsLocationAllowed } from './analytics.js';
import { useModalFocus } from './useModalFocus.js';

export function AnalyticsChoices() {
  const available = analyticsAvailable() && analyticsLocationAllowed();
  const [choice, setChoice] = useState(analyticsChoice);
  const [basic, setBasic] = useState(basicAnalyticsAllowed);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dialogRef = useModalFocus(available && mounted && open, () => {
    setOpen(false);
  });
  // Static pages render only App. Keep the hydration pass identical, then
  // reveal the consent control after the client has mounted.
  if (!available || !mounted) return null;

  function choose(value) {
    saveAnalyticsPreferences({ basic, enhanced: value });
    setChoice(value);
    setOpen(false);
  }

  const footerSlot = document.getElementById('privacy-choices-slot');
  const recordingAvailable = analyticsProviderNames('enhanced').includes('Microsoft Clarity');
  const prompt = recordingAvailable
    ? "Help us improve this website. Allow optional analytics and session recordings of clicks, scrolling and navigation on public pages."
    : "Help us improve this website. Allow optional analytics to measure visits and interactions.";
  const allowLabel = recordingAvailable ? "Allow analytics and recordings" : "Allow optional analytics";
  const declineLabel = recordingAvailable ? "Decline analytics and recordings" : "Decline optional analytics";
  return <>
    {footerSlot && translateUi(createPortal(<button type="button" className="analytics-choice-trigger" aria-haspopup="dialog" onClick={() => {setBasic(basicAnalyticsAllowed());setOpen(true);}}>{translateUi("Privacy settings")}</button>, footerSlot))}
    {choice === null && !open && <aside className="analytics-consent-banner" aria-label={translateUi("Optional analytics")}>
      <p>{translateUi(prompt)}</p>
      <div className="analytics-banner-actions">
        <button type="button" aria-label={translateUi(allowLabel)} onClick={() => choose('granted')}>{translateUi(allowLabel)}</button>
        <button type="button" aria-label={translateUi(declineLabel)} onClick={() => choose('denied')}>{translateUi("Decline")}</button>
        <a href={localHref("/en/privacy/")}>{translateUi("Privacy policy")}</a>
      </div>
    </aside>}
    {open && <div className="analytics-choice-overlay" role="presentation">
      <section ref={dialogRef} tabIndex={-1} className="analytics-choice-dialog" role="dialog" aria-modal="true" aria-labelledby="analytics-choice-title">
        <div className="analytics-choice-heading"><h2 id="analytics-choice-title">{translateUi("Your privacy choices")}</h2><button type="button" className="analytics-choice-close" aria-label={translateUi("Close privacy settings")} onClick={() => setOpen(false)}>×</button></div>
        <p>{translateUi(recordingAvailable
          ? "Ahrefs and Plausible count basic traffic without cookies. Google Analytics cookies and Clarity session recordings need your permission."
          : "Google Analytics cookies need your permission.")}</p>
        <p>{translateUi("Private pages are excluded. Change your choice anytime. ")}<a href={localHref("/en/cookies/")}>{translateUi("Privacy details")}</a>.</p>
        <label className="analytics-basic-choice"><input type="checkbox" aria-label={translateUi("Include basic traffic statistics (Ahrefs and Plausible)")} checked={basic} onChange={(event) => setBasic(event.target.checked)} />{translateUi(" Basic traffic statistics")}</label>
        <div className="analytics-choice-actions">
          <button type="button" className="button-quiet" aria-label={translateUi(declineLabel)} onClick={() => choose('denied')}>{translateUi("Decline")}</button>
          <button type="button" className="button" onClick={() => choose('granted')}>{translateUi(allowLabel)}</button>
        </div>
      </section>
    </div>}
  </>;
}
