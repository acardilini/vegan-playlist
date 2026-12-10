// A small segmented toggle: one button per option, the chosen one is aria-pressed.
// options is a list of [value, text] pairs.
function Toggle({ label, value, options, onChange }) {
  return (
    <div className="data-toggle" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export default Toggle;
