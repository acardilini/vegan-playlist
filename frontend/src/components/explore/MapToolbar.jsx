// The floating controls over the map: a pill with 2D | 3D (the top-level switch) and, in 3D, the Rotate | Pan
// drag mode and drift under it, each in its own pill. Separate pills so the 2D|3D switch never changes width
// and each pill holds one set. The Labels / Lines toggles live with the zoom buttons (OverlayToggles).
// Presentational only - ExploreMap owns the state and passes it down.
function MapToolbar({
  dim, has3d, onDim, drift, onDrift, reduceMotion, dragMode, onDragMode,
}) {
  return (
    <div className="explore-maptools">
      <div className="seg" role="group" aria-label="Dimensions">
        <button type="button" aria-pressed={dim === '2d'} onClick={() => onDim('2d')}>
          2D
        </button>
        <button
          type="button"
          aria-pressed={dim === '3d'}
          disabled={!has3d}
          title={has3d ? undefined : 'This space has no 3D positions'}
          onClick={() => onDim('3d')}
        >
          3D
        </button>
      </div>
      {dim === '3d' && (
        <div className="explore-maptools-row">
          <div className="seg" role="group" aria-label="Drag does">
            {[['orbit', 'Rotate'], ['pan', 'Pan']].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={dragMode === key}
                title={key === 'orbit' ? 'Drag to turn the map (hold Shift to pan)' : 'Drag to move the map (hold Shift to rotate)'}
                onClick={() => onDragMode(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {!reduceMotion && (
            <div className="seg">
              <button type="button" aria-pressed={drift} onClick={() => onDrift(!drift)}>
                Drift
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Labels / Lines on-off switches: a small pill under the zoom buttons.
export function OverlayToggles({ labels, onLabels, lines, onLines }) {
  return (
    <div className="seg" role="group" aria-label="Overlays">
      <button type="button" aria-pressed={labels} onClick={() => onLabels(!labels)}>
        Labels
      </button>
      <button type="button" aria-pressed={lines} onClick={() => onLines(!lines)}>
        Lines
      </button>
    </div>
  );
}

export default MapToolbar;
