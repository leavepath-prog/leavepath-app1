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
      return Math.max(0, (afterFundedHours - tfcSavings) / 12
