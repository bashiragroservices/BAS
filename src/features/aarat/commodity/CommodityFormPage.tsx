import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatNumber, formatPKR, todayIsoDate } from '@/lib/formatters';
import { Commodity } from '@/types/domain';
import { useToast } from '@/contexts/ToastContext';

export const CommodityFormPage: React.FC = () => {
  const { code: editCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const isEdit = Boolean(editCode);

  const { data: existing } = useQuery({
    queryKey: ['commodity', editCode],
    queryFn: () => (editCode ? aaratService.getCommodity(editCode) : Promise.resolve(undefined)),
    enabled: Boolean(editCode),
  });

  const [code, setCode] = useState('AUTO');
  const [name, setName] = useState('');
  const [variety, setVariety] = useState('');
  const [category, setCategory] = useState<Commodity['category']>('Rice / Paddy');
  const [description, setDescription] = useState('');
  const [kgPerMann, setKgPerMann] = useState('40');
  const [minAlertMann, setMinAlertMann] = useState('25');
  const [openingMann, setOpeningMann] = useState('0');
  const [openingDate, setOpeningDate] = useState(() => todayIsoDate());
  const [avgRate, setAvgRate] = useState('0');
  const [refSaleRate, setRefSaleRate] = useState('0');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setCode(existing.code);
      setName(existing.name);
      setVariety(existing.variety);
      setCategory(existing.category);
      setDescription(existing.description || '');
      setKgPerMann(String(existing.kgPerMann));
      setMinAlertMann(String(existing.minAlertMann));
      setOpeningMann(String(existing.openingMann ?? 0));
      setOpeningDate(existing.openingDate || todayIsoDate());
      setAvgRate(String(existing.avgRatePerMann));
      setRefSaleRate(String(existing.refSaleRatePerMann));
    }
  }, [existing]);

  const buyVal = Number(avgRate) || 0;
  const sellVal = Number(refSaleRate) || 0;
  const spreadDiff = sellVal - buyVal;
  const spreadPct = buyVal > 0 ? ((spreadDiff / buyVal) * 100).toFixed(1) : '0.0';
  const kgFactor = Math.max(1, Number(kgPerMann) || 40);
  const openMannNum = Math.max(0, Number(openingMann) || 0);
  const existingOpenMann = existing?.openingMann ?? 0;
  const projectedMann =
    isEdit && existing ? existing.availMann + (openMannNum - existingOpenMann) : openMannNum;

  const handleSave = async (andAnother: boolean) => {
    setErrMsg(null);
    if (!name.trim()) {
      setErrMsg('Please enter a commodity name');
      return;
    }
    try {
      await aaratService.saveCommodity({
        code: code.trim() || 'AUTO',
        name: name.trim(),
        variety: variety.trim() || 'Standard Grade',
        category,
        kgPerMann: kgFactor,
        availMann: isEdit && existing ? existing.availMann : openMannNum,
        openingMann: openMannNum,
        ...(openMannNum > 0 || isEdit ? { openingDate } : {}),
        minAlertMann: Math.max(0, Number(minAlertMann) || 0),
        avgRatePerMann: Math.max(0, buyVal),
        refSaleRatePerMann: Math.max(0, sellVal),
        description: description.trim() || undefined,
        status: existing?.status ?? 'Active',
      });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save commodity');
      return;
    }
    await queryClient.invalidateQueries();
    if (andAnother) {
      showToast(`Saved "${name}"! Ready for next commodity.`, 'success');
      setCode('AUTO');
      setName('');
      setVariety('');
      setDescription('');
      setOpeningMann('0');
      setOpeningDate(todayIsoDate());
    } else {
      showToast(
        isEdit
          ? `Commodity "${name}" updated!`
          : openMannNum > 0
            ? `Commodity "${name}" saved with ${formatNumber(openMannNum, 2)} Mann opening stock!`
            : `Commodity "${name}" added to catalog!`,
        'success',
      );
      navigate('/aarat/commodities');
    }
  };

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-3">
          <Link
            to="/aarat/commodities"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 self-start transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Commodity Stock</span>
          </Link>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
                {isEdit ? 'Edit Commodity' : 'Add New Commodity'}
              </h1>
              {isEdit && (
                <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                  Editing · {code}
                </span>
              )}
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isEdit
                ? 'Update commodity details, rates, or brought-forward opening stock.'
                : 'Register an Aarat commodity and optionally record existing opening stock.'}
            </p>
          </div>
        </div>
      </header>

      {errMsg && (
        <div className="px-4 py-3 rounded-md bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
          {errMsg}
        </div>
      )}

      <form
        id="add-commodity-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(false);
        }}
        className="flex flex-col gap-6"
        noValidate
      >
        {/* Section A: Commodity Information */}
        <section
          aria-label="Commodity Information"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Commodity Information
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Create each commodity once so Aarat Purchases and Aarat Sales track stock
              automatically.
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="cmd-name" className="font-label text-label-lg text-light-on-surface">
                Commodity Name <span className="text-error-30">*</span>
              </label>
              <input
                id="cmd-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Super Basmati Paddy"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cmd-code" className="font-label text-label-lg text-light-on-surface">
                Commodity Code <span className="text-error-30">*</span>
              </label>
              <input
                id="cmd-code"
                type="text"
                required
                readOnly={isEdit}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cmd-cat" className="font-label text-label-lg text-light-on-surface">
                Category
              </label>
              <select
                id="cmd-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as Commodity['category'])}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="Rice / Paddy">Rice / Paddy</option>
                <option value="Grains">Grains</option>
                <option value="Oilseeds">Oilseeds</option>
                <option value="Fiber">Fiber</option>
                <option value="Pulses / Beans">Pulses</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="cmd-variety"
                className="font-label text-label-lg text-light-on-surface"
              >
                Grade / Variety
              </label>
              <input
                id="cmd-variety"
                type="text"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                placeholder="e.g. Milling Grade, Dry Grade A"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="cmd-desc" className="font-label text-label-lg text-light-on-surface">
                Description (Optional)
              </label>
              <textarea
                id="cmd-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Moisture tolerance, storage godown, or grading note..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
          </div>
        </section>

        {/* Section B: Units, Conversion & Thresholds */}
        <section
          aria-label="Units and Conversion"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Units, Conversion &amp; Thresholds
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Configure the base stock unit and local Mann conversion rule (Section 6.2).
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="base-unit" className="font-label text-label-lg text-light-on-surface">
                Base Stock Unit
              </label>
              <input
                id="base-unit"
                type="text"
                value="KG"
                readOnly
                className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-body text-body-md cursor-not-allowed"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="trade-unit"
                className="font-label text-label-lg text-light-on-surface"
              >
                Trading Unit
              </label>
              <input
                id="trade-unit"
                type="text"
                value="Mann"
                readOnly
                className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-body text-body-md cursor-not-allowed"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="kg-factor"
                className="font-label text-label-lg text-light-on-surface"
              >
                KG per Trading Unit
              </label>
              <input
                id="kg-factor"
                type="number"
                min={1}
                step={0.5}
                value={kgPerMann}
                onChange={(e) => setKgPerMann(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="min-stock"
                className="font-label text-label-lg text-light-on-surface"
              >
                Low-Stock Alert (Mann)
              </label>
              <input
                id="min-stock"
                type="number"
                min={0}
                value={minAlertMann}
                onChange={(e) => setMinAlertMann(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Section C: Valuation & Reference Rates */}
        <section
          aria-label="Valuation and Rates"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Valuation &amp; Reference Rates
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Weighted average cost is recalculated automatically from posted farmer purchases.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container">
              <span className="material-symbols-outlined text-[16px]">trending_up</span>
              <span className="font-label text-label-md tabular-nums">
                Est. Spread: {formatPKR(spreadDiff)} ({spreadDiff >= 0 ? '+' : ''}
                {spreadPct}%)
              </span>
            </div>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="val-method"
                className="font-label text-label-lg text-light-on-surface"
              >
                Costing Method
              </label>
              <input
                id="val-method"
                type="text"
                value="Weighted Average Cost"
                readOnly
                className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-body text-body-md cursor-not-allowed"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ref-buy-rate"
                className="font-label text-label-lg text-light-on-surface"
              >
                Reference Purchase Rate (PKR/Mann)
              </label>
              <input
                id="ref-buy-rate"
                type="number"
                min={0}
                value={avgRate}
                onChange={(e) => setAvgRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ref-sell-rate"
                className="font-label text-label-lg text-light-on-surface"
              >
                Reference Sale Rate (PKR/Mann)
              </label>
              <input
                id="ref-sell-rate"
                type="number"
                min={0}
                value={refSaleRate}
                onChange={(e) => setRefSaleRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Section D: Opening Stock (Brought Forward) */}
        <section
          aria-label="Opening Stock"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Opening Stock (Brought Forward)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Enter existing crop stock on hand without recording a farmer purchase (does not affect Farmer Khata or Cash in Hand).
              </p>
            </div>
            {isEdit && existing && (
              <span className="px-3 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md tabular-nums">
                Current Available: {formatNumber(existing.availMann, 2)} Mann
              </span>
            )}
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="cmd-opening-mann"
                className="font-label text-label-lg text-light-on-surface"
              >
                Opening Stock (Mann)
              </label>
              <input
                id="cmd-opening-mann"
                type="number"
                min={0}
                step="0.01"
                value={openingMann}
                onChange={(e) => setOpeningMann(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Equivalent: {formatNumber(Math.round(openMannNum * kgFactor))} KG ({kgFactor} KG/Mann)
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="cmd-opening-date"
                className="font-label text-label-lg text-light-on-surface"
              >
                Opening As-of Date
              </label>
              <input
                id="cmd-opening-date"
                type="date"
                value={openingDate}
                onChange={(e) => setOpeningDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>

          {isEdit && existing && (
            <div className="px-4 py-3 rounded bg-primary-99 border border-light-primary/25 flex flex-wrap items-center justify-between gap-2">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Changing opening stock adjusts live commodity inventory automatically without touching farmer balances.
              </span>
              <span
                className={`font-label text-label-md tabular-nums ${
                  projectedMann < 0 ? 'text-error-30' : 'text-agriculture-green'
                }`}
              >
                Projected Stock: {formatNumber(projectedMann, 2)} Mann (
                {formatNumber(Math.round(projectedMann * kgFactor))} KG)
              </span>
            </div>
          )}
        </section>

        {/* Form Actions */}
        <footer className="flex flex-wrap items-center justify-end gap-3 pt-2 pb-6">
          <Link
            to="/aarat/commodities"
            className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap font-label text-label-lg"
          >
            Cancel
          </Link>
          {!isEdit && (
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 whitespace-nowrap cursor-pointer font-label text-label-lg"
            >
              Save &amp; Add Another
            </button>
          )}
          <button
            type="submit"
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap cursor-pointer font-label text-label-lg"
          >
            Save Commodity
          </button>
        </footer>
      </form>
    </div>
  );
};
