const WEEK_DAYS_LOWER = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

function compareNumbersAsc(a: number, b: number): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function extractOrderNumber(order?: unknown, label?: unknown): number {
  if (typeof order === 'number' && Number.isFinite(order)) {
    return order;
  }

  if (typeof order === 'string') {
    const trimmed = order.trim();
    if (trimmed !== '' && !Number.isNaN(Number(trimmed))) {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  if (typeof label === 'string') {
    const match = label.match(/(\d+)/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  return Number.POSITIVE_INFINITY;
}

export function compareAlpha(a?: unknown, b?: unknown): number {
  const strA = String(a ?? '').trim();
  const strB = String(b ?? '').trim();
  return strA.localeCompare(strB, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function parseTimeToMinutes(timeStr?: unknown): number {
  if (typeof timeStr !== 'string') return Number.POSITIVE_INFINITY;
  const trimmed = timeStr.trim();
  if (!trimmed) return Number.POSITIVE_INFINITY;

  // 12-hour format: e.g., "6:30 AM", "12:00 PM", "5:45 pm"
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)$/i);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const meridiem = match12[3].toLowerCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      return Number.POSITIVE_INFINITY;
    }

    if (meridiem === 'am') {
      if (hours === 12) hours = 0;
    } else if (hours < 12) {
      hours += 12;
    }

    return hours * 60 + minutes;
  }

  // 24-hour format: e.g., "06:30", "17:45"
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = parseInt(match24[2], 10);

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return Number.POSITIVE_INFINITY;
    }

    return hours * 60 + minutes;
  }

  return Number.POSITIVE_INFINITY;
}

export function parseTimestampMs(val?: unknown): number {
  if (val == null) return 0;

  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }

  if (val instanceof Date) {
    const ms = val.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }

  if (typeof val === 'object') {
    const maybeTimestamp = val as { toMillis?: unknown; seconds?: unknown };
    if (typeof maybeTimestamp.toMillis === 'function') {
      try {
        const ms = (maybeTimestamp.toMillis as () => number)();
        return typeof ms === 'number' && Number.isFinite(ms) ? ms : 0;
      } catch {
        return 0;
      }
    }
    if (typeof maybeTimestamp.seconds === 'number' && Number.isFinite(maybeTimestamp.seconds)) {
      return maybeTimestamp.seconds * 1000;
    }
    return 0;
  }

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return 0;
    const ms = Date.parse(trimmed);
    return Number.isFinite(ms) ? ms : 0;
  }

  return 0;
}

function resolveMappedOrder(
  id: unknown,
  label: unknown,
  orderMap?: Record<string, number>
): number {
  if (typeof id === 'string' && orderMap && id in orderMap) {
    const mapped = orderMap[id];
    if (typeof mapped === 'number' && Number.isFinite(mapped)) {
      return mapped;
    }
  }
  return extractOrderNumber(undefined, label);
}

export interface WardSortable {
  id?: string;
  name?: string;
  order?: number | string;
}

export interface UnitSortable {
  id?: string;
  name?: string;
  order?: number | string;
  wardId?: string;
  wardName?: string;
}

export interface FamilySortable {
  familyName?: string;
  houseName?: string;
  wardId?: string;
  wardName?: string;
  unitId?: string;
  unitName?: string;
}

export interface MemberSortable {
  name?: string;
  fullName?: string;
  role?: string;
  relation?: string;
  relationship?: string;
  isHead?: boolean;
}

export interface MassTimingItemSortable {
  time?: string;
  language?: string;
}

export interface MassTimingSortable {
  day?: string;
  time?: string;
  times?: string[];
  timings?: MassTimingItemSortable[];
}

export interface OrderableSortable {
  order?: number | string;
  name?: string;
  fullName?: string;
  title?: string;
  designation?: string;
}

export interface TimestampedSortable {
  createdAt?: unknown;
}

export function buildWardOrderMap(wards: object[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const raw of wards) {
    const ward = raw as WardSortable;
    if (typeof ward?.id === 'string' && ward.id) {
      const orderNum = extractOrderNumber(ward.order, ward.name);
      if (Number.isFinite(orderNum)) {
        map[ward.id] = orderNum;
      }
    }
  }
  return map;
}

export function buildUnitOrderMap(units: object[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const raw of units) {
    const unit = raw as UnitSortable;
    if (typeof unit?.id === 'string' && unit.id) {
      const orderNum = extractOrderNumber(unit.order, unit.name);
      if (Number.isFinite(orderNum)) {
        map[unit.id] = orderNum;
      }
    }
  }
  return map;
}

export function sortWards<T extends object>(wards: T[]): T[] {
  return [...wards].sort((rawA, rawB) => {
    const a = rawA as WardSortable;
    const b = rawB as WardSortable;
    const numDiff = compareNumbersAsc(
      extractOrderNumber(a?.order, a?.name),
      extractOrderNumber(b?.order, b?.name)
    );
    if (numDiff !== 0) return numDiff;
    return compareAlpha(a?.name, b?.name);
  });
}

export function sortUnits<T extends object>(
  units: T[],
  wardOrderMap?: Record<string, number>
): T[] {
  return [...units].sort((rawA, rawB) => {
    const a = rawA as UnitSortable;
    const b = rawB as UnitSortable;
    const wardDiff = compareNumbersAsc(
      resolveMappedOrder(a?.wardId, a?.wardName, wardOrderMap),
      resolveMappedOrder(b?.wardId, b?.wardName, wardOrderMap)
    );
    if (wardDiff !== 0) return wardDiff;

    const unitDiff = compareNumbersAsc(
      extractOrderNumber(a?.order, a?.name),
      extractOrderNumber(b?.order, b?.name)
    );
    if (unitDiff !== 0) return unitDiff;

    return compareAlpha(a?.name, b?.name);
  });
}

export function sortFamiliesAlphabetical<T extends object>(families: T[]): T[] {
  return [...families].sort((rawA, rawB) => {
    const a = rawA as FamilySortable;
    const b = rawB as FamilySortable;
    const famDiff = compareAlpha(a?.familyName, b?.familyName);
    if (famDiff !== 0) return famDiff;
    return compareAlpha(a?.houseName, b?.houseName);
  });
}

export function sortFamiliesByLocationThenAlpha<T extends object>(
  families: T[],
  wardOrderMap?: Record<string, number>,
  unitOrderMap?: Record<string, number>
): T[] {
  return [...families].sort((rawA, rawB) => {
    const a = rawA as FamilySortable;
    const b = rawB as FamilySortable;
    const wardDiff = compareNumbersAsc(
      resolveMappedOrder(a?.wardId, a?.wardName, wardOrderMap),
      resolveMappedOrder(b?.wardId, b?.wardName, wardOrderMap)
    );
    if (wardDiff !== 0) return wardDiff;

    const unitDiff = compareNumbersAsc(
      resolveMappedOrder(a?.unitId, a?.unitName, unitOrderMap),
      resolveMappedOrder(b?.unitId, b?.unitName, unitOrderMap)
    );
    if (unitDiff !== 0) return unitDiff;

    const famDiff = compareAlpha(a?.familyName, b?.familyName);
    if (famDiff !== 0) return famDiff;

    return compareAlpha(a?.houseName, b?.houseName);
  });
}

function isHeadOfFamily(member: MemberSortable): boolean {
  if (member?.isHead === true) return true;
  const label = String(
    member?.relation ?? member?.relationship ?? member?.role ?? ''
  ).trim();
  return /^head(\s+of\s+family)?$/i.test(label);
}

export function sortMembers<T extends object>(members: T[]): T[] {
  return [...members].sort((rawA, rawB) => {
    const a = rawA as MemberSortable;
    const b = rawB as MemberSortable;
    const aHead = isHeadOfFamily(a);
    const bHead = isHeadOfFamily(b);
    if (aHead !== bHead) return aHead ? -1 : 1;

    return compareAlpha(a?.fullName ?? a?.name, b?.fullName ?? b?.name);
  });
}

function getDayIndex(day?: unknown): number {
  if (typeof day !== 'string') return Number.POSITIVE_INFINITY;
  const idx = WEEK_DAYS_LOWER.indexOf(day.trim().toLowerCase() as (typeof WEEK_DAYS_LOWER)[number]);
  return idx >= 0 ? idx : Number.POSITIVE_INFINITY;
}

export function sortMassTimings<T extends object>(timings: T[]): T[] {
  const normalized = timings.map((raw) => {
    const item = raw as MassTimingSortable;
    const copy = { ...raw } as T & MassTimingSortable;
    if (Array.isArray(item.timings)) {
      copy.timings = [...item.timings].sort((t1, t2) => {
        const minDiff = compareNumbersAsc(
          parseTimeToMinutes(t1?.time),
          parseTimeToMinutes(t2?.time)
        );
        if (minDiff !== 0) return minDiff;
        return compareAlpha(t1?.language, t2?.language);
      });
    }
    if (Array.isArray(item.times)) {
      copy.times = [...item.times].sort((t1, t2) =>
        compareNumbersAsc(parseTimeToMinutes(t1), parseTimeToMinutes(t2))
      );
    }
    return copy as T;
  });

  return normalized.sort((rawA, rawB) => {
    const a = rawA as MassTimingSortable;
    const b = rawB as MassTimingSortable;
    const dayIdxA = getDayIndex(a?.day);
    const dayIdxB = getDayIndex(b?.day);
    const dayDiff = compareNumbersAsc(dayIdxA, dayIdxB);
    if (dayDiff !== 0) return dayDiff;

    if (dayIdxA === Number.POSITIVE_INFINITY) {
      const customDayDiff = compareAlpha(a?.day, b?.day);
      if (customDayDiff !== 0) return customDayDiff;
    }

    const timeDiff = compareNumbersAsc(
      parseTimeToMinutes(a?.time),
      parseTimeToMinutes(b?.time)
    );
    if (timeDiff !== 0) return timeDiff;

    return compareAlpha(a?.time, b?.time);
  });
}

export function sortByOrderThenName<T extends object>(items: T[]): T[] {
  return [...items].sort((rawA, rawB) => {
    const a = rawA as OrderableSortable;
    const b = rawB as OrderableSortable;
    const orderDiff = compareNumbersAsc(
      extractOrderNumber(a?.order),
      extractOrderNumber(b?.order)
    );
    if (orderDiff !== 0) return orderDiff;
    return compareAlpha(
      a?.name ?? a?.fullName ?? a?.title ?? a?.designation,
      b?.name ?? b?.fullName ?? b?.title ?? b?.designation
    );
  });
}

export function sortNewestFirst<T extends object>(items: T[]): T[] {
  return [...items].sort((rawA, rawB) => {
    const a = rawA as TimestampedSortable;
    const b = rawB as TimestampedSortable;
    return parseTimestampMs(b?.createdAt) - parseTimestampMs(a?.createdAt);
  });
}
