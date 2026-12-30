import { Commodity, Product } from '@/types/domain';
import { formatNumber, formatPKR } from './formatters';
import { SearchableSelectOption } from '@/components/ui/SearchableSelect';

export function buildProductSelectOptions(
  products: Product[],
  currentCode?: string,
  options?: {
    includeAllStatuses?: boolean;
    rateType?: 'sale' | 'purchase';
  },
): SearchableSelectOption[] {
  const includeAll = options?.includeAllStatuses ?? false;
  const rateType = options?.rateType ?? 'sale';

  return products
    .filter((p) => includeAll || p.status === 'Active' || p.code === currentCode)
    .map((p) => {
      const rate = rateType === 'purchase' ? p.purchasePrice : p.salePrice;
      return {
        value: p.code,
        label: p.packing ? `${p.name} — ${p.packing} (${p.code})` : `${p.name} (${p.code})`,
        description: `${p.category}${p.brand ? ` · ${p.brand}` : ''} · Avail: ${p.availableQty} ${p.unit} · ${formatPKR(rate)}`,
        keywords: `${p.code} ${p.name} ${p.brand} ${p.category} ${p.packing} ${p.unit}`,
      };
    });
}

export function buildCommoditySelectOptions(
  commodities: Commodity[],
  currentCode?: string,
  options?: {
    includeAllStatuses?: boolean;
  },
): SearchableSelectOption[] {
  const includeAll = options?.includeAllStatuses ?? false;

  return commodities
    .filter((c) => includeAll || c.status === 'Active' || c.code === currentCode)
    .map((c) => ({
      value: c.code,
      label: c.variety ? `${c.name} — ${c.variety} (${c.code})` : `${c.name} (${c.code})`,
      description: `${c.category} · Avail: ${formatNumber(c.availMann, 2)} Mann · Ref ${formatPKR(c.refSaleRatePerMann)}/Mann`,
      keywords: `${c.code} ${c.name} ${c.variety} ${c.category}`,
    }));
}
