// A small segmented toggle: one button per option, the chosen one is aria-pressed (the shared .seg pill).
// options is a list of [value, text] pairs.
function Toggle({ label, value, options, onChange }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export default Toggle;
