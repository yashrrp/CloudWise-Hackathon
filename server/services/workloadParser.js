'use strict';

/**
 * Plain-English workload parser (rule-based, deterministic, no external AI API).
 *
 * It reads a short description such as:
 *   "Food delivery app for 2500 users, 250 GB storage, 150 GB data out,
 *    needs OS-level control, data must stay on campus"
 * and returns the workload form fields it could recognise. The frontend shows
 * the filled fields so the user can review and adjust them before calculating.
 */

function parseCount(raw) {
  const value = Number(String(raw).replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
}

function toGB(value, unit) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const gb = unit.toLowerCase() === 'tb' ? number * 1024 : number;
  return Math.round(gb * 100) / 100;
}

function firstMatch(text, patterns) {
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) return match;
  }
  return null;
}

function parseWorkloadDescription(rawText) {
  const text = String(rawText || '').trim();
  const fields = {
    users: null,
    template: null,
    storageGB: null,
    dataOutGB: null,
    needsOsControl: null,
    dataOnCampus: null,
  };
  const matched = [];
  const notes = [];

  if (!text) {
    return { fields, matched, notes: ['Type a short description first.'], text };
  }

  // ---- Users -------------------------------------------------------------
  const usersMatch = firstMatch(text, [
    /(\d[\d,]*)\s*(?:active\s+|monthly\s+|daily\s+)?(?:users|students|employees|staff|customers|members|people|seats|licen[cs]es|accounts)\b/i,
    /(\d[\d,]*)[-\s]user\b/i,
  ]);
  if (usersMatch) {
    const users = parseCount(usersMatch[1]);
    if (users !== null) {
      fields.users = Math.round(users);
      matched.push({ field: 'users', value: fields.users, evidence: usersMatch[0] });
    }
  }

  // ---- Storage -----------------------------------------------------------
  const storageMatch = firstMatch(text, [
    /(\d+(?:\.\d+)?)\s*(gb|tb)\s*(?:of\s+)?(?:storage|disk|database|db|files?|backups?|photos?|media|documents?)\b/i,
    /(?:storage|database|disk|files?)\s*(?:of|:|is|=)?\s*(\d+(?:\.\d+)?)\s*(gb|tb)\b/i,
  ]);
  if (storageMatch) {
    const storageGB = toGB(storageMatch[1], storageMatch[2]);
    if (storageGB !== null) {
      fields.storageGB = storageGB;
      matched.push({ field: 'storageGB', value: storageGB, evidence: storageMatch[0] });
    }
  }

  // ---- Data transfer out -------------------------------------------------
  const dataOutMatch = firstMatch(text, [
    /(\d+(?:\.\d+)?)\s*(gb|tb)\s*(?:of\s+)?(?:data[-\s]?out(?:bound)?|data\s+transfer|egress|bandwidth|downloads?|outbound\s+traffic|transfer)\b/i,
    /(?:data[-\s]?out(?:bound)?|data\s+transfer|egress|bandwidth|transfer)\s*(?:of|:|is|=)?\s*(\d+(?:\.\d+)?)\s*(gb|tb)\b/i,
  ]);
  if (dataOutMatch) {
    const dataOutGB = toGB(dataOutMatch[1], dataOutMatch[2]);
    if (dataOutGB !== null) {
      fields.dataOutGB = dataOutGB;
      matched.push({ field: 'dataOutGB', value: dataOutGB, evidence: dataOutMatch[0] });
    }
  }

  // ---- OS-level control --------------------------------------------------
  const osNegative = firstMatch(text, [
    /\b(?:no|not|without|don'?t need|do not need|doesn'?t need|never)\b[^.]{0,30}\b(?:os|operating system|root|server|ssh|infrastructure)\b/i,
  ]);
  const osPositive = firstMatch(text, [
    /\b(?:os[-\s]?level(?: control)?|root access|ssh access|operating system|kernel|install (?:my own |custom )?software|legacy (?:app|application|software)|full (?:server )?control|admin(?:istrator)? access|virtual machines?|vms?)\b/i,
  ]);
  if (osNegative) {
    fields.needsOsControl = false;
    matched.push({ field: 'needsOsControl', value: false, evidence: osNegative[0] });
  } else if (osPositive) {
    fields.needsOsControl = true;
    matched.push({ field: 'needsOsControl', value: true, evidence: osPositive[0] });
  }

  // ---- Data on campus ----------------------------------------------------
  const campusNegative = firstMatch(text, [
    /\bno\s+(?:on[-\s]?campus|data residency|campus)\s*(?:requirement|need|restriction)?\b/i,
    /\b(?:public cloud is (?:fine|ok|okay)|can (?:live|stay) (?:in|on) (?:the )?public cloud|anywhere in the cloud)\b/i,
  ]);
  const campusPositive = firstMatch(text, [
    /\b(?:on[-\s]?campus|campus[-\s]?only|within (?:the )?(?:college|campus)|inside (?:the )?(?:college|campus)|college premises|in (?:our|the) (?:college|server room)|stay (?:on|in) (?:the )?(?:college|campus)|data (?:must|should|has to) stay|private (?:network|servers?)|local server room)\b/i,
  ]);
  if (campusNegative) {
    fields.dataOnCampus = false;
    matched.push({ field: 'dataOnCampus', value: false, evidence: campusNegative[0] });
  } else if (campusPositive) {
    fields.dataOnCampus = true;
    matched.push({ field: 'dataOnCampus', value: true, evidence: campusPositive[0] });
  }

  // ---- Traffic template hint --------------------------------------------
  const foodHint = /\b(?:food|delivery|restaurant|meal|grocer(?:y|ies)|swiggy|zomato|dinner|lunch|evening peak|orders?)\b/i.exec(text);
  const campusHint = /\b(?:college|erp|campus|university|school|student portal|class hours|office hours|9 to 5|working hours)\b/i.exec(text);
  if (foodHint) {
    fields.template = 'food-delivery';
    matched.push({ field: 'template', value: 'food-delivery', evidence: foodHint[0] });
  } else if (campusHint) {
    fields.template = 'college-erp';
    matched.push({ field: 'template', value: 'college-erp', evidence: campusHint[0] });
  }

  const recognised = matched.length;
  if (recognised === 0) {
    notes.push('No workload details were recognised. Try: "College ERP for 800 students, 100 GB storage, 50 GB data out, no OS control needed, public cloud is fine."');
  } else {
    notes.push(`${recognised} field(s) filled from your description. Review and adjust them before you calculate.`);
  }
  if (fields.users === null) notes.push('Users not found. Add a phrase such as "800 users" so the SaaS cost can be estimated.');
  if (fields.storageGB === null) notes.push('Storage not found. Add a phrase such as "100 GB storage".');

  return { fields, matched, notes, text };
}

module.exports = { parseWorkloadDescription };
