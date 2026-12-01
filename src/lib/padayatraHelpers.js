export function getPadayatriSeniority(rawCount, lang = 'en') {
  const count = Number.isFinite(Number(rawCount)) ? Math.max(0, Math.floor(Number(rawCount))) : 0;

  if (count >= 6) {
    return {
      count,
      tier: 'senior',
      label: lang === 'kn' ? 'ಹಿರಿಯ ಪಾದಯಾತ್ರಿ (6+ ಬಾರಿ)' : 'Senior Padayatri',
      shortLabel: 'Senior Padayatri',
    };
  }
  if (count >= 3) {
    return {
      count,
      tier: 'experienced',
      label: lang === 'kn' ? 'ಅನುಭವಿ ಪಾದಯಾತ್ರಿ (3–5 ಬಾರಿ)' : 'Experienced Padayatri',
      shortLabel: 'Experienced',
    };
  }
  if (count >= 1) {
    return {
      count,
      tier: 'regular',
      label: lang === 'kn' ? 'ನಿಯಮಿತ ಪಾದಯಾತ್ರಿ (1–2 ಬಾರಿ)' : 'Regular Padayatri',
      shortLabel: 'Regular',
    };
  }
  return {
    count: 0,
    tier: 'new',
    label: lang === 'kn' ? 'ಹೊಸ ಯಾತ್ರಿ (ಮೊದಲ ಬಾರಿ)' : 'First-Time Pilgrim',
    shortLabel: 'New Pilgrim',
  };
}

export function formatAadhaarInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}
