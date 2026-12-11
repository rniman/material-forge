import React, { useId } from 'react';

export function ColorInput({ label, value, onChange }) {
  const id = useId();
  return <div className="brick-color-input">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="color" value={value} onChange={event => onChange(event.target.value)} />
    <output htmlFor={id}>{value}</output>
  </div>;
}
