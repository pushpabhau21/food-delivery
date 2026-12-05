// Privacy (`/privacy`) — plain readable page. Text comes from
// settings/store.privacyPolicyText and is rendered paragraph by paragraph
// as PLAIN TEXT (never HTML — section 9.4).

import { Link } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext.jsx';
import { IconArrowLeft } from '../../components/icons.jsx';

export default function Privacy() {
  const { settings } = useSettings();
  const text = settings?.privacyPolicyText || 'Privacy policy has not been configured yet.';
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);

  return (
    <div className="mx-auto max-w-narrow px-4 pt-6 pb-32">
      <Link to="/account" className="inline-flex items-center gap-1.5 text-primary font-extrabold text-sm min-h-[44px] hover:underline">
        <IconArrowLeft className="w-4 h-4" /> Account
      </Link>

      <h1 className="font-display font-extrabold text-3xl text-ink mt-3">Privacy Policy</h1>

      {/* Plain paragraphs only — no dangerouslySetInnerHTML anywhere. */}
      <article className="bg-white rounded-3xl shadow-card p-5 sm:p-6 mt-5 border border-hairline/60 space-y-4">
        {paragraphs.map((p, i) => {
          const isHeading = p.length < 60 && !/[.;:]$/.test(p);
          return isHeading ? (
            <h2 key={i} className="font-display font-extrabold text-lg text-ink pt-2">
              {p}
            </h2>
          ) : (
            <p key={i} className="text-ink/90 text-sm leading-relaxed whitespace-pre-line">
              {p}
            </p>
          );
        })}
      </article>

      <p className="text-muted text-xs text-center mt-6">
        This is a plain-language template, not legal advice. Have it reviewed for your business before going live.
      </p>
    </div>
  );
}
