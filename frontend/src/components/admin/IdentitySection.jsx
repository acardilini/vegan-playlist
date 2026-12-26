import LinksTable from './LinksTable';
import PlaylistSongs from './PlaylistSongs';
import { identityStatus } from '../../utils/workbenchView';

// Section 1 of the artist page: the links table (every page about the artist) and the way into Merge. `enr` is the shared
// enrichment review; `focus` = { open, n } lets the Catalogue tab or the banner ask for a specific row to be open
// (n re-keys the table). `skipped` / `onSkip` belong to the page, so a Skip survives a tab switch.
function IdentitySection({ artist, enr, save, focus, onIdentitySaved, onMerge, skipped, onSkip, songChecks }) {
  const identity = { spotify: artist.spotify_id || null, bandcamp: artist.bandcamp_url || null, musicbrainz: artist.musicbrainz_id || null };
  const status = identityStatus(identity, enr.review, skipped);
  return (
    <section className="aw-section" aria-labelledby="aw-sec-identity">
      <div className="aw-section-head">
        <span id="aw-sec-identity">1 · Identity and links</span>
        <span className={`adm-pill is-${status.tone}`}>{status.label}</span>
      </div>
      <div className="aw-section-body">
        <PlaylistSongs songs={artist.playlist_songs || []} songChecks={songChecks} />
        <LinksTable key={focus.n} artist={artist} enr={enr} save={save} initialOpen={focus.open}
          onIdentitySaved={onIdentitySaved} skipped={skipped} onSkip={onSkip} songChecks={songChecks} />
        <div className="adm-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => onMerge(null)}>Merge with another artist...</button>
        </div>
      </div>
    </section>
  );
}
export default IdentitySection;
