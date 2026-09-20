export function parseNumericInput(text, min, max, integer = false) {
  const value = text.trim() === '' ? NaN : Number(text);
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new Error(`${min}~${max} 범위의 ${integer ? '정수' : '숫자'}를 입력하세요.`);
  }
  return value;
}
