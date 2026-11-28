import { getAttachmentPraxisHints, getWeaponMetaGuide } from '../data/metaGuide.js?v=12';
import {
  calculateAttachmentStats,
  DEFAULT_FILTERS,
  formatMoa,
  formatPct,
  formatWeight,
  optimizeLoadout,
} from './stats.js?v=12';

function avg(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function scoreInRange(value, values, lowerIsBetter) {
  if (values.length < 2) return 50;
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (Math.abs(max - min) < 1e-6) return 50;
  const norm = (value - min) / (max - min);
  return Math.round(clamp((lowerIsBetter ? 1 - norm : norm) * 100, 0, 100));
}

function classifyAxis(score, vsClassPct) {
  if (score <= 36 || vsClassPct <= -12) return 'weakness';
  if (score >= 66 || vsClassPct >= 12) return 'strength';
  return 'average';
}

export function diagnoseWeapon(weapon, allWeapons) {
  const sameClass = allWeapons.filter((w) => w.category === weapon.category);
  const peerPool = sameClass.length >= 2 ? sameClass : allWeapons;
  const meta = getWeaponMetaGuide(weapon);

  const peerVert = peerPool.map((w) => w.baseVerticalRecoil);
  const avgVert = avg(peerVert);
  const vertScore = scoreInRange(weapon.baseVerticalRecoil, peerVert, true);
  const vertVsPct = avgVert > 0 ? ((avgVert - weapon.baseVerticalRecoil) / avgVert) * 100 : 0;

  const peerHoriz = peerPool.map((w) => w.baseHorizontalRecoil);
  const avgHoriz = avg(peerHoriz);
  const horizScore = scoreInRange(weapon.baseHorizontalRecoil, peerHoriz, true);
  const horizVsPct = avgHoriz > 0 ? ((avgHoriz - weapon.baseHorizontalRecoil) / avgHoriz) * 100 : 0;

  const peerMoa = peerPool.map((w) => w.accuracyMoa);
  const avgMoa = avg(peerMoa);
  const moaScore = scoreInRange(weapon.accuracyMoa, peerMoa, true);
  const moaVsPct = avgMoa > 0 ? ((avgMoa - weapon.accuracyMoa) / avgMoa) * 100 : 0;

  const handlingComposite = (w) => w.effectiveAdsBase * 0.65 + (w.weight / 5) * 0.35;
  const peerHandling = peerPool.map(handlingComposite);
  const avgHandling = avg(peerHandling);
  const myHandling = handlingComposite(weapon);
  const handlingScore = scoreInRange(myHandling, peerHandling, true);
  const handlingVsPct = avgHandling > 0 ? ((avgHandling - myHandling) / avgHandling) * 100 : 0;
  const avgAds = avg(peerPool.map((w) => w.effectiveAdsBase));
  const avgWeight = avg(peerPool.map((w) => w.weight));

  const capPower = (w) => w.defaultMagCapacity * 0.55 + (w.dps / 15) * 0.45;
  const peerCapPower = peerPool.map(capPower);
  const avgCapPower = avg(peerCapPower);
  const myCapPower = capPower(weapon);
  const capScore = scoreInRange(myCapPower, peerCapPower, false);
  const capVsPct = avgCapPower > 0 ? ((myCapPower - avgCapPower) / avgCapPower) * 100 : 0;
  const avgMag = avg(peerPool.map((w) => w.defaultMagCapacity));

  const axes = [
    {
      id: 'verticalRecoil',
      label: 'Vertikaler Rückstoß',
      weaponValueLabel: weapon.baseVerticalRecoil.toFixed(2).replace('.', ','),
      classAvgLabel: `Ø ${avgVert.toFixed(2).replace('.', ',')}`,
      classScore: vertScore,
      vsClassPct: vertVsPct,
      status: classifyAxis(vertScore, vertVsPct),
      estimated: weapon.recoilEstimated,
      note: weapon.recoilEstimated ? 'Kein Recoil-Pattern in weapons.json (Fallback)' : null,
    },
    {
      id: 'horizontalRecoil',
      label: 'Horizontaler Rückstoß',
      weaponValueLabel: weapon.baseHorizontalRecoil.toFixed(2).replace('.', ','),
      classAvgLabel: `Ø ${avgHoriz.toFixed(2).replace('.', ',')}`,
      classScore: horizScore,
      vsClassPct: horizVsPct,
      status: classifyAxis(horizScore, horizVsPct),
      estimated: weapon.recoilEstimated,
      note: null,
    },
    {
      id: 'precisionMoa',
      label: 'Präzision (MOA)',
      weaponValueLabel: formatMoa(weapon.accuracyMoa),
      classAvgLabel: `Ø ${formatMoa(avgMoa)}`,
      classScore: moaScore,
      vsClassPct: moaVsPct,
      status: classifyAxis(moaScore, moaVsPct),
      estimated: weapon.accuracyEstimated,
      note: 'Kleinerer MOA-Wert = präzisere Grundstreuung',
    },
    {
      id: 'handlingAds',
      label: 'Handling (ADS & Gewicht)',
      weaponValueLabel: `${weapon.adsTimeEstimated ? '~' : ''}${weapon.effectiveAdsBase.toFixed(2).replace('.', ',')}s · ${formatWeight(weapon.weight)}`,
      classAvgLabel: `Ø ${avgAds.toFixed(2).replace('.', ',')}s · ${formatWeight(avgWeight)}`,
      classScore: handlingScore,
      vsClassPct: handlingVsPct,
      status: classifyAxis(handlingScore, handlingVsPct),
      estimated: weapon.adsTimeEstimated,
      note: weapon.adsTimeOutlier
        ? `Rohdaten-Ausreißer (${weapon.adsTimeRaw}s in weapons.json) → Klassen-Referenz genutzt`
        : weapon.adsTimeEstimated
          ? 'Basis-ADS geschätzt (fehlt in weapons.json)'
          : null,
    },
    {
      id: 'capacityWeight',
      label: 'Magazin & Feuerkraft',
      weaponValueLabel: `${weapon.defaultMagCapacity} Schuss · ${Math.round(weapon.dps)} DPS`,
      classAvgLabel: `Ø ${Math.round(avgMag)} Schuss`,
      classScore: capScore,
      vsClassPct: capVsPct,
      status: classifyAxis(capScore, capVsPct),
      estimated: weapon.rpmEstimated,
      note: null,
    },
  ];

  const weaknesses = axes
    .filter((a) => a.status === 'weakness')
    .sort((a, b) => a.classScore - b.classScore);
  const strengths = axes
    .filter((a) => a.status === 'strength')
    .sort((a, b) => b.classScore - a.classScore);

  const deficitVert = Math.max(8, 100 - vertScore);
  const deficitHoriz = Math.max(8, (100 - horizScore) * 1.15);
  const deficitSpread = Math.max(8, 100 - moaScore);
  const deficitAds = Math.max(8, 100 - handlingScore);

  const rawVert = Math.pow(deficitVert, 1.35);
  const rawHoriz = Math.pow(deficitHoriz, 1.35);
  const rawSpread = Math.pow(deficitSpread, 1.2);
  const rawAds = Math.pow(deficitAds, 1.35);
  const totalRaw = rawVert + rawHoriz + rawSpread + rawAds;

  const counterWeights = {
    verticalRecoil: Math.round((rawVert / totalRaw) * 92),
    horizontalRecoil: Math.round((rawHoriz / totalRaw) * 92),
    spread: Math.round((rawSpread / totalRaw) * 92),
    adsTime: Math.round((rawAds / totalRaw) * 92),
    equipSpeed: 4,
    sway: weapon.category === 'DMR' || weapon.category === 'Sniper' ? 12 : 4,
    valueFocus: 8,
  };

  const isFullAuto = weapon.fireModes.some((m) => m.toLowerCase().includes('auto'));
  const counterFilters = {
    ...DEFAULT_FILTERS,
    sightZoom:
      weapon.category === 'SMG'
        ? 'short'
        : (weapon.category === 'AR' || weapon.category === 'LMG') && isFullAuto
          ? 'mid'
          : weapon.category === 'Sniper'
            ? 'long'
            : 'any',
  };

  const counterBuild = optimizeLoadout(weapon, counterWeights, counterFilters, 'weighted');

  const severity = {
    vert: clamp((65 - vertScore) / 65, -0.4, 1),
    horiz: clamp((65 - horizScore) / 65, -0.4, 1),
    spread: clamp((65 - moaScore) / 65, -0.4, 1),
    ads: clamp((65 - handlingScore) / 65, -0.4, 1),
  };

  const evaluateSlot = (slotKey) => {
    const list = weapon.compatibleSlots[slotKey];
    const isAutoCategory =
      (weapon.category === 'AR' || weapon.category === 'SMG' || weapon.category === 'LMG') &&
      isFullAuto;

    const evaluated = list.map((att) => {
      const iso = calculateAttachmentStats(att, weapon.effectiveAdsBase);
      const praxisHints = getAttachmentPraxisHints(att, weapon, meta);
      const isCommunityFavorite = Boolean(
        meta && meta.favoriteKeywords.some((kw) => att.name.toLowerCase().includes(kw.toLowerCase()))
      );

      const pros = [];
      const cons = [];

      if (att.isSuppressor) pros.push('Schallgedämpft & weniger Mündungsblitz');
      if (att.type === 'Bipod') pros.push('Zweibein: extreme Stabilität im Liegen');
      if (att.slotKey === 'magazine' && att.magazineCapacity !== null) {
        const diff = att.magazineCapacity - weapon.defaultMagCapacity;
        if (diff > 0) pros.push(`+${diff} Schuss (${att.magazineCapacity} gesamt)`);
        if (diff < 0) cons.push(`${diff} Schuss (${att.magazineCapacity} gesamt)`);
      }

      const classifyStat = (pct, name, lowerIsBetter) => {
        const rounded = Math.round(pct);
        if (rounded === 0) return;
        const isGood = lowerIsBetter ? rounded < 0 : rounded > 0;
        const text = `${formatPct(rounded)} ${name}`;
        if (isGood) pros.push(text);
        else cons.push(text);
      };

      classifyStat(iso.verticalRecoilPct, 'Vert. Recoil', true);
      classifyStat(iso.horizontalRecoilPct, 'Horiz. Recoil', true);
      classifyStat(iso.spreadPct, 'Spread', true);
      classifyStat(iso.adsTimePct, 'ADS-Zeit', true);
      classifyStat(iso.equipSpeedPct, 'Equip-Tempo', false);
      classifyStat(iso.swayPct, 'Sway', true);

      if (att.weight >= 0.5) cons.push(`Hohes Gewicht (${formatWeight(att.weight)})`);

      const contrib = (gainPct, sev) => {
        if (gainPct > 0) return gainPct * (1 + Math.max(0, sev) * 1.2);
        return gainPct * (sev > 0 ? 1.15 + sev * 1.25 : 0.7);
      };

      let fitScore =
        contrib(-iso.verticalRecoilPct, severity.vert) +
        contrib(-iso.horizontalRecoilPct, severity.horiz) * 1.15 +
        contrib(-iso.spreadPct, severity.spread) * 0.9 +
        contrib(-iso.adsTimePct, severity.ads) * 1.05 +
        iso.equipSpeedPct * 0.35 +
        -iso.swayPct * (weapon.category === 'DMR' || weapon.category === 'Sniper' ? 0.65 : 0.25);

      if (att.slotKey === 'sight' && isAutoCategory && (att.zoom ?? 1.2) >= 3) fitScore -= 14;
      if (att.type === 'Bipod' && att.modifiers.length === 0) {
        fitScore +=
          weapon.category === 'DMR' || weapon.category === 'LMG' || weapon.category === 'Sniper'
            ? 22
            : 8;
      }
      if (att.slotKey === 'magazine' && weapon.category === 'AR' && (att.magazineCapacity ?? 0) >= 50) {
        fitScore -= 10;
      }
      if (att.isSuppressor) fitScore += 4;

      const worsensWeakAds = iso.adsTimePct >= 8 && severity.ads > 0.25;
      const worsensWeakVert = iso.verticalRecoilPct >= 5 && severity.vert > 0.2;
      const worsensWeakHoriz = iso.horizontalRecoilPct >= 4 && severity.horiz > 0.2;
      const screenShakeRisk =
        att.slotKey === 'sight' && isAutoCategory && (att.zoom ?? 1.2) >= 3;

      let verdict;
      let verdictLabel;
      if (fitScore >= 18 && !worsensWeakAds && !screenShakeRisk) {
        verdict = 'ideal';
        verdictLabel = 'Ideal (behebt Schwäche)';
      } else if (fitScore <= -6 || worsensWeakVert || worsensWeakHoriz || screenShakeRisk) {
        verdict = 'risky';
        verdictLabel = 'Riskant (verstärkt Schwäche)';
      } else if (fitScore >= 4) {
        verdict = 'balanced';
        verdictLabel = 'Guter Kompromiss';
      } else {
        verdict = 'neutral';
        verdictLabel = 'Neutral / Situativ';
      }

      let reason;
      if (att.type === 'Bipod' && att.modifiers.length === 0) {
        reason =
          weapon.category === 'DMR' || weapon.category === 'LMG' || weapon.category === 'Sniper'
            ? `Stark für ${weapon.name}: beruhigt im Liegen den Rückstoß massiv (API-Zahlen fehlen noch).`
            : 'Situatives Zweibein für liegende Positionen ohne Basis-Malus.';
      } else if (screenShakeRisk) {
        reason = `${att.zoom}x Zoom erzeugt auf einer vollautomatischen ${weapon.category} starkes Screen Shake im Dauerfeuer.`;
      } else if (worsensWeakAds) {
        reason = `Achtung: +${Math.round(iso.adsTimePct)} % ADS verstärkt das ohnehin träge Handling von ${weapon.name}.`;
      } else if (worsensWeakVert) {
        reason = `Erhöht den vertikalen Rückstoß (${formatPct(iso.verticalRecoilPct)}) trotz bestehender Recoil-Schwäche.`;
      } else if (iso.verticalRecoilPct <= -15 && severity.vert > 0.15) {
        reason = `Trifft die vertikale Rückstoß-Schwäche direkt (${formatPct(iso.verticalRecoilPct)} Vert. Recoil).`;
      } else if (iso.horizontalRecoilPct <= -15 && severity.horiz > 0.15) {
        reason = `Zähmt die seitliche Streuung effektiv (${formatPct(iso.horizontalRecoilPct)} Horiz. Recoil).`;
      } else if (iso.adsTimePct <= -8 && severity.ads > 0.1) {
        reason = `Beschleunigt das träge Handling spürbar (${formatPct(iso.adsTimePct)} ADS-Zeit).`;
      } else if (iso.adsTimePct > 0 && severity.ads <= 0 && fitScore >= 12) {
        reason = `Guter Trade-off: Das schnelle Handling von ${weapon.name} fängt ${formatPct(iso.adsTimePct)} ADS problemlos ab.`;
      } else if (pros.length > 0 && cons.length === 0) {
        reason = `Reines Upgrade ohne direkte Stat-Nachteile (${pros[0]}).`;
      } else if (pros.length > 0) {
        reason = `Solider Allround-Effekt (${pros.slice(0, 2).join(', ')}).`;
      } else {
        reason = 'Keine numerischen Stat-Änderungen in den Spieldaten hinterlegt.';
      }

      return {
        attachment: att,
        slotKey,
        fitScore: Math.round(fitScore * 10) / 10,
        verdict,
        verdictLabel,
        pros,
        cons,
        reason,
        praxisHints,
        isCommunityFavorite,
      };
    });

    evaluated.sort((a, b) => b.fitScore - a.fitScore);
    return evaluated;
  };

  const slotEvaluations = {
    sight: evaluateSlot('sight'),
    muzzle: evaluateSlot('muzzle'),
    underbarrel: evaluateSlot('underbarrel'),
    magazine: evaluateSlot('magazine'),
  };

  const slotReasons = { sight: '', muzzle: '', underbarrel: '', magazine: '' };
  for (const slot of ['sight', 'muzzle', 'underbarrel', 'magazine']) {
    const picked = counterBuild.optimalLoadout[slot];
    if (!picked) {
      slotReasons[slot] =
        weapon.compatibleSlots[slot].length === 0
          ? 'Slot nicht verfügbar.'
          : 'Werkstandard hält Handling & Kosten optimal.';
    } else {
      const match = slotEvaluations[slot].find((e) => e.attachment.idLower === picked.idLower);
      slotReasons[slot] = match?.reason ?? 'Optimaler Beitrag zur Gesamtbalance.';
    }
  }

  let summaryHeadline;
  let summaryText;
  if (weapon.unableToEquipAttachments) {
    summaryHeadline = 'Feste Plattform ohne Aufsatz-Slots';
    summaryText = `${weapon.name} akzeptiert laut Spieldaten keine Optiken, Griffe oder Mündungen. Fokus liegt auf Positionierung, Feuermodus und Munitionswahl.`;
  } else if (weaknesses.length > 0) {
    const topWeak = weaknesses
      .slice(0, 2)
      .map((w) => w.label)
      .join(' & ');
    summaryHeadline = `Fokus auf Ausgleich: ${topWeak}`;
    const strengthPart =
      strengths.length > 0
        ? ` Gleichzeitig bietet die Stärke bei „${strengths[0].label}“ Puffer für gezielte Trade-offs.`
        : '';
    summaryText = `Im Vergleich zum ${weapon.category}-Klassenschnitt liegen die größten Defizite bei ${topWeak}.${strengthPart}`;
  } else if (strengths.length > 0) {
    summaryHeadline = `Ausgewogene Plattform mit Stärke bei ${strengths[0].label}`;
    summaryText = `${weapon.name} zeigt keine gravierenden Schwächen im ${weapon.category}-Vergleich – du kannst gezielt nach Spielstil (Laser, ADS oder Stealth) spezialisieren.`;
  } else {
    summaryHeadline = `Solides ${weapon.category}-Mittelfeld`;
    summaryText = `Alle Basiswerte liegen nah am ${weapon.category}-Klassendurchschnitt – ausgewogene Allround-Aufsätze bringen den höchsten Netto-Gewinn.`;
  }

  return {
    weapon,
    classCount: peerPool.length,
    axes,
    weaknesses,
    strengths,
    summaryHeadline,
    summaryText,
    counterWeights,
    counterBuild,
    slotReasons,
    slotEvaluations,
  };
}
