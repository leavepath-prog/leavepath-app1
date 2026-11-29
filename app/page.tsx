'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';

type TabKey = 'overview' | 'timeline' | 'rtw' | 'letter';
type PatternKey = '5days' | '4days' | 'compressed' | '3days';

const GBP = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
});

function formatGBP(val: number) {
  return GBP.format(Math.round(val));
}

function formatMonthLabel(ymStr: string, offsetMonths = 0) {
  const [yearStr, monthStr] = ymStr.split('-');
  const d = new Date(Number(yearStr), Number(monthStr) - 1 + offsetMonths, 1);
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

function formatFullMonthLabel(ymStr: string, offsetMonths = 0) {
  const [yearStr, monthStr] = ymStr.split('-');
  const d = new Date(Number(yearStr), Number(monthStr) - 1 + offsetMonths, 1);
  return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

function calcAnnualNetPay(grossSalary: number, pensionPct: number) {
  const pensionContrib = grossSalary * (pensionPct / 100);
  const adjustedNet = Math.max(0, grossSalary - pensionContrib);

  let personalAllowance = 12570;
  if (adjustedNet > 100000) {
    personalAllowance = Math.max(0, 12570 - (adjustedNet - 100000) / 2);
  }

  const taxable = Math.max(0, adjustedNet - personalAllowance);
  const basicBand = 37700;
  const higherThreshold = 125140 - personalAllowance;

  let tax = 0;
  if (taxable <= basicBand) {
    tax = taxable * 0.2;
  } else if (taxable <= higherThreshold) {
    tax = basicBand * 0.2 + (taxable - basicBand) * 0.4;
  } else {
    tax =
      basicBand * 0.2 +
      (higherThreshold - basicBand) * 0.4 +
      (taxable - higherThreshold) * 0.45;
  }

  let ni = 0;
  if (adjustedNet > 12570) {
    const mainNiBand = Math.min(adjustedNet, 50270) - 12570;
    const upperNiBand = Math.max(0, adjustedNet - 50270);
    ni = mainNiBand * 0.08 + upperNiBand * 0.02;
  }

  const annualNet = Math.max(0, adjustedNet - tax - ni);
  return {
    adjustedNet,
    annualNet,
    monthlyNet: annualNet / 12,
  };
}

export default function PlanDashboardPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [userName, setUserName] = useState('Issy');
  const [leaveStartMonth, setLeaveStartMonth] = useState('2027-05');
  const [fullPayWeeks, setFullPayWeeks] = useState(18);
  const [partnerMonthlyNet, setPartnerMonthlyNet] = useState(2500);

  // Interactive Sandbox Sliders
  const [leaveMonths, setLeaveMonths] = useState(12);
  const [leavePot, setLeavePot] = useState(5000);
  const [kitDays, setKitDays] = useState(6);
  const [holidayDays, setHolidayDays] = useState(18);
  const [grossSalary, setGrossSalary] = useState(105000);
  const [pensionPct, setPensionPct] = useState(0);

  // RTW & Flex Letter state
  const [nurseryDays, setNurseryDays] = useState(3);
  const nurseryDailyRate = 78;
  const [selectedPatternKey, setSelectedPatternKey] = useState<PatternKey>('4days');
  const [nonWorkingDay, setNonWorkingDay] = useState('Fridays');
  const [managerName, setManagerName] = useState('');

  // Modal & Toast state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [draftName, setDraftName] = useState('Issy');
  const [draftStart, setDraftStart] = useState('2027-05');
  const [draftPartner, setDraftPartner] = useState(2500);
  const [draftFullWeeks, setDraftFullWeeks] = useState(18);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>({
    't-pot': true,
    't-matb1': false,
    't-cb': false,
    't-kit1': false,
    't-kit2': false,
    't-flex': false,
  });

  function triggerToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  }

  // Dynamic 2026/27 (£194.32/wk) vs April 2027+ (£201.11/wk) SMP Rate
  const smpWeekly = useMemo(() => {
    const [y, m] = leaveStartMonth.split('-').map(Number);
    if (y > 2027 || (y === 2027 && m >= 4)) return 201.11;
    return 194.32;
  }, [leaveStartMonth]);

  const metrics = useMemo(() => {
    const leaveWeeks = Math.round((leaveMonths / 12) * 52);
    const userPay = calcAnnualNetPay(grossSalary, pensionPct);
    const baselineHouseholdMonthly = userPay.monthlyNet + partnerMonthlyNet;

    const dailyNetRate = userPay.annualNet / 260;
    const kitBoostNet = kitDays * dailyNetRate;
    const holidayBoostNet = holidayDays * dailyNetRate;
    const totalBoostNet = kitBoostNet + holidayBoostNet;

    const isUnderCliff = userPay.adjustedNet <= 100000;
    const overBy = Math.max(0, userPay.adjustedNet - 100000);

    const fullWeeksTaken = Math.min(leaveWeeks, fullPayWeeks);
    const smpWeeksTaken = Math.max(0, Math.min(leaveWeeks - fullWeeksTaken, 21));
    const unpaidWeeksTaken = Math.max(0, leaveWeeks - fullWeeksTaken - smpWeeksTaken);

    const userFullPayNet = (fullWeeksTaken / 52) * userPay.annualNet;
    const userSmpNet = smpWeeksTaken * smpWeekly;
    const partnerLeaveNet = leaveMonths * partnerMonthlyNet;
    const totalLeaveHouseholdNet = userFullPayNet + userSmpNet + totalBoostNet + partnerLeaveNet;

    const targetMonthlySpend = baselineHouseholdMonthly * 0.8;
    const smpPlusUnpaidMonths = Math.max(
      0,
      leaveMonths - Math.round((fullWeeksTaken / 52) * 12)
    );
    const avgDipMonthlyIncome =
      smpPlusUnpaidMonths > 0
        ? (userSmpNet + totalBoostNet + smpPlusUnpaidMonths * partnerMonthlyNet) /
          smpPlusUnpaidMonths
        : baselineHouseholdMonthly;

    const estimatedDrawdown = Math.max(
      0,
      Math.round((targetMonthlySpend - avgDipMonthlyIncome) * smpPlusUnpaidMonths)
    );
    const potRemaining = leavePot - estimatedDrawdown;

    const lowestMonthNet =
      unpaidWeeksTaken > 0 ? partnerMonthlyNet : partnerMonthlyNet + smpWeekly * 4.33;

    return {
      leaveWeeks,
      userPay,
      baselineHouseholdMonthly,
      kitBoostNet,
      holidayBoostNet,
      totalBoostNet,
      isUnderCliff,
      overBy,
      fullWeeksTaken,
      smpWeeksTaken,
      unpaidWeeksTaken,
      totalLeaveHouseholdNet,
      estimatedDrawdown,
      potRemaining,
      lowestMonthNet,
    };
  }, [
    leaveMonths,
    grossSalary,
    pensionPct,
    partnerMonthlyNet,
    kitDays,
    holidayDays,
    fullPayWeeks,
    smpWeekly,
    leavePot,
  ]);

  const rtwOptions = useMemo(() => {
    function calcMonthlyNetNursery(patternUnderCliff: boolean) {
      const weeklyGross = nurseryDays * nurseryDailyRate;
      const annualGross = weeklyGross * 51;
      if (!patternUnderCliff) return annualGross / 12;
      const fundedHoursAnnual = 30 * 38;
      const hourlyEquivalent = nurseryDailyRate / 10;
      const afterFundedHours = Math.max(0, annualGross - fundedHoursAnnual * hourlyEquivalent);
      const tfcSavings = Math.min(2000, afterFundedHours * 0.2);
      return Math.max(0, (afterFundedHours - tfcSavings) / 12);
    }

    const patterns: {
      key: PatternKey;
      title: string;
      subtitle: string;
      fte: number;
      extraDaysOff: number;
    }[] = [
      {
        key: '5days',
        title: '5 Days (Full-Time)',
        subtitle: '100% salary • Standard 5-day week',
        fte: 1.0,
        extraDaysOff: 0,
      },
      {
        key: '4days',
        title: '4 Days (80% Pay)',
        subtitle: '80% salary • 1 extra day off every week',
        fte: 0.8,
        extraDaysOff: 46,
      },
      {
        key: 'compressed',
        title: 'Compressed 4 Days (100% Pay)',
        subtitle: '100% salary compressed across 4 days',
        fte: 1.0,
        extraDaysOff: 46,
      },
      {
        key: '3days',
        title: '3 Days (60% Pay)',
        subtitle: '60% salary • 2 extra days off every week',
        fte: 0.6,
        extraDaysOff: 92,
      },
    ];

    const ftPay = calcAnnualNetPay(grossSalary, pensionPct);
    const ftNursery = calcMonthlyNetNursery(ftPay.adjustedNet <= 100000);
    const ftNetAfterChildcare = ftPay.monthlyNet + partnerMonthlyNet - ftNursery;

    const computed = patterns.map((p) => {
      const patternGross = grossSalary * p.fte;
      const pay = calcAnnualNetPay(patternGross, pensionPct);
      const underCliff = pay.adjustedNet <= 100000;
      const nurseryMonthly = calcMonthlyNetNursery(underCliff);
      const netAfterChildcare = pay.monthlyNet + partnerMonthlyNet - nurseryMonthly;
      const annualDiff = (netAfterChildcare - ftNetAfterChildcare) * 12;
      const impactPerExtraDay = p.extraDaysOff > 0 ? annualDiff / p.extraDaysOff : 0;

      return {
        ...p,
        patternGross,
        nurseryMonthly,
        netAfterChildcare,
        impactPerExtraDay,
      };
    });

    const bestCashflow = Math.max(...computed.map((c) => c.netAfterChildcare));
    return computed.map((c) => ({
      ...c,
      isBest: Math.abs(c.netAfterChildcare - bestCashflow) < 1,
    }));
  }, [grossSalary, pensionPct, partnerMonthlyNet, nurseryDays]);

  function applyPensionFix() {
    if (grossSalary <= 100000) return;
    const neededPct = Math.min(15, Math.ceil(((grossSalary - 100000) / grossSalary) * 100));
    setPensionPct(neededPct);
    triggerToast(`Pension sacrifice set to ${neededPct}% — childcare support unlocked!`);
  }

  function resetDefaults() {
    setLeaveMonths(12);
    setLeavePot(5000);
    setKitDays(6);
    setHolidayDays(18);
    setGrossSalary(105000);
    setPensionPct(0);
    setNurseryDays(3);
    triggerToast('Sandbox reset to default plan values');
  }

  function openEditModal() {
    setDraftName(userName);
    setDraftStart(leaveStartMonth);
    setDraftPartner(partnerMonthlyNet);
    setDraftFullWeeks(fullPayWeeks);
    setIsEditOpen(true);
  }

  function saveEditModal() {
    setUserName(draftName.trim() || 'Issy');
    setLeaveStartMonth(draftStart || '2027-05');
    setPartnerMonthlyNet(Math.max(0, Number(draftPartner) || 0));
    setFullPayWeeks(Math.max(0, Math.min(52, Number(draftFullWeeks) || 0)));
    setIsEditOpen(false);
    triggerToast(`Updated ${draftName.trim() || 'Issy'}’s LeavePath Plan`);
  }

  function copyFlexLetter() {
    const returnDateStr = formatFullMonthLabel(leaveStartMonth, leaveMonths);
    const recipient = managerName.trim() || '[Line Manager Name]';
    const sender = userName.trim() || 'Issy';

    const patternText: Record<PatternKey, string> = {
      '4days': `a reduction from 5 days (1.0 FTE) to 4 days per week (0.8 FTE), with ${nonWorkingDay} as my regular non-working day`,
      compressed: `a compressed hours arrangement, working my full-time hours across 4 days per week with ${nonWorkingDay} as my non-working day`,
      '3days': `a reduction from 5 days (1.0 FTE) to 3 days per week (0.6 FTE), with ${nonWorkingDay} as my regular non-working days`,
      '5days': `a 4 days per week (0.8 FTE) working pattern with ${nonWorkingDay} as my regular non-working day`,
    };

    const letter = `To: ${recipient} | Subject: Statutory Flexible Working Request

Dear ${recipient},

I am writing to make a formal statutory request under the Employment Rights Act 1996 to change my working pattern upon my return from parental leave in ${returnDateStr}.

Proposed Working Pattern: I would like to request ${patternText[selectedPatternKey]}. I am very happy to discuss alternative day combinations if that better supports team coverage.

Managing Workload & Handover: Ahead of my return, I will set up a clear handover tracker and align key stakeholder check-ins within my working days so deliverables remain seamless.

I would welcome the opportunity to discuss this at a convenient time. Thank you for considering my request.

Yours sincerely,
${sender}`;

    navigator.clipboard.writeText(letter).then(
      () => triggerToast('Flexible Working letter copied to clipboard!'),
      () => triggerToast('Could not copy automatically — please select and copy the text.')
    );
  }

  const cleanName = userName.trim() || 'Your';
  const planTitle = cleanName === 'Your' ? 'Your LeavePath Plan' : `${cleanName}’s LeavePath Plan`;

  const usedPct =
    leavePot > 0 ? Math.min(100, Math.round((metrics.estimatedDrawdown / leavePot) * 100)) : 0;
  const bufferPct = leavePot > 0 ? Math.max(0, 100 - usedPct) : 100;

  return (
    <div style={s.outerBg}>
      <div style={s.appShell}>
        {/* Sticky Top Bar */}
        <header style={s.header}>
          <div style={s.headerTop}>
            <div style={s.headerBrandGroup}>
              <Link href="/" style={s.logoBadge} title="Back to LeavePath Home">
                L
              </Link>
              <div>
                <h1 style={s.planTitle}>{planTitle}</h1>
                <p style={s.planSubtitle}>
                  Starts {formatFullMonthLabel(leaveStartMonth, 0)} • {leaveMonths} Months • UK Rules
                </p>
              </div>
            </div>

            <div style={s.headerBtns}>
              <button type="button" onClick={openEditModal} style={s.btnOutline}>
                Edit Plan
              </button>
              <button type="button" onClick={() => window.print()} style={s.btnPrimarySmall}>
                Export PDF
              </button>
            </div>
          </div>

          <div style={s.baselineStrip}>
            <span style={{ color: '#64748B', fontWeight: 500 }}>Current Pre-Leave Baseline</span>
            <span style={{ color: '#0F172A', fontWeight: 700 }}>
              {formatGBP(metrics.baselineHouseholdMonthly)} / mo net
            </span>
          </div>
        </header>

        {toastMsg && <div style={s.toast}>{toastMsg}</div>}

        <main style={s.main}>
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div style={s.stack}>
              {/* Dedicated Leave Pot Card */}
              <div style={{ ...s.card, border: '2px solid rgba(19, 78, 74, 0.22)' }}>
                <div style={s.rowBetweenStart}>
                  <div>
                    <span style={s.eyebrowTeal}>Dedicated parental leave savings pot</span>
                    <p style={s.mutedSmall}>
                      Ring-fenced leave fund • Everyday &amp; emergency savings untouched
                    </p>
                  </div>
                  <span
                    style={
                      metrics.potRemaining >= 0
                        ? s.pillGreen
                        : s.pillAmber
                    }
                  >
                    {metrics.potRemaining >= 0
                      ? `Buffer Safe • ${formatGBP(metrics.potRemaining)} left`
                      : `Shortfall • Top up ${formatGBP(Math.abs(metrics.potRemaining))}`}
                  </span>
                </div>

                <div style={{ marginTop: 12, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span style={s.heroNumber}>{formatGBP(leavePot)}</span>
                  <span style={{ fontSize: 12, color: '#64748B', fontWeight: 500 }}>
                    ring-fenced
                  </span>
                </div>

                {/* Progress Bar */}
                <div style={s.meterTrack}>
                  <div
                    style={{
                      width: `${metrics.potRemaining >= 0 ? usedPct : 100}%`,
                      height: '100%',
                      backgroundColor: metrics.potRemaining >= 0 ? '#D97706' : '#B45309',
                      transition: 'width 0.25s ease',
                    }}
                  />
                  {metrics.potRemaining >= 0 && (
                    <div
                      style={{
                        width: `${bufferPct}%`,
                        height: '100%',
                        backgroundColor: '#10B981',
                        transition: 'width 0.25s ease',
                      }}
                    />
                  )}
                </div>

                <div style={{ ...s.rowBetween, marginTop: 8, fontSize: 12 }}>
                  <span style={{ color: '#475569' }}>
                    <strong style={{ color: '#0F172A' }}>
                      {formatGBP(metrics.estimatedDrawdown)}
                    </strong>{' '}
                    drawn in dip
                  </span>
                  <span
                    style={{
                      fontWeight: 600,
                      color: metrics.potRemaining >= 0 ? '#065F46' : '#B45309',
                    }}
                  >
                    {metrics.potRemaining >= 0
                      ? `${formatGBP(metrics.potRemaining)} buffer remaining`
                      : `${formatGBP(Math.abs(metrics.potRemaining))} extra needed`}
                  </span>
                </div>

                <div
                  style={
                    metrics.potRemaining >= 0
                      ? s.calloutGreen
                      : s.calloutAmber
                  }
                >
                  {metrics.potRemaining >= 0 ? (
                    <>
                      Your {leaveMonths}-month plan is funded. Your dedicated leave fund absorbs
                      the dip with <strong>{formatGBP(metrics.potRemaining)} to spare</strong>
                      —leaving household savings untouched.
                    </>
                  ) : (
                    <>
                      To protect your everyday savings, aim to add{' '}
                      <strong>{formatGBP(Math.abs(metrics.potRemaining))}</strong> to your
                      dedicated leave pot (or add KIT days) before the unpaid tail.
                    </>
                  )}
                </div>
              </div>

              {/* Live Plan Sandbox */}
              <div style={s.card}>
                <div style={s.rowBetween}>
                  <div>
                    <h2 style={s.cardHeading}>Live Plan Sandbox</h2>
                    <p style={s.mutedSmall}>Slide any lever to test how your cashflow shifts</p>
                  </div>
                  <button type="button" onClick={resetDefaults} style={s.resetLink}>
                    Reset
                  </button>
                </div>

                <div style={{ ...s.stack, marginTop: 14 }}>
                  {/* Leave Length */}
                  <div>
                    <div style={{ ...s.rowBetween, fontSize: 12, marginBottom: 4 }}>
                      <label htmlFor="leaveMonths" style={s.labelBold}>
                        Leave Length
                      </label>
                      <span style={s.pillGreen}>
                        {leaveMonths} months ({metrics.leaveWeeks} wks)
                      </span>
                    </div>
                    <input
                      id="leaveMonths"
                      type="range"
                      min={6}
                      max={12}
                      step={1}
                      value={leaveMonths}
                      onChange={(e) => setLeaveMonths(Number(e.target.value))}
                      style={s.slider}
                    />
                  </div>

                  {/* Dedicated Leave Pot */}
                  <div>
                    <div style={{ ...s.rowBetween, fontSize: 12, marginBottom: 4 }}>
                      <label htmlFor="leavePot" style={s.labelBold}>
                        Dedicated Leave Pot (£)
                      </label>
                      <span style={{ fontWeight: 700, color: '#0F172A' }}>
                        {formatGBP(leavePot)}
                      </span>
                    </div>
                    <input
                      id="leavePot"
                      type="range"
                      min={0}
                      max={15000}
                      step={250}
                      value={leavePot}
                      onChange={(e) => setLeavePot(Number(e.target.value))}
                      style={s.slider}
                    />
                  </div>

                  {/* KIT Days */}
                  <div>
                    <div style={{ ...s.rowBetween, fontSize: 12, marginBottom: 4 }}>
                      <label htmlFor="kitDays" style={s.labelBold}>
                        KIT Days Used (max 10)
                      </label>
                      <span style={s.pillGreen}>
                        {kitDays} days • +{formatGBP(metrics.kitBoostNet)} net boost
                      </span>
                    </div>
                    <input
                      id="kitDays"
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={kitDays}
                      onChange={(e) => setKitDays(Number(e.target.value))}
                      style={s.slider}
                    />
                  </div>

                  {/* Holiday Carryover */}
                  <div>
                    <div style={{ ...s.rowBetween, fontSize: 12, marginBottom: 4 }}>
                      <label htmlFor="holidayDays" style={s.labelBold}>
                        Accrued Holiday Carryover
                      </label>
                      <span style={s.pillGreen}>
                        {holidayDays} days • +{formatGBP(metrics.holidayBoostNet)} net boost
                      </span>
                    </div>
                    <input
                      id="holidayDays"
                      type="range"
                      min={0}
                      max={25}
                      step={1}
                      value={holidayDays}
                      onChange={(e) => setHolidayDays(Number(e.target.value))}
                      style={s.slider}
                    />
                  </div>

                  {/* £100k Childcare Threshold Simulator */}
                  <div style={{ borderTop: '1px solid #E7E5E0', paddingTop: 12 }}>
                    <div style={{ ...s.rowBetween, marginBottom: 10 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#1E293B' }}>
                        £100k Childcare Threshold Simulator
                      </span>
                      <span style={metrics.isUnderCliff ? s.pillGreen : s.pillAmber}>
                        {metrics.isUnderCliff ? 'Under £100k • Unlocked' : 'Over £100k • Action Needed'}
                      </span>
                    </div>

                    <div style={s.twoCol}>
                      <div>
                        <label htmlFor="grossSalary" style={s.inputLabel}>
                          Your Gross Salary (£)
                        </label>
                        <input
                          id="grossSalary"
                          type="number"
                          min={20000}
                          max={250000}
                          step={1000}
                          value={grossSalary}
                          onChange={(e) => setGrossSalary(Math.max(0, Number(e.target.value) || 0))}
                          style={s.input}
                        />
                      </div>

                      <div>
                        <div style={{ ...s.rowBetween, marginBottom: 4 }}>
                          <label htmlFor="pensionPct" style={s.inputLabel}>
                            Pension Sacrifice
                          </label>
                          <span style={{ fontSize: 11, fontWeight: 700 }}>{pensionPct}%</span>
                        </div>
                        <input
                          id="pensionPct"
                          type="range"
                          min={0}
                          max={15}
                          step={1}
                          value={pensionPct}
                          onChange={(e) => setPensionPct(Number(e.target.value))}
                          style={{ ...s.slider, marginTop: 10 }}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        ...(metrics.isUnderCliff ? s.calloutGreen : s.calloutAmber),
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div>
                        {metrics.isUnderCliff ? (
                          <>
                            Adjusted Net Income is{' '}
                            <strong>{formatGBP(metrics.userPay.adjustedNet)}</strong> — 30 UK
                            funded hours &amp; 20% Tax-Free Childcare are unlocked.
                          </>
                        ) : (
                          <>
                            Adjusted Net Income is{' '}
                            <strong>{formatGBP(metrics.userPay.adjustedNet)}</strong> — losing
                            ~£6,500/yr in childcare support.
                          </>
                        )}
                      </div>

                      {!metrics.isUnderCliff && (
                        <button type="button" onClick={applyPensionFix} style={s.amberBtn}>
                          Apply Pension Fix
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2x2 Bento KPIs */}
              <div style={s.twoCol}>
                <div style={s.card}>
                  <span style={s.kpiLabel}>Total Leave Net Pay</span>
                  <div style={s.kpiValueTeal}>{formatGBP(metrics.totalLeaveHouseholdNet)}</div>
                  <p style={s.kpiSub}>Across {metrics.leaveWeeks} weeks of leave</p>
                </div>

                <div style={s.card}>
                  <span style={s.kpiLabel}>Lowest Monthly Pay</span>
                  <div style={s.kpiValueAmber}>{formatGBP(metrics.lowestMonthNet)}</div>
                  <p style={s.kpiSub}>Household net in unpaid tail</p>
                </div>

                <div style={{ ...s.card, backgroundColor: '#F2F9F6' }}>
                  <span style={{ ...s.kpiLabel, color: '#134E4A' }}>KIT + Holiday Boost</span>
                  <div style={s.kpiValueTeal}>+{formatGBP(metrics.totalBoostNet)}</div>
                  <p style={s.kpiSub}>Net extra cash added to leave</p>
                </div>

                <div style={s.card}>
                  <span style={s.kpiLabel}>Adjusted Net Income</span>
                  <div style={s.kpiValueDark}>{formatGBP(metrics.userPay.adjustedNet)}</div>
                  <p
                    style={{
                      ...s.kpiSub,
                      color: metrics.isUnderCliff ? '#065F46' : '#B45309',
                      fontWeight: 600,
                    }}
                  >
                    {metrics.isUnderCliff
                      ? 'Childcare support eligible'
                      : `${formatGBP(metrics.overBy)} over £100k threshold`}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TIMELINE */}
          {activeTab === 'timeline' && (
            <div style={s.stack}>
              <div style={s.card}>
                <div style={s.rowBetweenStart}>
                  <div>
                    <h2 style={s.cardHeading}>Your Leave Roadmap</h2>
                    <p style={s.mutedSmall}>
                      Starts directly on <strong>{formatFullMonthLabel(leaveStartMonth, 0)}</strong>{' '}
                      (Month 1)
                    </p>
                  </div>
                  <span style={s.pillGreen}>
                    {metrics.fullWeeksTaken}w Full • {metrics.smpWeeksTaken}w SMP •{' '}
                    {metrics.unpaidWeeksTaken}w Unpaid
                  </span>
                </div>

                <div style={{ ...s.meterTrack, marginTop: 14, gap: 2 }}>
                  <div style={{ width: '35%', height: '100%', backgroundColor: '#134E4A' }} />
                  <div style={{ width: '40%', height: '100%', backgroundColor: '#0D9488' }} />
                  <div style={{ width: '25%', height: '100%', backgroundColor: '#D97706' }} />
                </div>
                <div style={{ ...s.rowBetween, fontSize: 10, color: '#64748B', marginTop: 6 }}>
                  <span>Wks 1–{metrics.fullWeeksTaken}: 100% Pay</span>
                  <span>SMP (£{smpWeekly}/wk)</span>
                  <span>Unpaid Tail</span>
                </div>
              </div>

              {/* Phase 1 */}
              <div style={s.card}>
                <div style={s.rowBetween}>
                  <span style={s.pillGreen}>
                    Months 1–4 ({formatMonthLabel(leaveStartMonth, 0)} –{' '}
                    {formatMonthLabel(leaveStartMonth, 3)})
                  </span>
                  <strong style={{ fontSize: 15 }}>
                    {formatGBP(metrics.baselineHouseholdMonthly)} / mo
                  </strong>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: '8px 0 4px' }}>
                  100% Company Pay ({metrics.fullWeeksTaken} weeks)
                </h3>
                <p style={s.mutedSmall}>Dedicated leave pot untouched ({formatGBP(leavePot)})</p>
                <div style={s.checklistWrap}>
                  <label style={s.checkRow}>
                    <input
                      type="checkbox"
                      checked={!!completedTasks['t-pot']}
                      onChange={() =>
                        setCompletedTasks((prev) => ({ ...prev, 't-pot': !prev['t-pot'] }))
                      }
                    />
                    <span>
                      Confirm {formatGBP(leavePot)} dedicated leave pot sits in an easy-access
                      account.
                    </span>
                  </label>
                  <label style={s.checkRow}>
                    <input
                      type="checkbox"
                      checked={!!completedTasks['t-matb1']}
                      onChange={() =>
                        setCompletedTasks((prev) => ({ ...prev, 't-matb1': !prev['t-matb1'] }))
                      }
                    />
                    <span>
                      Submit MATB1 certificate by Week 25 and claim Child Benefit for NI credits.
                    </span>
                  </label>
                </div>
              </div>

              {/* Phase 2 */}
              <div style={s.card}>
                <div style={s.rowBetween}>
                  <span style={s.pillGreen}>
                    Months 5–9 ({formatMonthLabel(leaveStartMonth, 4)} –{' '}
                    {formatMonthLabel(leaveStartMonth, 8)})
                  </span>
                  <strong style={{ fontSize: 15 }}>
                    {formatGBP(partnerMonthlyNet + smpWeekly * 4.33)} / mo
                  </strong>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: '8px 0 4px' }}>
                  Statutory Maternity Pay ({metrics.smpWeeksTaken} weeks)
                </h3>
                <p style={s.mutedSmall}>Top up monthly cashflow from dedicated leave pot</p>
                <div style={s.checklistWrap}>
                  <label style={s.checkRow}>
                    <input
                      type="checkbox"
                      checked={!!completedTasks['t-cb']}
                      onChange={() =>
                        setCompletedTasks((prev) => ({ ...prev, 't-cb': !prev['t-cb'] }))
                      }
                    />
                    <span>
                      Set up an automated monthly transfer from your dedicated leave pot.
                    </span>
                  </label>
                  <label style={s.checkRow}>
                    <input
                      type="checkbox"
                      checked={!!completedTasks['t-kit1']}
                      onChange={() =>
                        setCompletedTasks((prev) => ({ ...prev, 't-kit1': !prev['t-kit1'] }))
                      }
                    />
                    <span>
                      Schedule first {Math.min(2, kitDays)} paid KIT days once SMP starts.
                    </span>
                  </label>
                </div>
              </div>

              {/* Phase 3 */}
              {metrics.unpaidWeeksTaken > 0 && (
                <div style={{ ...s.card, borderColor: '#FCD34D', backgroundColor: '#FFFDF7' }}>
                  <div style={s.rowBetween}>
                    <span style={s.pillAmber}>
                      Months 10–{leaveMonths} ({formatMonthLabel(leaveStartMonth, 9)} –{' '}
                      {formatMonthLabel(leaveStartMonth, leaveMonths - 1)})
                    </span>
                    <strong style={{ fontSize: 15 }}>
                      {formatGBP(partnerMonthlyNet)} →{' '}
                      {formatGBP(partnerMonthlyNet + metrics.holidayBoostNet)} / mo
                    </strong>
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: '8px 0 4px' }}>
                    Unpaid Tail ({metrics.unpaidWeeksTaken} wks) + Holiday Payout
                  </h3>
                  <p style={s.mutedSmall}>
                    {metrics.potRemaining >= 0
                      ? `Closes with ${formatGBP(metrics.potRemaining)} pot buffer`
                      : `Requires ${formatGBP(Math.abs(metrics.potRemaining))} extra pot buffer`}
                  </p>
                  <div style={s.checklistWrap}>
                    <label style={s.checkRow}>
                      <input
                        type="checkbox"
                        checked={!!completedTasks['t-kit2']}
                        onChange={() =>
                          setCompletedTasks((prev) => ({ ...prev, 't-kit2': !prev['t-kit2'] }))
                        }
                      />
                      <span>
                        Deploy remaining {Math.max(0, kitDays - 2)} KIT days to cushion unpaid
                        weeks.
                      </span>
                    </label>
                    <label style={s.checkRow}>
                      <input
                        type="checkbox"
                        checked={!!completedTasks['t-flex']}
                        onChange={() =>
                          setCompletedTasks((prev) => ({ ...prev, 't-flex': !prev['t-flex'] }))
                        }
                      />
                      <span>
                        Send Flexible Working Request by{' '}
                        {formatFullMonthLabel(leaveStartMonth, Math.max(1, leaveMonths - 2))};{' '}
                        {holidayDays} accrued holiday days pay out (+
                        {formatGBP(metrics.holidayBoostNet)}).
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RETURN TO WORK */}
          {activeTab === 'rtw' && (
            <div style={s.stack}>
              <div style={s.card}>
                <h2 style={s.cardHeading}>Return-to-Work Simulator</h2>
                <p style={{ ...s.mutedSmall, marginTop: 4 }}>
                  See what each working pattern leaves in your pocket after tax and childcare.
                </p>

                <div style={{ borderTop: '1px solid #E7E5E0', marginTop: 12, paddingTop: 12 }}>
                  <div style={{ ...s.rowBetween, marginBottom: 8 }}>
                    <span style={s.labelBold}>Paid Nursery Days per Week</span>
                    <span style={s.pillGreen}>
                      {nurseryDays} day{nurseryDays > 1 ? 's' : ''}/wk • £{nurseryDailyRate}/day
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                    {[1, 2, 3, 4, 5].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setNurseryDays(d)}
                        style={nurseryDays === d ? s.dayBtnActive : s.dayBtn}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                  <p style={{ ...s.mutedSmall, marginTop: 8 }}>
                    Includes 30 UK funded hours (term after 9 months old) + 20% Tax-Free Childcare
                    top-up when eligible.
                  </p>
                </div>
              </div>

              {rtwOptions.map((opt) => (
                <div
                  key={opt.key}
                  style={{
                    ...s.card,
                    border: opt.isBest ? '2px solid #134E4A' : '1px solid #E7E5E0',
                    backgroundColor: opt.isBest ? '#F4FAF7' : '#FFFFFF',
                  }}
                >
                  <div style={s.rowBetweenStart}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>{opt.title}</h3>
                        {opt.isBest && <span style={s.badgeTeal}>Best Net Cashflow</span>}
                      </div>
                      <p style={s.mutedSmall}>{opt.subtitle}</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 20, fontWeight: 800, color: '#0F172A' }}>
                        {formatGBP(opt.netAfterChildcare)}
                      </div>
                      <span style={{ fontSize: 10, color: '#64748B' }}>net / mo after nursery</span>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid #E7E5E0', marginTop: 12, paddingTop: 10 }}>
                    <div style={{ ...s.rowBetween, fontSize: 12, marginBottom: 6 }}>
                      <span style={{ color: '#64748B' }}>Gross Salary / Net Nursery</span>
                      <span style={{ fontWeight: 600 }}>
                        {formatGBP(opt.patternGross)} / -{formatGBP(opt.nurseryMonthly)}/mo
                      </span>
                    </div>
                    <div style={{ ...s.rowBetween, fontSize: 12, marginBottom: 8 }}>
                      <span style={{ color: '#64748B' }}>Extra days at home / off work</span>
                      <span style={{ fontWeight: 700 }}>{opt.extraDaysOff} days / yr</span>
                    </div>
                    <div
                      style={{
                        ...s.rowBetween,
                        fontSize: 12,
                        backgroundColor: '#F9F8F5',
                        padding: '8px 10px',
                        borderRadius: 10,
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>Take-home impact per extra day off</span>
                      <span
                        style={{
                          fontWeight: 700,
                          color:
                            opt.extraDaysOff === 0
                              ? '#64748B'
                              : opt.impactPerExtraDay >= 0
                              ? '#065F46'
                              : '#B45309',
                        }}
                      >
                        {opt.extraDaysOff === 0
                          ? 'Baseline (0 extra days)'
                          : opt.impactPerExtraDay >= 0
                          ? `+${formatGBP(opt.impactPerExtraDay)} / day`
                          : `-${formatGBP(Math.abs(opt.impactPerExtraDay))} / day`}
                      </span>
                    </div>
                  </div>

                  {opt.key !== '5days' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPatternKey(opt.key);
                        setActiveTab('letter');
                        triggerToast('Working pattern synced to your Flexible Working letter');
                      }}
                      style={
                        selectedPatternKey === opt.key ? s.fullBtnPrimary : s.fullBtnSecondary
                      }
                    >
                      {selectedPatternKey === opt.key
                        ? '✓ Selected for Flex Letter'
                        : 'Use This Pattern in Flex Letter'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: FLEXIBLE WORKING LETTER */}
          {activeTab === 'letter' && (
            <div style={s.card}>
              <div style={s.rowBetweenStart}>
                <div>
                  <h2 style={s.cardHeading}>Flexible Working Request</h2>
                  <p style={s.mutedSmall}>
                    Auto-synced with your selected working pattern under the UK Employment Rights
                    Act.
                  </p>
                </div>
                <span style={s.pillGreen}>Day-1 UK Right</span>
              </div>

              <div style={{ ...s.twoCol, marginTop: 14 }}>
                <div>
                  <label htmlFor="nonWorkingDay" style={s.inputLabel}>
                    Preferred Non-Working Day
                  </label>
                  <select
                    id="nonWorkingDay"
                    value={nonWorkingDay}
                    onChange={(e) => setNonWorkingDay(e.target.value)}
                    style={s.input}
                  >
                    <option value="Fridays">Fridays</option>
                    <option value="Mondays">Mondays</option>
                    <option value="Wednesdays">Wednesdays</option>
                    <option value="Thursdays & Fridays">Thursdays &amp; Fridays</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="managerName" style={s.inputLabel}>
                    Line Manager Name
                  </label>
                  <input
                    id="managerName"
                    type="text"
                    placeholder="e.g. Sarah"
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    style={s.input}
                  />
                </div>
              </div>

              <div style={s.letterPreview}>
                <p style={{ fontSize: 11, color: '#64748B', borderBottom: '1px solid #E7E5E0', paddingBottom: 8 }}>
                  <strong>To:</strong> {managerName.trim() || '[Line Manager Name]'} •{' '}
                  <strong>Subject:</strong> Statutory Flexible Working Request
                </p>
                <p>Dear {managerName.trim() || '[Line Manager Name]'},</p>
                <p>
                  I am writing to make a formal statutory request under the Employment Rights Act
                  1996 to change my working pattern upon my return from parental leave in{' '}
                  <strong>{formatFullMonthLabel(leaveStartMonth, leaveMonths)}</strong>.
                </p>
                <p>
                  <strong>Proposed Working Pattern:</strong> I would like to request{' '}
                  {selectedPatternKey === 'compressed' ? (
                    <>
                      a <strong>compressed hours arrangement</strong>, working my full-time hours
                      across <strong>4 days per week</strong> with <strong>{nonWorkingDay}</strong>{' '}
                      as my non-working day
                    </>
                  ) : selectedPatternKey === '3days' ? (
                    <>
                      a reduction from 5 days (1.0 FTE) to <strong>3 days per week (0.6 FTE)</strong>
                      , with <strong>{nonWorkingDay}</strong> as my regular non-working days
                    </>
                  ) : (
                    <>
                      a reduction from 5 days (1.0 FTE) to <strong>4 days per week (0.8 FTE)</strong>
                      , with <strong>{nonWorkingDay}</strong> as my regular non-working day
                    </>
                  )}
                  . I am very happy to discuss alternative day combinations if that better supports
                  team coverage.
                </p>
                <p>
                  <strong>Managing Workload &amp; Handover:</strong> Ahead of my return, I will set
                  up a clear handover tracker and align key stakeholder check-ins within my working
                  days so deliverables remain seamless.
                </p>
                <p>
                  I would welcome the opportunity to discuss this at a convenient time. Thank you
                  for considering my request.
                </p>
                <p style={{ marginBottom: 0 }}>
                  Yours sincerely,
                  <br />
                  <strong>{userName.trim() || 'Issy'}</strong>
                </p>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button
                  type="button"
                  onClick={copyFlexLetter}
                  style={{ ...s.fullBtnPrimary, marginTop: 0, flex: 1 }}
                >
                  Copy Letter to Clipboard
                </button>
                <button type="button" onClick={() => window.print()} style={s.btnOutline}>
                  Print / PDF
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Bottom Sticky Navigation */}
        <nav style={s.bottomNav}>
          {(
            [
              ['overview', 'Overview'],
              ['timeline', 'Timeline'],
              ['rtw', 'Return'],
              ['letter', 'Flex Letter'],
            ] as [TabKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setActiveTab(key);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={activeTab === key ? s.navBtnActive : s.navBtn}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Edit Plan Modal */}
        {isEditOpen && (
          <div style={s.modalBackdrop}>
            <div style={s.modalCard}>
              <div style={s.rowBetween}>
                <h3 style={s.cardHeading}>Personalise Your Plan</h3>
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  style={{ border: 'none', background: 'transparent', fontSize: 16, cursor: 'pointer' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ ...s.stack, marginTop: 14 }}>
                <div>
                  <label htmlFor="draftName" style={s.inputLabel}>
                    Your First Name
                  </label>
                  <input
                    id="draftName"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    style={s.input}
                  />
                </div>

                <div style={s.twoCol}>
                  <div>
                    <label htmlFor="draftStart" style={s.inputLabel}>
                      Leave Start Month
                    </label>
                    <input
                      id="draftStart"
                      type="month"
                      value={draftStart}
                      onChange={(e) => setDraftStart(e.target.value)}
                      style={s.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="draftPartner" style={s.inputLabel}>
                      Partner Net / Mo (£)
                    </label>
                    <input
                      id="draftPartner"
                      type="number"
                      value={draftPartner}
                      onChange={(e) => setDraftPartner(Number(e.target.value))}
                      style={s.input}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="draftFullWeeks" style={s.inputLabel}>
                    Employer Full-Pay Weeks (e.g. 18)
                  </label>
                  <input
                    id="draftFullWeeks"
                    type="number"
                    min={0}
                    max={52}
                    value={draftFullWeeks}
                    onChange={(e) => setDraftFullWeeks(Number(e.target.value))}
                    style={s.input}
                  />
                </div>

                <button type="button" onClick={saveEditModal} style={s.fullBtnPrimary}>
                  Update My Dashboard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  outerBg: {
    minHeight: '100vh',
    backgroundColor: '#EAE7E0',
    color: '#1E293B',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  appShell: {
    maxWidth: 480,
    minHeight: '100vh',
    margin: '0 auto',
    backgroundColor: '#F9F8F5',
    paddingBottom: 92,
    boxShadow: '0 20px 50px rgba(15, 23, 42, 0.12)',
    position: 'relative',
  },
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 30,
    backgroundColor: 'rgba(249, 248, 245, 0.95)',
    backdropFilter: 'blur(8px)',
    borderBottom: '1px solid #E7E5E0',
    padding: '12px 16px',
  },
  headerTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerBrandGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#134E4A',
    color: '#FFFFFF',
    fontWeight: 800,
    fontSize: 18,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textDecoration: 'none',
    flexShrink: 0,
  },
  planTitle: {
    fontSize: 17,
    fontWeight: 800,
    color: '#0F172A',
    margin: 0,
    lineHeight: 1.2,
  },
  planSubtitle: {
    fontSize: 11,
    color: '#64748B',
    margin: '2px 0 0',
  },
  headerBtns: {
    display: 'flex',
    gap: 6,
    flexShrink: 0,
  },
  btnOutline: {
    padding: '8px 11px',
    borderRadius: 10,
    border: '1px solid #E7E5E0',
    backgroundColor: '#FFFFFF',
    color: '#334155',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  btnPrimarySmall: {
    padding: '8px 11px',
    borderRadius: 10,
    border: 'none',
    backgroundColor: '#134E4A',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  baselineStrip: {
    marginTop: 10,
    display: 'flex',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E7E5E0',
    borderRadius: 10,
    padding: '6px 12px',
    fontSize: 11,
  },
  toast: {
    position: 'fixed',
    top: 84,
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 50,
    backgroundColor: '#0F172A',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 600,
    padding: '10px 16px',
    borderRadius: 14,
    boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
  },
  main: {
    padding: '16px',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E7E5E0',
    borderRadius: 20,
    padding: 18,
    boxShadow: '0 2px 10px rgba(19, 78, 74, 0.03)',
  },
  rowBetween: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowBetweenStart: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyebrowTeal: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#134E4A',
  },
  cardHeading: {
    fontSize: 18,
    fontWeight: 800,
    color: '#0F172A',
    margin: 0,
  },
  mutedSmall: {
    fontSize: 12,
    color: '#64748B',
    margin: '2px 0 0',
  },
  heroNumber: {
    fontSize: 34,
    fontWeight: 800,
    color: '#134E4A',
    letterSpacing: '-0.02em',
  },
  meterTrack: {
    marginTop: 12,
    width: '100%',
    height: 12,
    backgroundColor: '#E5E2D9',
    borderRadius: 999,
    overflow: 'hidden',
    display: 'flex',
  },
  pillGreen: {
    padding: '4px 10px',
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
    backgroundColor: '#ECFDF5',
    color: '#065F46',
    whiteSpace: 'nowrap',
  },
  pillAmber: {
    padding: '4px 10px',
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
    backgroundColor: '#FEF3C7',
    color: '#B45309',
    whiteSpace: 'nowrap',
  },
  badgeTeal: {
    padding: '3px 8px',
    borderRadius: 999,
    fontSize: 10,
    fontWeight: 700,
    backgroundColor: '#134E4A',
    color: '#FFFFFF',
  },
  calloutGreen: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#ECFDF5',
    border: '1px solid #A7F3D0',
    fontSize: 12,
    lineHeight: 1.5,
    color: '#1E293B',
  },
  calloutAmber: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    border: '1px solid #FCD34D',
    fontSize: 12,
    lineHeight: 1.5,
    color: '#78350F',
  },
  resetLink: {
    border: 'none',
    background: 'transparent',
    color: '#134E4A',
    fontSize: 12,
    fontWeight: 700,
    textDecoration: 'underline',
    cursor: 'pointer',
  },
  labelBold: {
    fontWeight: 600,
    color: '#334155',
    fontSize: 12,
  },
  slider: {
    width: '100%',
    accentColor: '#134E4A',
    cursor: 'pointer',
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 10,
  },
  inputLabel: {
    display: 'block',
    fontSize: 11,
    fontWeight: 600,
    color: '#64748B',
    marginBottom: 4,
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '8px 10px',
    borderRadius: 10,
    border: '1px solid #E7E5E0',
    backgroundColor: '#F9F8F5',
    fontSize: 13,
    fontWeight: 700,
    color: '#0F172A',
  },
  amberBtn: {
    padding: '8px 10px',
    borderRadius: 10,
    border: 'none',
    backgroundColor: '#B45309',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    flexShrink: 0,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: '#64748B',
  },
  kpiValueTeal: {
    fontSize: 22,
    fontWeight: 800,
    color: '#134E4A',
    marginTop: 4,
  },
  kpiValueAmber: {
    fontSize: 22,
    fontWeight: 800,
    color: '#B45309',
    marginTop: 4,
  },
  kpiValueDark: {
    fontSize: 22,
    fontWeight: 800,
    color: '#0F172A',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 11,
    color: '#64748B',
    margin: '4px 0 0',
  },
  checklistWrap: {
    borderTop: '1px solid #E7E5E0',
    marginTop: 12,
    paddingTop: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  checkRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    fontSize: 12,
    color: '#334155',
    cursor: 'pointer',
    lineHeight: 1.4,
  },
  dayBtn: {
    padding: '8px 0',
    borderRadius: 10,
    border: '1px solid #E7E5E0',
    backgroundColor: '#FFFFFF',
    color: '#334155',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  dayBtnActive: {
    padding: '8px 0',
    borderRadius: 10,
    border: '2px solid #134E4A',
    backgroundColor: '#ECFDF5',
    color: '#134E4A',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  fullBtnPrimary: {
    marginTop: 12,
    width: '100%',
    padding: '11px 14px',
    borderRadius: 12,
    border: 'none',
    backgroundColor: '#134E4A',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  fullBtnSecondary: {
    marginTop: 12,
    width: '100%',
    padding: '11px 14px',
    borderRadius: 12,
    border: '1px solid #E7E5E0',
    backgroundColor: '#F9F8F5',
    color: '#134E4A',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  letterPreview: {
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F9F8F5',
    border: '1px solid #E7E5E0',
    fontSize: 12,
    lineHeight: 1.6,
    color: '#1E293B',
  },
  bottomNav: {
    position: 'fixed',
    bottom: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    width: '100%',
    maxWidth: 480,
    zIndex: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderTop: '1px solid #E7E5E0',
    padding: '10px 12px',
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 6,
    boxSizing: 'border-box',
  },
  navBtn: {
    padding: '9px 4px',
    borderRadius: 12,
    border: 'none',
    backgroundColor: 'transparent',
    color: '#475569',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  navBtnActive: {
    padding: '9px 4px',
    borderRadius: 12,
    border: 'none',
    backgroundColor: '#134E4A',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  modalBackdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 50,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    padding: 20,
    border: '1px solid #E7E5E0',
  },
};
