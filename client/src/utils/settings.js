export const SETTINGS_KEY = 'cloudwise.settings.v1';

export const DEFAULT_SETTINGS = {
  defaultTemplate: 'college-erp',
  defaultUsers: 800,
  defaultStorageGB: 100,
  defaultDataOutGB: 50,
  defaultInstanceType: 'iaas-small',
  defaultMaxInstances: 12,
};

const INSTANCE_TYPES = ['iaas-small', 'iaas-medium', 'iaas-large', 'paas'];
const TEMPLATES = ['college-erp', 'food-delivery'];

function nonNegative(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function normaliseSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    defaultTemplate: TEMPLATES.includes(source.defaultTemplate) ? source.defaultTemplate : DEFAULT_SETTINGS.defaultTemplate,
    defaultUsers: Math.round(nonNegative(source.defaultUsers, DEFAULT_SETTINGS.defaultUsers)),
    defaultStorageGB: nonNegative(source.defaultStorageGB, DEFAULT_SETTINGS.defaultStorageGB),
    defaultDataOutGB: nonNegative(source.defaultDataOutGB, DEFAULT_SETTINGS.defaultDataOutGB),
    defaultInstanceType: INSTANCE_TYPES.includes(source.defaultInstanceType)
      ? source.defaultInstanceType
      : DEFAULT_SETTINGS.defaultInstanceType,
    defaultMaxInstances: Math.min(1000, Math.max(1, Math.round(nonNegative(source.defaultMaxInstances, DEFAULT_SETTINGS.defaultMaxInstances)))),
  };
}

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return normaliseSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(normaliseSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

export function clearSettings() {
  try {
    window.localStorage.removeItem(SETTINGS_KEY);
  } catch {
    // localStorage can be blocked (private mode); settings then stay at defaults.
  }
}
