"use strict";

const { getAdminLanguage, t } = require("../interface-language");

const { getEntryOrderState } = require("../../admin-order-state");
const { buildAdminCalendarHolidayMap } = require("../calendar-holidays");

const {
  formatTravelEstimateUnavailableText,
} = require("../../staff-travel-estimates");

function createStaffScheduleUiHelpers(deps = {}) {
  const {
    ADMIN_QUOTE_OPS_PATH,
    ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
    ADMIN_STAFF_GOOGLE_CONNECT_PATH,
    ADMIN_STAFF_PATH,
    ADMIN_STAFF_W9_DOWNLOAD_PATH,
    ASSIGNMENT_STATUS_VALUES,
    STAFF_COMPENSATION_OPTIONS,
    STAFF_TEAM_CALENDAR_DAYS,
    STAFF_TEAM_CALENDAR_FUTURE_DAYS,
    STAFF_TEAM_CALENDAR_PAST_DAYS,
    STAFF_TEAM_CALENDAR_TIME_ZONE,
    escapeHtml,
    escapeHtmlAttribute,
    escapeHtmlText,
    formatAdminClockTime,
    formatCurrencyAmount,
    formatAdminDateTime,
    formatAdminPhoneNumber,
    formatAdminServiceLabel,
    formatAssignmentStatusLabel,
    formatOrderCountLabel,
    formatStaffCountLabel,
    formatStaffStatusLabel,
    formatW9FederalTaxClassificationLabel,
    formatW9TinTypeLabel,
    formatWorkspaceRoleLabel,
    getAdminClientAvatarInitials,
    getAdminClientAvatarToneClass,
    getEntrySmsHistoryEntries,
    getStaffSmsHistoryEntries,
    getRequestUrl,
    inferWorkspaceRoleValue,
    buildAdminRedirectPath,
    isAdminLinkedUser,
    normalizeAdminOrderDateInput,
    normalizeAdminOrderTimeInput,
    normalizeString,
    renderAdminSelectOptions,
    renderAdminBadge,
    renderAdminClientInfoGrid,
    renderAdminDeleteIconButton,
    renderAdminDialogCloseButton,
    renderAdminGhlSmsComposer,
    renderAdminPhoneInput,
    renderAdminPickerField,
    renderAdminToggleIconButton,
    renderAssignmentStatusBadge,
    renderQuoteOpsStatusBadge,
    renderStaffStatusBadge,
    STAFF_STATUS_VALUES,
    USER_ROLE_VALUES,
  } = deps;

function formatAssignmentStatusDisplay(status) {
  const english = { confirmed: "Confirmed", completed: "Completed", issue: "Needs review", canceled: "Canceled" };
  return t(formatAssignmentStatusLabel(status), Object.hasOwn(english, status) ? english[status] : "Scheduled");
}
function renderAssignmentStatusDisplayBadge(status) {
  if (getAdminLanguage() !== "en") return renderAssignmentStatusBadge(status);
  const tones = { completed: "success", confirmed: "default", issue: "danger", canceled: "danger" };
  return renderAdminBadge(formatAssignmentStatusDisplay(status), Object.hasOwn(tones, status) ? tones[status] : "outline");
}
function formatStaffStatusDisplay(status) {
  return t(formatStaffStatusLabel(status), status === "inactive" ? "Inactive" : status === "on_leave" ? "On leave" : "Active");
}
function getStaffCalendarTodayDateValue() {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: STAFF_TEAM_CALENDAR_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const values = {};
  for (const part of parts) {
    if (part.type === "literal") continue;
    values[part.type] = part.value;
  }
  return `${values.year}-${values.month}-${values.day}`;
}
function normalizeStaffCalendarDateValue(value) {
  const normalized = normalizeString(value, 32);
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : "";
}
function parseStaffCalendarDate(value) {
  const normalized = normalizeStaffCalendarDateValue(value);
  if (!normalized) return null;
  const [year, month, day] = normalized.split("-").map((segment) => Number(segment));
  if (!year || !month || !day) return null;
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}
function addDaysToStaffCalendarDate(value, days) {
  const baseDate = parseStaffCalendarDate(value);
  if (!baseDate) return getStaffCalendarTodayDateValue();
  const next = new Date(baseDate.getTime());
  next.setUTCDate(next.getUTCDate() + Number(days || 0));
  return next.toISOString().slice(0, 10);
}
function addMonthsToStaffCalendarDate(value, months) {
  const baseDate = parseStaffCalendarDate(value);
  if (!baseDate) return getStaffCalendarTodayDateValue();
  const target = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() + Number(months || 0), 1, 12, 0, 0));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0, 12, 0, 0)
  ).getUTCDate();
  target.setUTCDate(Math.min(baseDate.getUTCDate(), lastDayOfTargetMonth));
  return target.toISOString().slice(0, 10);
}
function getStaffCalendarInclusiveDayCount(startDateValue, endDateValue) {
  const startDate = parseStaffCalendarDate(startDateValue);
  const endDate = parseStaffCalendarDate(endDateValue);
  if (!startDate || !endDate || endDate < startDate) return 1;
  return Math.floor((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;
}
function getStaffCalendarMonthStartDate(value) {
  const baseDate = parseStaffCalendarDate(value);
  if (!baseDate) return getStaffCalendarTodayDateValue();
  return new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), 1, 12, 0, 0)).toISOString().slice(0, 10);
}
function getStaffCalendarMonthEndDate(value) {
  const baseDate = parseStaffCalendarDate(value);
  if (!baseDate) return getStaffCalendarTodayDateValue();
  return new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() + 1, 0, 12, 0, 0)).toISOString().slice(0, 10);
}
function getStaffCalendarMondayWeekStartDate(value) {
  const baseDate = parseStaffCalendarDate(value);
  if (!baseDate) return getStaffCalendarTodayDateValue();
  const mondayOffset = (baseDate.getUTCDay() + 6) % 7;
  return addDaysToStaffCalendarDate(value, -mondayOffset);
}
function getStaffCalendarSundayWeekEndDate(value) {
  const baseDate = parseStaffCalendarDate(value);
  if (!baseDate) return getStaffCalendarTodayDateValue();
  const mondayOffset = (baseDate.getUTCDay() + 6) % 7;
  return addDaysToStaffCalendarDate(value, 6 - mondayOffset);
}
function formatStaffTeamCalendarMonthLabel(anchorDateValue) {
  const date = parseStaffCalendarDate(anchorDateValue);
  if (!date) return "";
  const label = date
    .toLocaleDateString(t("ru-RU", "en-US"), {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(/\s*г\.$/, "");
  return label ? `${label.charAt(0).toUpperCase()}${label.slice(1)}` : "";
}
function normalizeStaffTeamCalendarView(value) {
  const normalized = normalizeString(value, 24).toLowerCase();
  if (normalized === "day") return "day";
  if (normalized === "month") return "month";
  return "week";
}
function getStaffTeamCalendarAssignmentStatusTone(status) {
  const normalized = normalizeString(status, 32).toLowerCase();
  if (
    normalized === "confirmed" ||
    normalized === "completed" ||
    normalized === "issue" ||
    normalized === "canceled"
  ) {
    return normalized;
  }
  return "planned";
}
function getStaffTeamCalendarView(reqUrl) {
  return normalizeStaffTeamCalendarView(reqUrl && reqUrl.searchParams
    ? reqUrl.searchParams.get("calendarView")
    : "");
}
function getStaffTeamCalendarViewDayCount(view) {
  const normalizedView = normalizeStaffTeamCalendarView(view);
  if (normalizedView === "day") return 1;
  if (normalizedView === "month") return 42;
  return 14;
}
function getStaffTeamCalendarNavigationDayStep(view) {
  const normalizedView = normalizeStaffTeamCalendarView(view);
  if (normalizedView === "month") return 0;
  return getStaffTeamCalendarViewDayCount(normalizedView);
}
function buildStaffTeamCalendarWindow(anchorDateValue, view = "week") {
  const anchorDate = normalizeStaffCalendarDateValue(anchorDateValue) || getStaffCalendarTodayDateValue();
  const normalizedView = normalizeStaffTeamCalendarView(view);
  const monthStartDate = normalizedView === "month" ? getStaffCalendarMonthStartDate(anchorDate) : "";
  const monthEndDate = normalizedView === "month" ? getStaffCalendarMonthEndDate(anchorDate) : "";
  const firstDate = normalizedView === "month"
    ? getStaffCalendarMondayWeekStartDate(monthStartDate)
    : anchorDate;
  const lastDate = normalizedView === "month" ? getStaffCalendarSundayWeekEndDate(monthEndDate) : "";
  const dayCount = normalizedView === "month"
    ? getStaffCalendarInclusiveDayCount(firstDate, lastDate)
    : getStaffTeamCalendarViewDayCount(view);
  return Array.from({ length: dayCount }, (_, index) => {
    const dateValue = addDaysToStaffCalendarDate(firstDate, index);
    const date = parseStaffCalendarDate(dateValue) || new Date();
    const startMs = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      0,
      0,
      0
    );
    const endMs = startMs + (24 * 60 * 60 * 1000);
    return {
      dateValue,
      startMs,
      endMs,
      weekdayLabel: date.toLocaleDateString(t("ru-RU", "en-US"), {
        weekday: "short",
        timeZone: "UTC",
      }),
      dateLabel: date.toLocaleDateString(t("ru-RU", "en-US"), {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
    };
  });
}
function buildStaffTeamCalendarMonthScrollWindows(anchorDateValue) {
  const normalizedAnchorDate = normalizeStaffCalendarDateValue(anchorDateValue) || getStaffCalendarTodayDateValue();
  const anchorMonthStartDate = getStaffCalendarMonthStartDate(normalizedAnchorDate);
  return [-1, 0, 1].map((monthOffset) => {
    const monthStartDate = addMonthsToStaffCalendarDate(anchorMonthStartDate, monthOffset);
    return {
      monthOffset,
      monthStartDate,
      label: formatStaffTeamCalendarMonthLabel(monthStartDate),
      days: buildStaffTeamCalendarWindow(monthStartDate, "month"),
      isAnchorMonth: monthOffset === 0,
    };
  });
}
function formatStaffTeamCalendarRangeLabel(days) {
  if (!Array.isArray(days) || days.length === 0) return "";
  const firstDate = parseStaffCalendarDate(days[0].dateValue);
  const lastDate = parseStaffCalendarDate(days[days.length - 1].dateValue);
  if (!firstDate || !lastDate) return "";
  if (days.length === 1 || days[0].dateValue === days[days.length - 1].dateValue) {
    return firstDate.toLocaleDateString(t("ru-RU", "en-US"), {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  return `${firstDate.toLocaleDateString(t("ru-RU", "en-US"), {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  })} - ${lastDate.toLocaleDateString(t("ru-RU", "en-US"), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })}`;
}
function getStaffTeamCalendarStartDate(reqUrl) {
  return normalizeStaffCalendarDateValue(reqUrl.searchParams.get("calendarStart")) || getStaffCalendarTodayDateValue();
}
const STAFF_TEAM_CALENDAR_COLOR_PALETTE = [
  { color: "#2563eb", soft: "#eff6ff", border: "#bfdbfe", text: "#1e3a8a" },
  { color: "#0f766e", soft: "#ecfdf5", border: "#99f6e4", text: "#134e4a" },
  { color: "#9e435a", soft: "#fff1f5", border: "#fbcfe8", text: "#831843" },
  { color: "#7c3aed", soft: "#f5f3ff", border: "#ddd6fe", text: "#4c1d95" },
  { color: "#ca8a04", soft: "#fefce8", border: "#fde68a", text: "#713f12" },
  { color: "#0891b2", soft: "#ecfeff", border: "#a5f3fc", text: "#164e63" },
  { color: "#dc2626", soft: "#fef2f2", border: "#fecaca", text: "#7f1d1d" },
  { color: "#16a34a", soft: "#f0fdf4", border: "#bbf7d0", text: "#14532d" },
];

function getStaffTeamCalendarColorMapKey(staffSummary = {}, staffIndex = 0) {
  const stableKey = normalizeString(staffSummary.id || staffSummary.email || staffSummary.name, 240);
  return `${stableKey || "staff"}:${Number.isFinite(Number(staffIndex)) ? Number(staffIndex) : 0}`;
}

function normalizeStaffTeamCalendarHexColor(value) {
  const normalized = normalizeString(value, 32);
  return /^#[0-9a-f]{6}$/i.test(normalized) ? normalized.toLowerCase() : "";
}

function getStaffTeamCalendarGeneratedColor(colorIndex = 0) {
  const safeIndex = Math.max(0, Number.parseInt(String(colorIndex || 0), 10) || 0);
  const hue = ((safeIndex * 137.508 + 214) % 360).toFixed(3).replace(/\.?0+$/, "");
  const saturation = 68 + (safeIndex % 4) * 4;
  const lightness = 42 + (Math.floor(safeIndex / 4) % 3) * 4;
  return {
    color: `hsl(${hue} ${saturation}% ${lightness}%)`,
    soft: `hsl(${hue} 92% 97%)`,
    border: `hsl(${hue} 68% 84%)`,
    text: `hsl(${hue} 72% 28%)`,
  };
}

function getStaffTeamCalendarPaletteColor(colorIndex = 0) {
  const safeIndex = Math.max(0, Number.parseInt(String(colorIndex || 0), 10) || 0);
  return STAFF_TEAM_CALENDAR_COLOR_PALETTE[safeIndex] ||
    getStaffTeamCalendarGeneratedColor(safeIndex - STAFF_TEAM_CALENDAR_COLOR_PALETTE.length);
}

function getStaffTeamCalendarColor(staffSummary = {}, staffIndex = 0) {
  const explicitColor = normalizeString(
    staffSummary.calendarColor || staffSummary.color || staffSummary.staffColor,
    32
  );
  const explicitHexColor = normalizeStaffTeamCalendarHexColor(explicitColor);
  if (explicitHexColor) {
    return {
      color: explicitHexColor,
      soft: "#f8fafc",
      border: "#cbd5e1",
      text: explicitHexColor,
    };
  }

  return getStaffTeamCalendarPaletteColor(staffIndex);
}

function getStaffTeamCalendarColorSignature(color = {}) {
  return normalizeString(color.color, 64).toLowerCase();
}

function buildStaffTeamCalendarColorMap(staffSummaries = []) {
  const colorMap = new Map();
  const usedColors = new Set();
  let paletteIndex = 0;

  (Array.isArray(staffSummaries) ? staffSummaries : []).forEach((staffSummary, staffIndex) => {
    const explicitHexColor = normalizeStaffTeamCalendarHexColor(
      staffSummary && (staffSummary.calendarColor || staffSummary.color || staffSummary.staffColor)
    );
    let color = explicitHexColor
      ? {
          color: explicitHexColor,
          soft: "#f8fafc",
          border: "#cbd5e1",
          text: explicitHexColor,
        }
      : null;

    if (!color || usedColors.has(getStaffTeamCalendarColorSignature(color))) {
      let attempts = 0;
      do {
        color = getStaffTeamCalendarPaletteColor(paletteIndex);
        paletteIndex += 1;
        attempts += 1;
      } while (usedColors.has(getStaffTeamCalendarColorSignature(color)) && attempts < 1000);
    }

    usedColors.add(getStaffTeamCalendarColorSignature(color));
    colorMap.set(getStaffTeamCalendarColorMapKey(staffSummary, staffIndex), color);
  });

  return colorMap;
}

function getStaffTeamCalendarMappedColor(staffSummary = {}, staffIndex = 0, colorMap = null) {
  if (colorMap instanceof Map) {
    const mappedColor = colorMap.get(getStaffTeamCalendarColorMapKey(staffSummary, staffIndex));
    if (mappedColor) return mappedColor;
  }
  return getStaffTeamCalendarColor(staffSummary, staffIndex);
}

function renderStaffTeamCalendarColorVars(staffSummary = {}, staffIndex = 0, colorMap = null) {
  const color = getStaffTeamCalendarMappedColor(staffSummary, staffIndex, colorMap);
  return [
    `--admin-staff-color:${color.color}`,
    `--admin-staff-color-soft:${color.soft}`,
    `--admin-staff-color-border:${color.border}`,
    `--admin-staff-color-text:${color.text}`,
  ].join(";");
}
function isStaffTeamCalendarAssignmentVisible(item = {}) {
  const assignmentStatus = normalizeString(item && item.assignmentStatus, 32).toLowerCase();
  if (assignmentStatus === "canceled" || assignmentStatus === "cancelled") return false;

  const payload = item && item.entry && item.entry.payloadForRetry;
  const orderState = payload && typeof payload === "object"
    ? payload.adminOrder && typeof payload.adminOrder === "object"
      ? payload.adminOrder
      : payload.orderState && typeof payload.orderState === "object"
        ? payload.orderState
        : null
    : null;
  const orderStatus = normalizeString(orderState && orderState.status, 32)
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
  return orderStatus !== "canceled" && orderStatus !== "cancelled";
}
function getStaffTeamCalendarWorkloadCount(staffSummary = {}, days = []) {
  const dateValues = new Set((Array.isArray(days) ? days : []).map((day) => day && day.dateValue).filter(Boolean));
  if (!dateValues.size || !Array.isArray(staffSummary.assignedOrders)) return 0;
  return staffSummary.assignedOrders.filter(
    (item) => isStaffTeamCalendarAssignmentVisible(item) && dateValues.has(item && item.scheduleDate)
  ).length;
}
function doesStaffTeamCalendarBlockCoverDay(block, day) {
  if (!block || !day) return false;
  if (block.allDay && block.startDate) {
    const startDate = normalizeStaffCalendarDateValue(block.startDate);
    const endDate = normalizeStaffCalendarDateValue(block.endDate);
    if (!startDate) return false;
    return day.dateValue >= startDate && (!endDate || day.dateValue < endDate);
  }
  const startMs = Number(block.startMs);
  const endMs = Number(block.endMs);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
  return startMs < day.endMs && endMs > day.startMs;
}
function getStaffTeamCalendarDayAssignments(staffSummary = {}, day = {}) {
  return Array.isArray(staffSummary.assignedOrders)
    ? staffSummary.assignedOrders
        .filter(
          (item) =>
            isStaffTeamCalendarAssignmentVisible(item) && item.scheduleDate === day.dateValue
        )
        .sort((left, right) => {
          const leftTimestamp = Number.isFinite(left.scheduleTimestamp) ? left.scheduleTimestamp : Number.MAX_SAFE_INTEGER;
          const rightTimestamp = Number.isFinite(right.scheduleTimestamp) ? right.scheduleTimestamp : Number.MAX_SAFE_INTEGER;
          return leftTimestamp - rightTimestamp;
        })
    : [];
}
function getStaffTeamCalendarUnavailableBlocks(staffSummary = {}, day = {}) {
  return Array.isArray(staffSummary.calendarAvailabilityBlocks)
    ? staffSummary.calendarAvailabilityBlocks.filter((block) => doesStaffTeamCalendarBlockCoverDay(block, day))
    : [];
}
function getStaffTeamCalendarTimeSlotMinutes(value) {
  const normalized = normalizeStaffTeamCalendarTimeInput(value);
  if (!normalized) return null;
  const [hours, minutes] = normalized.split(":").map((segment) => Number(segment));
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  return hours * 60 + minutes;
}
function getStaffTeamCalendarTimestampMinutes(value) {
  const timestamp = Number(value);
  if (!Number.isFinite(timestamp)) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: STAFF_TEAM_CALENDAR_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const hours = Number(values.hour);
  const minutes = Number(values.minute);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  return hours * 60 + minutes;
}
function getStaffTeamCalendarAssignmentSlotMinutes(orderItem = {}) {
  return (
    getStaffTeamCalendarTimeSlotMinutes(orderItem.scheduleTime) ??
    getStaffTeamCalendarTimestampMinutes(orderItem.scheduleTimestamp) ??
    24 * 60
  );
}
function getStaffTeamCalendarAvailabilitySlotMinutes(block = {}) {
  if (block.allDay) return -1;
  return (
    getStaffTeamCalendarTimeSlotMinutes(block.startTime) ??
    getStaffTeamCalendarTimestampMinutes(block.startMs) ??
    24 * 60
  );
}
function getStaffTeamCalendarAvailabilityEndMinutes(block = {}) {
  if (block.allDay) return 24 * 60;
  return (
    getStaffTeamCalendarTimeSlotMinutes(block.endTime) ??
    getStaffTeamCalendarTimestampMinutes(block.endMs) ??
    getStaffTeamCalendarAvailabilitySlotMinutes(block) + 60
  );
}
function buildStaffTeamCalendarTimelineRange(staffSummaries = [], day = {}) {
  const starts = [8 * 60];
  const ends = [20 * 60];

  for (const staffSummary of Array.isArray(staffSummaries) ? staffSummaries : []) {
    getStaffTeamCalendarUnavailableBlocks(staffSummary, day).forEach((block) => {
      if (block.allDay) return;
      starts.push(getStaffTeamCalendarAvailabilitySlotMinutes(block));
      ends.push(getStaffTeamCalendarAvailabilityEndMinutes(block));
    });
    getStaffTeamCalendarDayAssignments(staffSummary, day).forEach((item) => {
      const startMinutes = getStaffTeamCalendarAssignmentSlotMinutes(item);
      const durationMinutes = Math.max(30, Number(item.serviceDurationMinutes) || 60);
      starts.push(startMinutes);
      ends.push(startMinutes + durationMinutes);
    });
  }

  const startMinutes = Math.max(0, Math.min(...starts.filter(Number.isFinite)));
  const endMinutes = Math.min(24 * 60, Math.max(...ends.filter(Number.isFinite)));
  return {
    startMinutes,
    endMinutes: Math.max(startMinutes + 60, endMinutes),
  };
}
function renderStaffTeamCalendarTimelinePosition(startMinutes, endMinutes, timelineRange = {}) {
  const timelineStart = Number(timelineRange.startMinutes) || 0;
  const timelineEnd = Math.max(timelineStart + 60, Number(timelineRange.endMinutes) || 24 * 60);
  const span = timelineEnd - timelineStart;
  const normalizedStart = Math.max(timelineStart, Math.min(timelineEnd, Number(startMinutes) || timelineStart));
  const normalizedEnd = Math.max(normalizedStart, Math.min(timelineEnd, Number(endMinutes) || normalizedStart + 60));
  const top = ((normalizedStart - timelineStart) / span) * 100;
  const height = Math.max(0, ((normalizedEnd - normalizedStart) / span) * 100);
  return `--admin-team-calendar-entry-top:${top.toFixed(3)}%;--admin-team-calendar-entry-height:${height.toFixed(3)}%`;
}
const STAFF_TEAM_CALENDAR_TIMELINE_MIN_HEIGHT_PX = 190;
const STAFF_TEAM_CALENDAR_ENTRY_GAP_PX = 6;
const STAFF_TEAM_CALENDAR_ASSIGNMENT_MIN_HEIGHT_PX = 54;
const STAFF_TEAM_CALENDAR_AVAILABILITY_MIN_HEIGHT_PX = 34;

function buildStaffTeamCalendarCellTimelineLayout(staffSummary = {}, day = {}, timelineRange = {}) {
  const timelineStart = Number(timelineRange.startMinutes) || 0;
  const timelineEnd = Math.max(timelineStart + 60, Number(timelineRange.endMinutes) || 24 * 60);
  const pixelsPerMinute = STAFF_TEAM_CALENDAR_TIMELINE_MIN_HEIGHT_PX / (timelineEnd - timelineStart);
  const items = [];

  getStaffTeamCalendarUnavailableBlocks(staffSummary, day).forEach((block) => {
    if (block.allDay) return;
    const startMinutes = getStaffTeamCalendarAvailabilitySlotMinutes(block);
    const endMinutes = Math.max(startMinutes + 1, getStaffTeamCalendarAvailabilityEndMinutes(block));
    items.push({
      item: block,
      startMinutes,
      endMinutes,
      minHeightPx: STAFF_TEAM_CALENDAR_AVAILABILITY_MIN_HEIGHT_PX,
      sortOrder: 0,
    });
  });
  getStaffTeamCalendarDayAssignments(staffSummary, day).forEach((assignment) => {
    const startMinutes = getStaffTeamCalendarAssignmentSlotMinutes(assignment);
    const durationMinutes = Math.max(30, Number(assignment.serviceDurationMinutes) || 60);
    items.push({
      item: assignment,
      startMinutes,
      endMinutes: startMinutes + durationMinutes,
      minHeightPx: STAFF_TEAM_CALENDAR_ASSIGNMENT_MIN_HEIGHT_PX,
      sortOrder: 1,
    });
  });

  items.sort((left, right) =>
    left.startMinutes - right.startMinutes ||
    left.sortOrder - right.sortOrder ||
    left.endMinutes - right.endMinutes
  );

  const positions = new Map();
  let previousBottomPx = 0;
  items.forEach((item, index) => {
    const desiredTopPx = Math.max(0, (item.startMinutes - timelineStart) * pixelsPerMinute);
    const topPx = index === 0
      ? desiredTopPx
      : Math.max(desiredTopPx, previousBottomPx + STAFF_TEAM_CALENDAR_ENTRY_GAP_PX);
    const proportionalHeightPx = Math.max(0, (item.endMinutes - item.startMinutes) * pixelsPerMinute);
    const heightPx = Math.max(item.minHeightPx, proportionalHeightPx);
    positions.set(item.item, { topPx, heightPx });
    previousBottomPx = topPx + heightPx;
  });

  return {
    heightPx: Math.max(STAFF_TEAM_CALENDAR_TIMELINE_MIN_HEIGHT_PX, previousBottomPx),
    positions,
  };
}

function renderStaffTeamCalendarPixelPosition(position = {}) {
  const topPx = Math.max(0, Number(position.topPx) || 0);
  const heightPx = Math.max(0, Number(position.heightPx) || 0);
  return `--admin-team-calendar-entry-top:${topPx.toFixed(3)}px;--admin-team-calendar-entry-height:${heightPx.toFixed(3)}px`;
}
function buildStaffTeamCalendarTimelineSlots(staffSummaries = [], day = {}) {
  const maxItemsByMinute = new Map();

  for (const staffSummary of Array.isArray(staffSummaries) ? staffSummaries : []) {
    const itemCounts = new Map();
    const addItem = (minutes) => itemCounts.set(minutes, (itemCounts.get(minutes) || 0) + 1);
    getStaffTeamCalendarUnavailableBlocks(staffSummary, day).forEach((block) => {
      addItem(getStaffTeamCalendarAvailabilitySlotMinutes(block));
    });
    getStaffTeamCalendarDayAssignments(staffSummary, day).forEach((item) => {
      addItem(getStaffTeamCalendarAssignmentSlotMinutes(item));
    });
    for (const [minutes, itemCount] of itemCounts) {
      maxItemsByMinute.set(minutes, Math.max(maxItemsByMinute.get(minutes) || 0, itemCount));
    }
  }

  return Array.from(maxItemsByMinute.entries())
    .sort(([leftMinutes], [rightMinutes]) => leftMinutes - rightMinutes)
    .map(([minutes, itemCount]) => ({
      key: String(minutes),
      minutes,
      itemCount,
      heightPx: itemCount * 72 + Math.max(0, itemCount - 1) * 6 + 6,
    }));
}
function isStaffTeamCalendarCellEmpty(staffSummary = {}, day = {}) {
  return (
    getStaffTeamCalendarDayAssignments(staffSummary, day).length === 0 &&
    getStaffTeamCalendarUnavailableBlocks(staffSummary, day).length === 0
  );
}
function renderStaffTeamCalendarAssignmentEntry(orderItem, options = {}) {
  const customerName =
    orderItem.entry.customerName ||
    orderItem.entry.fullAddress ||
    orderItem.entry.requestId ||
    t("Заказ", "Order");
  const dialogId = getStaffAssignmentDialogId(orderItem.entry.id);
  const readOnly = options.canEdit === false;
  const tagName = readOnly ? "a" : "button";
  const openAttributes = readOnly
    ? `href="${escapeHtmlAttribute(buildAdminRedirectPath(ADMIN_STAFF_PATH, {
        section: "calendar", calendarStart: options.calendarStart || orderItem.scheduleDate,
        calendarView: options.calendarView || "week", order: orderItem.entry.id,
      }))}"`
    : `type="button" data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"`;
  const timeLabel = normalizeString(orderItem.scheduleTime, 32)
    ? formatAdminClockTime(orderItem.scheduleTime)
    : t("Без времени", "No time set");
  const statusTone = getStaffTeamCalendarAssignmentStatusTone(orderItem.assignmentStatus);
  const startMinutes = getStaffTeamCalendarAssignmentSlotMinutes(orderItem);
  const durationMinutes = Math.max(30, Number(orderItem.serviceDurationMinutes) || 60);
  const positionStyle = options.timelinePosition
    ? renderStaffTeamCalendarPixelPosition(options.timelinePosition)
    : options.timelineRange
      ? renderStaffTeamCalendarTimelinePosition(startMinutes, startMinutes + durationMinutes, options.timelineRange)
      : "";

  return `<${tagName}
    class="admin-team-calendar-entry admin-team-calendar-entry-positioned admin-team-calendar-entry-button admin-team-calendar-entry-order admin-team-calendar-entry-order-${escapeHtmlAttribute(statusTone)}"
    ${openAttributes}
    ${positionStyle ? `style="${escapeHtmlAttribute(positionStyle)}"` : ""}
    aria-label="${escapeHtmlAttribute(`${t("Открыть заказ ", "Open order for ")}${customerName}`)}"
  >
    <div class="admin-team-calendar-entry-head">
      <span class="admin-team-calendar-entry-time">${escapeHtml(timeLabel)}</span>
      <span class="admin-team-calendar-entry-status">${escapeHtml(formatAssignmentStatusDisplay(orderItem.assignmentStatus))}</span>
    </div>
    <strong class="admin-team-calendar-entry-title">${escapeHtml(customerName)}</strong>
    <span class="admin-team-calendar-entry-copy">${escapeHtml(
      [
        formatAdminServiceLabel(orderItem.entry.serviceName || orderItem.entry.serviceType),
        orderItem.serviceDurationLabel && orderItem.serviceDurationLabel !== "Не указана"
          ? orderItem.serviceDurationLabel
          : "",
      ]
        .filter(Boolean)
        .join(" • ")
    )}</span>
  </${tagName}>`;
}
function normalizeStaffTeamCalendarTimeInput(value) {
  if (typeof normalizeAdminOrderTimeInput === "function") {
    return normalizeAdminOrderTimeInput(value);
  }
  const normalized = normalizeString(value, 16);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(normalized) ? normalized : "";
}
function formatStaffTeamCalendarAvailabilityTimeLabel(block = {}) {
  if (block.allDay) return "All day";
  const startTime = normalizeStaffTeamCalendarTimeInput(block.startTime);
  const endTime = normalizeStaffTeamCalendarTimeInput(block.endTime);
  if (startTime && endTime) {
    return `${formatAdminClockTime(startTime)} – ${formatAdminClockTime(endTime)}`;
  }
  const startMs = Number(block.startMs);
  const endMs = Number(block.endMs);
  if (!Number.isFinite(startMs)) return "Unavailable";
  const formatTime = (value) =>
    new Date(value).toLocaleTimeString("en-US", {
      timeZone: STAFF_TEAM_CALENDAR_TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  return Number.isFinite(endMs)
    ? `${formatTime(startMs)} – ${formatTime(endMs)}`
    : formatTime(startMs);
}
function renderStaffTeamCalendarAvailabilityEntry(block, options = {}) {
  const timeLabel = formatStaffTeamCalendarAvailabilityTimeLabel(block);
  const startMinutes = block.allDay ? 0 : getStaffTeamCalendarAvailabilitySlotMinutes(block);
  const endMinutes = block.allDay ? 24 * 60 : getStaffTeamCalendarAvailabilityEndMinutes(block);
  const positionStyle = options.timelinePosition
    ? renderStaffTeamCalendarPixelPosition(options.timelinePosition)
    : options.timelineRange
      ? renderStaffTeamCalendarTimelinePosition(startMinutes, endMinutes, options.timelineRange)
      : "";

  return `<article class="admin-team-calendar-entry admin-team-calendar-entry-positioned admin-team-calendar-entry-unavailable${block.allDay ? " admin-team-calendar-entry-unavailable-all-day" : ""}"${positionStyle ? ` style="${escapeHtmlAttribute(positionStyle)}"` : ""} title="${escapeHtmlAttribute([block.summary, block.notes].filter(Boolean).join(". "))}">
    <div class="admin-team-calendar-entry-head">
      <span class="admin-team-calendar-entry-time">${escapeHtml(timeLabel)}</span>
      <span class="admin-team-calendar-entry-status">Unavailable</span>
    </div>
    <strong class="admin-team-calendar-entry-title">${escapeHtml(block.summary || "Day off")}</strong>
  </article>`;
}
function renderStaffTeamCalendarCell(staffSummary, day, staffIndex = 0, colorMap = null, options = {}) {
  const assignments = getStaffTeamCalendarDayAssignments(staffSummary, day);
  const unavailableBlocks = getStaffTeamCalendarUnavailableBlocks(staffSummary, day);

  if (!assignments.length && !unavailableBlocks.length) {
    return `<div class="admin-team-calendar-empty" aria-hidden="true">-</div>`;
  }

  const timelineRange = options.timelineRange || buildStaffTeamCalendarTimelineRange([staffSummary], day);
  const timelineLayout = buildStaffTeamCalendarCellTimelineLayout(staffSummary, day, timelineRange);
  const timelineStyle = [
    renderStaffTeamCalendarColorVars(staffSummary, staffIndex, colorMap),
    `--admin-team-calendar-timeline-height:${timelineLayout.heightPx.toFixed(3)}px`,
  ].filter(Boolean).join(";");

  return `<div class="admin-team-calendar-cell admin-team-calendar-cell-timeline" style="${escapeHtmlAttribute(timelineStyle)}" data-admin-team-calendar-timeline="true">
    ${unavailableBlocks.map((block) => renderStaffTeamCalendarAvailabilityEntry(block, {
      ...options,
      timelineRange,
      timelinePosition: timelineLayout.positions.get(block),
    })).join("")}
    ${assignments.map((item) => renderStaffTeamCalendarAssignmentEntry(item, {
      ...options,
      timelineRange,
      timelinePosition: timelineLayout.positions.get(item),
    })).join("")}
  </div>`;
}
function renderStaffTeamCalendarPath(startDateValue, view) {
  return buildAdminRedirectPath(ADMIN_STAFF_PATH, {
    section: "calendar",
    calendarStart: startDateValue,
    calendarView: normalizeStaffTeamCalendarView(view),
  });
}
function renderStaffTeamCalendarCellMenu(staffSummary, day, options = {}) {
  if (options.canEdit === false) return "";
  const staffId = normalizeString(staffSummary && staffSummary.id, 120);
  const staffName = normalizeString(staffSummary && staffSummary.name, 120) || t("Сотрудник", "Staff member");
  const availabilityDate = normalizeStaffCalendarDateValue(day && day.dateValue);
  if (!staffId || !availabilityDate) return "";

  const unavailableBlocks = getStaffTeamCalendarUnavailableBlocks(staffSummary, day);
  const manualUnavailableBlock = unavailableBlocks.find(
    (block) => normalizeString(block && block.source, 40).toLowerCase() === "manual"
  );
  const isBusy = unavailableBlocks.length > 0;
  const canToggle = !isBusy || Boolean(manualUnavailableBlock);
  const availabilityMode = manualUnavailableBlock && !manualUnavailableBlock.allDay
    ? "time-range"
    : "all-day";
  const availabilityStartTime =
    normalizeStaffTeamCalendarTimeInput(manualUnavailableBlock && manualUnavailableBlock.startTime) || "09:00";
  const availabilityEndTime =
    normalizeStaffTeamCalendarTimeInput(manualUnavailableBlock && manualUnavailableBlock.endTime) || "13:00";
  const normalizedView = normalizeStaffTeamCalendarView(options.calendarView);
  const menuLabel = `${t("Действия: ", "Actions: ")}${staffName}, ${availabilityDate}`;

  return `<details class="admin-team-calendar-cell-menu" data-admin-team-calendar-menu="true">
    <summary
      class="admin-team-calendar-cell-menu-trigger"
      data-admin-team-calendar-menu-summary="true"
      aria-label="${escapeHtmlAttribute(menuLabel)}"
      title="${t("Действия", "Actions")}"
    >
      <span aria-hidden="true">•••</span>
    </summary>
    <div class="admin-team-calendar-cell-menu-popover">
      ${canToggle
        ? `<form class="admin-team-calendar-busy-form" method="post" action="${escapeHtmlAttribute(ADMIN_STAFF_PATH)}" data-admin-team-calendar-busy-form="true">
          <input type="hidden" name="action" value="save-staff-unavailable-day" data-admin-team-calendar-busy-action="true">
          <input type="hidden" name="staffId" value="${escapeHtmlAttribute(staffId)}">
          <input type="hidden" name="availabilityDate" value="${escapeHtmlAttribute(availabilityDate)}">
          <input type="hidden" name="availabilityReason" value="Не может выйти на работу">
          <input type="hidden" name="calendarStart" value="${escapeHtmlAttribute(options.calendarStart || availabilityDate)}">
          <input type="hidden" name="calendarView" value="${escapeHtmlAttribute(normalizedView)}">
          <label class="admin-team-calendar-busy-option">
            <input
              type="checkbox"
              name="busy"
              value="1"
              data-admin-team-calendar-busy-checkbox="true"
              ${isBusy ? "checked" : ""}
            >
            <span>${t("Занят", "Busy")}</span>
          </label>
          <div
            class="admin-team-calendar-busy-settings"
            data-admin-team-calendar-busy-settings="true"
            ${manualUnavailableBlock ? "" : "hidden"}
          >
            <label class="admin-team-calendar-busy-field">
              <span>${t("Период", "Time range")}</span>
              <select name="availabilityMode" data-admin-team-calendar-busy-mode="true">
                <option value="all-day"${availabilityMode === "all-day" ? " selected" : ""}>${t("Весь день", "All day")}</option>
                <option value="time-range"${availabilityMode === "time-range" ? " selected" : ""}>${t("С … до …", "From … to …")}</option>
              </select>
            </label>
            <div
              class="admin-team-calendar-busy-time-range"
              data-admin-team-calendar-busy-time-range="true"
              ${availabilityMode === "time-range" ? "" : "hidden"}
            >
              <label class="admin-team-calendar-busy-field">
                <span>${t("С", "From")}</span>
                <input
                  type="time"
                  name="availabilityStartTime"
                  value="${escapeHtmlAttribute(availabilityStartTime)}"
                  data-admin-team-calendar-busy-time="true"
                  ${availabilityMode === "time-range" ? "required" : "disabled"}
                >
              </label>
              <label class="admin-team-calendar-busy-field">
                <span>${t("До", "To")}</span>
                <input
                  type="time"
                  name="availabilityEndTime"
                  value="${escapeHtmlAttribute(availabilityEndTime)}"
                  data-admin-team-calendar-busy-time="true"
                  ${availabilityMode === "time-range" ? "required" : "disabled"}
                >
              </label>
            </div>
            <label class="admin-team-calendar-busy-field">
              <span>${t("Повторение", "Repeat")}</span>
              <select name="availabilityRecurrence">
                <option value="once">${t("Один раз", "Once")}</option>
                <option value="weekly">${t("Каждую неделю", "Every week")}</option>
                <option value="monthly">${t("Каждый месяц", "Every month")}</option>
              </select>
            </label>
            <button class="admin-team-calendar-busy-save" type="submit">${t("Сохранить", "Save")}</button>
          </div>
        </form>`
        : `<label class="admin-team-calendar-busy-option admin-team-calendar-busy-option-disabled">
          <input type="checkbox" checked disabled>
          <span>${t("Занят", "Busy")}</span>
        </label>`}
    </div>
  </details>`;
}
function renderStaffTeamCalendarCleanerHeader(staffSummary, staffIndex, days, lowWorkloadCount, colorMap = null) {
  const workloadCount = getStaffTeamCalendarWorkloadCount(staffSummary, days);
  const isLessLoaded = workloadCount === lowWorkloadCount;
  const colorVars = renderStaffTeamCalendarColorVars(staffSummary, staffIndex, colorMap);

  return `<th
    class="admin-team-calendar-cleaner-col"
    style="${escapeHtmlAttribute(colorVars)}"
    data-admin-team-calendar-cleaner-id="${escapeHtmlAttribute(staffSummary.id || "")}"
    data-admin-team-calendar-load="${escapeHtmlAttribute(String(workloadCount))}"
    ${isLessLoaded ? 'data-admin-team-calendar-low-load="true"' : ""}
  >
    <div class="admin-team-calendar-cleaner-head">
      <span class="admin-team-calendar-cleaner-swatch" aria-hidden="true"></span>
      <span class="admin-team-calendar-cleaner-copy">
        <span class="admin-team-calendar-cleaner-name">${escapeHtml(staffSummary.name || t("Сотрудник", "Staff member"))}</span>
        <span class="admin-team-calendar-cleaner-role">${escapeHtml(staffSummary.role || t("Роль не указана", "No role specified"))}</span>
      </span>
      <span class="admin-team-calendar-cleaner-load">${escapeHtml(t(formatOrderCountLabel(workloadCount), `${workloadCount} ${workloadCount === 1 ? "order" : "orders"}`))}</span>
    </div>
  </th>`;
}
function renderStaffCalendarHolidayLabels(day, holidayMap) {
  const info = holidayMap && holidayMap.get(day.dateValue);
  if (!info || (!info.holidays.length && !info.upcoming.length)) return "";
  const label = (holiday) => t(holiday.label, holiday.name === "Day after Thanksgiving Day" ? "Black Friday" : holiday.name);
  return `<div class="admin-calendar-holiday-labels" data-admin-calendar-holiday-layer="true">
    ${info.holidays.map(holiday => `<span class="admin-calendar-holiday${holiday.observed ? " admin-calendar-holiday-observed" : ""}"
      data-admin-calendar-holiday="${escapeHtmlAttribute(holiday.id)}"
      title="${escapeHtmlAttribute(`${holiday.name}${holiday.observed ? t(": федеральный выходной в США", ": U.S. federal holiday") : ""}`)}">${escapeHtml(label(holiday))}${holiday.observed ? t(" (выходной в США)", " (U.S. holiday)") : ""}</span>`).join("")}
    ${info.upcoming.length ? `<span class="admin-calendar-preholiday" data-admin-calendar-preholiday="true"
      title="${escapeHtmlAttribute(`${t("Неделя перед: ", "Week before: ")}${info.upcoming.map(holiday => `${label(holiday)} (${holiday.date})`).join(", ")}`)}">${t("Возможный спрос", "Potential demand")}</span>` : ""}
  </div>`;
}
function renderStaffTeamCalendarDateCell(day, normalizedStartDate, todayDateValue, holidayMap) {
  const isToday = day.dateValue === todayDateValue;
  return `<th
    class="admin-team-calendar-date-col"
    scope="row"
    ${day.dateValue === normalizedStartDate ? 'data-admin-team-calendar-anchor="true"' : ""}
    ${isToday ? 'data-admin-team-calendar-today="true"' : ""}
  >
    <div class="admin-team-calendar-day-head">
      <span class="admin-team-calendar-day-weekday">${escapeHtml(day.weekdayLabel)}</span>
      <span class="admin-team-calendar-day-date">${escapeHtml(day.dateLabel)}</span>
      ${isToday ? `<span class="admin-team-calendar-today-label">${t("сегодня", "today")}</span>` : ""}
      ${renderStaffCalendarHolidayLabels(day, holidayMap)}
    </div>
  </th>`;
}
function renderStaffTeamCalendarMonthAssignmentEntry(staffSummary, staffIndex, orderItem, colorMap = null, options = {}) {
  const customerName =
    orderItem.entry.customerName ||
    orderItem.entry.fullAddress ||
    orderItem.entry.requestId ||
    t("Заказ", "Order");
  const staffName = normalizeString(staffSummary && staffSummary.name, 160) || t("Клинер", "Cleaner");
  const dialogId = getStaffAssignmentDialogId(orderItem.entry.id);
  const readOnly = options.canEdit === false;
  const tagName = readOnly ? "a" : "button";
  const openAttributes = readOnly
    ? `href="${escapeHtmlAttribute(buildAdminRedirectPath(ADMIN_STAFF_PATH, {
        section: "calendar", calendarStart: options.calendarStart || orderItem.scheduleDate,
        calendarView: "month", order: orderItem.entry.id,
      }))}"`
    : `type="button" data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"`;
  const timeLabel = normalizeString(orderItem.scheduleTime, 32)
    ? formatAdminClockTime(orderItem.scheduleTime)
    : t("Без времени", "No time set");
  const serviceLabel = formatAdminServiceLabel(orderItem.entry.serviceName || orderItem.entry.serviceType);
  const statusTone = getStaffTeamCalendarAssignmentStatusTone(orderItem.assignmentStatus);

  return `<${tagName}
    class="admin-team-calendar-month-event admin-team-calendar-month-event-${escapeHtmlAttribute(statusTone)}"
    ${openAttributes}
    data-admin-team-calendar-cleaner-id="${escapeHtmlAttribute((staffSummary && staffSummary.id) || "")}"
    ${options.isLessLoaded ? 'data-admin-team-calendar-low-load="true"' : ""}
    style="${escapeHtmlAttribute(renderStaffTeamCalendarColorVars(staffSummary, staffIndex, colorMap))}"
    aria-label="${escapeHtmlAttribute(`${t("Открыть заказ ", "Open order for ")}${customerName}`)}"
  >
    <span class="admin-team-calendar-month-event-dot" aria-hidden="true"></span>
    <span class="admin-team-calendar-month-event-time">${escapeHtml(timeLabel)}</span>
    <strong class="admin-team-calendar-month-event-title">${escapeHtml(customerName)}</strong>
    <span class="admin-team-calendar-month-event-meta">${escapeHtml([staffName, serviceLabel].filter(Boolean).join(" • "))}</span>
  </${tagName}>`;
}
function renderStaffTeamCalendarMonthAvailabilityEntry(staffSummary, staffIndex, block, colorMap = null, options = {}) {
  const staffName = normalizeString(staffSummary && staffSummary.name, 160) || t("Клинер", "Cleaner");
  const timeLabel = formatStaffTeamCalendarAvailabilityTimeLabel(block);

  return `<article
    class="admin-team-calendar-month-event admin-team-calendar-month-event-unavailable"
    title="${escapeHtmlAttribute([block.summary, block.notes].filter(Boolean).join(". "))}"
    data-admin-team-calendar-cleaner-id="${escapeHtmlAttribute((staffSummary && staffSummary.id) || "")}"
    ${options.isLessLoaded ? 'data-admin-team-calendar-low-load="true"' : ""}
    style="${escapeHtmlAttribute(renderStaffTeamCalendarColorVars(staffSummary, staffIndex, colorMap))}"
  >
    <span class="admin-team-calendar-month-event-dot" aria-hidden="true"></span>
    <span class="admin-team-calendar-month-event-time">${escapeHtml(timeLabel)}</span>
    <strong class="admin-team-calendar-month-event-title">${escapeHtml(block.summary || "Day off")}</strong>
    <span class="admin-team-calendar-month-event-meta">${escapeHtml(staffName)}</span>
  </article>`;
}
function renderStaffTeamCalendarMonthDayCell(staffSummaries, day, options = {}) {
  const {
    anchorMonthIndex = -1,
    colorMap = null,
    days = [],
    lowWorkloadCount = 0,
    normalizedStartDate = "",
    todayDateValue = "",
  } = options;
  const date = parseStaffCalendarDate(day.dateValue);
  const isOutsideMonth = !date || date.getUTCMonth() !== anchorMonthIndex;
  const isToday = day.dateValue === todayDateValue;
  const isAnchor = day.dateValue === normalizedStartDate;
  const dayNumberLabel =
    date && date.getUTCDate() === 1
      ? date.toLocaleDateString(t("ru-RU", "en-US"), { day: "numeric", month: "short", timeZone: "UTC" })
      : date
        ? String(date.getUTCDate())
        : day.dateLabel;
  const events = [];

  (Array.isArray(staffSummaries) ? staffSummaries : []).forEach((staffSummary, staffIndex) => {
    const workloadCount = getStaffTeamCalendarWorkloadCount(staffSummary, days);
    const isLessLoaded = workloadCount === lowWorkloadCount;
    const assignments = Array.isArray(staffSummary.assignedOrders)
      ? staffSummary.assignedOrders
          .filter(
            (item) =>
              isStaffTeamCalendarAssignmentVisible(item) && item.scheduleDate === day.dateValue
          )
          .sort((left, right) => {
            const leftTimestamp = Number.isFinite(left.scheduleTimestamp) ? left.scheduleTimestamp : Number.MAX_SAFE_INTEGER;
            const rightTimestamp = Number.isFinite(right.scheduleTimestamp) ? right.scheduleTimestamp : Number.MAX_SAFE_INTEGER;
            return leftTimestamp - rightTimestamp;
          })
      : [];
    assignments.forEach((item) => {
      events.push({
        timestamp: Number.isFinite(item.scheduleTimestamp) ? item.scheduleTimestamp : Number.MAX_SAFE_INTEGER,
        markup: renderStaffTeamCalendarMonthAssignmentEntry(staffSummary, staffIndex, item, colorMap, {
          isLessLoaded, canEdit: options.canEdit, calendarStart: options.normalizedStartDate,
        }),
      });
    });

    const unavailableBlocks = Array.isArray(staffSummary.calendarAvailabilityBlocks)
      ? staffSummary.calendarAvailabilityBlocks.filter((block) => doesStaffTeamCalendarBlockCoverDay(block, day))
      : [];
    unavailableBlocks.forEach((block) => {
      events.push({
        timestamp: Number.isFinite(block.startMs) ? block.startMs : 0,
        markup: renderStaffTeamCalendarMonthAvailabilityEntry(staffSummary, staffIndex, block, colorMap, { isLessLoaded }),
      });
    });
  });

  const className = [
    "admin-team-calendar-month-day",
    isOutsideMonth ? "admin-team-calendar-month-day-outside" : "",
    isToday ? "admin-team-calendar-month-day-today" : "",
    isAnchor ? "admin-team-calendar-month-day-anchor" : "",
  ].filter(Boolean).join(" ");

  return `<section
    class="${escapeHtmlAttribute(className)}"
    ${isAnchor ? 'data-admin-team-calendar-anchor="true"' : ""}
    ${isToday ? 'data-admin-team-calendar-today="true"' : ""}
  >
    <div class="admin-team-calendar-month-day-head">
      <span class="admin-team-calendar-month-day-weekday">${escapeHtml(day.weekdayLabel)}</span>
      <span class="admin-team-calendar-month-day-number">${escapeHtml(dayNumberLabel)}</span>
      ${isToday ? `<span class="admin-team-calendar-today-label">${t("сегодня", "today")}</span>` : ""}
      ${renderStaffCalendarHolidayLabels(day, options.holidayMap)}
    </div>
    <div class="admin-team-calendar-month-events">
      ${events
        .sort((left, right) => left.timestamp - right.timestamp)
        .map((event) => event.markup)
        .join("")}
    </div>
  </section>`;
}
function renderStaffTeamCalendarMonthGrid(staffSummaries, monthWindows, normalizedStartDate, todayDateValue, colorMap = null, lowWorkloadCount = 0, options = {}) {
  const weekdayLabels = [t("ПН", "MON"), t("ВТ", "TUE"), t("СР", "WED"), t("ЧТ", "THU"), t("ПТ", "FRI"), t("СБ", "SAT"), t("ВС", "SUN")];

  return `<div class="admin-table-wrap admin-team-calendar-wrap admin-team-calendar-month-wrap" data-admin-team-calendar-scroll="true">
    <div class="admin-team-calendar-month-scroll" data-admin-team-calendar-month="true">
      ${(Array.isArray(monthWindows) ? monthWindows : [])
        .map((monthWindow) => {
          const monthStartDate = normalizeStaffCalendarDateValue(monthWindow && monthWindow.monthStartDate);
          const anchorDate = parseStaffCalendarDate(monthStartDate);
          const anchorMonthIndex = anchorDate ? anchorDate.getUTCMonth() : -1;
          const days = Array.isArray(monthWindow && monthWindow.days) ? monthWindow.days : [];
          return `<section
            class="admin-team-calendar-month-section${monthWindow && monthWindow.isAnchorMonth ? " admin-team-calendar-month-section-current" : ""}"
            data-admin-team-calendar-month-section="${escapeHtmlAttribute(monthWindow && monthWindow.isAnchorMonth ? "current" : "adjacent")}"
            ${monthWindow && monthWindow.isAnchorMonth ? 'data-admin-team-calendar-anchor="true"' : ""}
          >
            <div class="admin-team-calendar-month-section-head">
              <strong>${escapeHtml((monthWindow && monthWindow.label) || formatStaffTeamCalendarMonthLabel(monthStartDate))}</strong>
            </div>
            <div class="admin-team-calendar-month-grid">
              <div class="admin-team-calendar-month-weekdays" aria-hidden="true">
                ${weekdayLabels.map((label) => `<span>${escapeHtml(label)}</span>`).join("")}
              </div>
              <div class="admin-team-calendar-month-days">
                ${days
                  .map((day) =>
                    renderStaffTeamCalendarMonthDayCell(staffSummaries, day, {
                      holidayMap: options.holidayMap,
                      canEdit: options.canEdit,
                      anchorMonthIndex,
                      colorMap,
                      days,
                      lowWorkloadCount,
                      normalizedStartDate,
                      todayDateValue,
                    })
                  )
                  .join("")}
              </div>
            </div>
          </section>`;
        })
        .join("")}
    </div>
  </div>`;
}
function renderStaffTeamCalendarTable(staffSummaries, startDateValue, options = {}) {
  if (!staffSummaries.length) {
    return `<div class="admin-empty-state">${t("Сначала добавьте сотрудников, и здесь появится общий календарь команды.", "Add staff to start using the team calendar.")}</div>`;
  }

  const normalizedStartDate = normalizeStaffCalendarDateValue(startDateValue) || getStaffCalendarTodayDateValue();
  const view = normalizeStaffTeamCalendarView(options.view);
  const dayStep = getStaffTeamCalendarNavigationDayStep(view);
  const todayDateValue = getStaffCalendarTodayDateValue();
  const monthWindows = view === "month" ? buildStaffTeamCalendarMonthScrollWindows(normalizedStartDate) : [];
  const days = view === "month"
    ? monthWindows.flatMap((monthWindow) => monthWindow.days)
    : buildStaffTeamCalendarWindow(normalizedStartDate, view);
  const holidayMap = buildAdminCalendarHolidayMap(days);
  const colorMap = buildStaffTeamCalendarColorMap(staffSummaries);
  const workloadCounts = staffSummaries.map((staffSummary) => getStaffTeamCalendarWorkloadCount(staffSummary, days));
  const lowWorkloadCount = workloadCounts.length ? Math.min(...workloadCounts) : 0;
  const previousDateValue = view === "month"
    ? addMonthsToStaffCalendarDate(normalizedStartDate, -1)
    : addDaysToStaffCalendarDate(normalizedStartDate, -dayStep);
  const nextDateValue = view === "month"
    ? addMonthsToStaffCalendarDate(normalizedStartDate, 1)
    : addDaysToStaffCalendarDate(normalizedStartDate, dayStep);
  const rangeLabel =
    view === "month"
      ? formatStaffTeamCalendarMonthLabel(normalizedStartDate)
      : formatStaffTeamCalendarRangeLabel(days);
  const metaLabel =
    view === "month"
      ? t("Текущий месяц в центре ленты: можно прокрутить к прошлому или следующему месяцу.", "The current month is centered. Scroll to see the previous or next month.")
      : t("Даты идут вертикально, клинеры — горизонтально. Цвет уборки совпадает с цветом клинера.", "Dates run down the rows and cleaners across the columns. Each cleaning uses its cleaner's color.");
  const viewButtons = [
    { key: "day", label: t("День", "Day") },
    { key: "week", label: t("2 недели", "2 weeks") },
    { key: "month", label: t("1 месяц", "1 month") },
  ];

  return `<div class="admin-team-calendar-shell" data-admin-team-calendar-shell="true" aria-live="polite">
    <div class="admin-team-calendar-toolbar">
      <div class="admin-team-calendar-copy">
        <strong class="admin-team-calendar-range">${escapeHtml(rangeLabel)}</strong>
        <span class="admin-team-calendar-meta">${escapeHtml(metaLabel)}</span>
      </div>
      <div class="admin-team-calendar-actions">
        <div class="admin-team-calendar-view-toggle" aria-label="${t("Период календаря", "Calendar period")}">
          ${viewButtons
            .map((item) => `<a
              class="admin-team-calendar-view-link${item.key === view ? " admin-team-calendar-view-link-active" : ""}"
              href="${escapeHtmlAttribute(renderStaffTeamCalendarPath(normalizedStartDate, item.key))}"
              data-admin-team-calendar-nav="true"
              aria-current="${item.key === view ? "page" : "false"}"
            >${escapeHtml(item.label)}</a>`)
            .join("")}
        </div>
        <label class="admin-team-calendar-low-load-toggle">
          <input type="checkbox" data-admin-team-calendar-low-load-toggle="true">
          <span>${t("Менее загруженные клинеры", "Cleaners with lighter workloads")}</span>
        </label>
        <label class="admin-team-calendar-low-load-toggle">
          <input type="checkbox" data-admin-calendar-holidays-toggle="true" checked>
          <span>${t("Показывать праздники", "Show holidays")}</span>
        </label>
        <a class="admin-link-button admin-button-secondary" href="${escapeHtmlAttribute(renderStaffTeamCalendarPath(previousDateValue, view))}" data-admin-team-calendar-nav="true">${t("Назад", "Previous")}</a>
        <a class="admin-link-button admin-button-secondary" href="${escapeHtmlAttribute(renderStaffTeamCalendarPath(todayDateValue, view))}" data-admin-team-calendar-nav="true" data-admin-team-calendar-scroll-today="true">${t("Сегодня", "Today")}</a>
        <a class="admin-link-button admin-button-secondary" href="${escapeHtmlAttribute(renderStaffTeamCalendarPath(nextDateValue, view))}" data-admin-team-calendar-nav="true">${t("Вперёд", "Next")}</a>
        <button class="admin-link-button admin-button-secondary" type="button" data-admin-team-calendar-fullscreen-button="true" aria-pressed="false">${t("На весь экран", "Full screen")}</button>
      </div>
    </div>
    ${view === "month"
      ? renderStaffTeamCalendarMonthGrid(staffSummaries, monthWindows, normalizedStartDate, todayDateValue, colorMap, lowWorkloadCount, { ...options, holidayMap })
      : `<div class="admin-table-wrap admin-team-calendar-wrap" data-admin-team-calendar-scroll="true">
      <table class="admin-table admin-team-calendar-table" data-admin-team-calendar="true" style="--admin-team-calendar-staff:${escapeHtmlAttribute(String(staffSummaries.length))};">
        <thead>
          <tr>
            <th class="admin-team-calendar-date-col">${t("Дата", "Date")}</th>
            ${staffSummaries.map((staffSummary, staffIndex) => renderStaffTeamCalendarCleanerHeader(staffSummary, staffIndex, days, lowWorkloadCount, colorMap)).join("")}
          </tr>
        </thead>
        <tbody>
          ${days
            .map((day) => {
              const timelineRange = buildStaffTeamCalendarTimelineRange(staffSummaries, day);
              return `<tr${day.dateValue === todayDateValue ? ' class="admin-team-calendar-today-row"' : ""}>
                ${renderStaffTeamCalendarDateCell(day, normalizedStartDate, todayDateValue, holidayMap)}
                ${staffSummaries.map((staffSummary, staffIndex) => {
                  const workloadCount = getStaffTeamCalendarWorkloadCount(staffSummary, days);
                  const isLessLoaded = workloadCount === lowWorkloadCount;
                  const emptyCell = isStaffTeamCalendarCellEmpty(staffSummary, day);
                  return `<td
                    class="admin-team-calendar-day-cell"
                    style="${escapeHtmlAttribute(renderStaffTeamCalendarColorVars(staffSummary, staffIndex, colorMap))}"
                    data-admin-team-calendar-cleaner-id="${escapeHtmlAttribute(staffSummary.id || "")}"
                    data-admin-team-calendar-cleaner-name="${escapeHtmlAttribute(staffSummary.name || t("Сотрудник", "Staff member"))}"
                    data-admin-team-calendar-date="${escapeHtmlAttribute(day.dateValue)}"
                    ${emptyCell ? 'data-admin-team-calendar-empty="true"' : ""}
                    ${isLessLoaded ? 'data-admin-team-calendar-low-load="true"' : ""}
                  >${renderStaffTeamCalendarCellMenu(staffSummary, day, {
                    canEdit: options.canEdit,
                    calendarStart: normalizedStartDate,
                    calendarView: view,
                  })}${renderStaffTeamCalendarCell(staffSummary, day, staffIndex, colorMap, {
                    canEdit: options.canEdit,
                    staffId: staffSummary.id,
                    calendarStart: normalizedStartDate,
                    calendarView: view,
                    timelineRange,
                  })}</td>`;
                }).join("")}
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>`}
  </div>`;
}
function renderCreateStaffDialog(options = {}) {
  const autoOpenAttr = options.autoOpen ? ' data-admin-dialog-autopen="true"' : "";

  return `<dialog class="admin-dialog" id="admin-staff-create-dialog"${autoOpenAttr} aria-labelledby="admin-staff-create-title">
    <div class="admin-dialog-panel">
      <div class="admin-dialog-head">
        <div class="admin-dialog-copy-block">
          <p class="admin-card-eyebrow">${t("Команда", "Team")}</p>
          <h2 class="admin-dialog-title" id="admin-staff-create-title">${t("Новый сотрудник", "New Staff Member")}</h2>
          <p class="admin-dialog-copy">${t("Заполните карточку сотрудника, и он сразу появится в команде, графике и назначениях.", "Complete the staff profile to include them in the team, schedule, and assignments.")}</p>
        </div>
        ${renderAdminDialogCloseButton("admin-staff-create-dialog")}
      </div>
      <form class="admin-form-grid" method="post" action="${ADMIN_STAFF_PATH}">
        <input type="hidden" name="action" value="create-staff">
        <div class="admin-form-grid admin-form-grid-two">
          <label class="admin-label">
            ${t("Имя", "Name")}
            <input class="admin-input" type="text" name="name" placeholder="Anna Petrova" required>
          </label>
          <label class="admin-label">
            ${t("Роль", "Role")}
            <select class="admin-input" name="role">
              ${USER_ROLE_VALUES.map((role) => `<option value="${escapeHtmlAttribute(role)}">${escapeHtml(formatWorkspaceRoleLabel(role))}</option>`).join("")}
            </select>
          </label>
          ${renderAdminPhoneInput("phone")}
          <label class="admin-label">
            Email
            <input class="admin-input" type="email" name="email" placeholder="team@shynli.com">
          </label>
          ${renderStaffCompensationFields({})}
        </div>
        ${renderStaffAddressField({
          id: "admin-staff-create-address",
        })}
        <label class="admin-label">
          ${t("Статус", "Status")}
          <select class="admin-input" name="status">
            ${STAFF_STATUS_VALUES.map((status) => `<option value="${escapeHtmlAttribute(status)}">${escapeHtml(formatStaffStatusDisplay(status))}</option>`).join("")}
          </select>
        </label>
        <label class="admin-label">
          ${t("Заметки", "Notes")}
          <textarea class="admin-input" name="notes" placeholder="${t("Районы, доступность, предпочтительные смены, ключи", "Areas, availability, preferred shifts, keys")}"></textarea>
        </label>
        <div class="admin-inline-actions">
          <button class="admin-button" type="submit">${t("Добавить сотрудника", "Add staff member")}</button>
          <button class="admin-button admin-button-secondary" type="button" data-admin-dialog-close="admin-staff-create-dialog">${t("Отмена", "Cancel")}</button>
        </div>
      </form>
    </div>
  </dialog>`;
}
function getStaffAssignmentDialogId(entryId) {
  const normalized = normalizeString(entryId, 120);
  const safeSuffix = normalized.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
  return `admin-staff-assignment-dialog-${safeSuffix || "entry"}`;
}
function renderStaffAssignmentTableRow(orderItem) {
  const dialogId = getStaffAssignmentDialogId(orderItem.entry.id);
  const assignedTeamLabel = orderItem.assignedStaff.length > 0
    ? orderItem.assignedStaff.map((record) => record.name).join(", ")
    : t("Команда не назначена", "No team assigned");

  return `<tr
    class="admin-table-row-clickable"
    tabindex="0"
    data-admin-dialog-row="true"
    data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"
    aria-label="${escapeHtmlAttribute(`${t("Открыть назначение ", "Open assignment for ")}${orderItem.entry.customerName || t("Клиент", "Client")}`)}"
  >
    <td>
      <div class="admin-table-stack">
        <span class="admin-table-link">${escapeHtml(orderItem.entry.customerName || t("Клиент", "Client"))}</span>
        <span class="admin-table-muted">${escapeHtml(formatAdminServiceLabel(orderItem.entry.serviceName || orderItem.entry.serviceType))} • ${escapeHtml(formatCurrencyAmount(orderItem.entry.totalPrice))}</span>
      </div>
    </td>
    <td>
      <div class="admin-table-cell-stack">
        <span class="admin-table-strong">${escapeHtml(orderItem.scheduleLabel)}</span>
        <span class="admin-table-muted">${escapeHtml(
          orderItem.serviceDurationLabel && orderItem.serviceDurationLabel !== "Не указана"
            ? orderItem.serviceDurationLabel
            : orderItem.entry.requestId || orderItem.entry.id
        )}</span>
      </div>
    </td>
    <td>
      <div class="admin-table-cell-stack">
        <span class="admin-table-strong">${escapeHtml(assignedTeamLabel)}</span>
        ${orderItem.assignedStaff.length > 0
          ? `<span class="admin-table-muted">${escapeHtml(t(formatStaffCountLabel(orderItem.assignedStaff.length), `${orderItem.assignedStaff.length} staff`))}</span>`
          : `<span>${renderAdminBadge(t("Команда не назначена", "No team assigned"), "danger")}</span>`}
      </div>
    </td>
    <td>
      <div class="admin-inline-badge-row">
        ${renderAssignmentStatusDisplayBadge(orderItem.assignmentStatus)}
        ${renderQuoteOpsStatusBadge(orderItem.entry.status)}
      </div>
    </td>
    <td>
      ${renderStaffTravelEstimateList(orderItem, { compact: true })}
    </td>
    <td>
      ${orderItem.entry.fullAddress
        ? `<div class="admin-table-cell-stack">
            <span class="admin-line-clamp-two">${escapeHtml(orderItem.entry.fullAddress)}</span>
          </div>`
        : `<span class="admin-table-muted">${t("Не указан", "Not specified")}</span>`}
    </td>
  </tr>`;
}
function renderStaffAssignmentDialog(orderItem, staffRecords, options = {}) {
  const readOnly = options.canEdit === false;
  const selectableStaff = staffRecords.filter((record) => record.status === "active" || orderItem.assignedStaff.some((item) => item.id === record.id));
  const assignedIds = orderItem.assignment ? orderItem.assignment.staffIds : [];
  const dialogId = getStaffAssignmentDialogId(orderItem.entry.id);
  const currentTeamMarkup =
    orderItem.assignedStaff.length > 0
      ? orderItem.assignedStaff.map((record) => renderAdminBadge(record.name, "outline")).join("")
      : renderAdminBadge(t("Команда не назначена", "No team assigned"), "muted");
  const scheduleDateValue =
    typeof normalizeAdminOrderDateInput === "function"
      ? normalizeAdminOrderDateInput(orderItem.scheduleDate)
      : normalizeString(orderItem.scheduleDate, 32);
  const scheduleTimeValue =
    typeof normalizeAdminOrderTimeInput === "function"
      ? normalizeAdminOrderTimeInput(orderItem.scheduleTime)
      : normalizeString(orderItem.scheduleTime, 32);
  const missingStaffBlock = orderItem.missingStaffIds.length > 0
    ? `<div class="admin-alert admin-alert-error">${t("В назначении есть сотрудник, которого уже нет в команде. Сохраните карточку заказа заново.", "This assignment contains someone who is no longer on the team. Save the order again to update it.")}</div>`
    : "";
  const infoItems = [
    { label: t("Дата и время", "Date and time"), value: orderItem.scheduleLabel },
    { label: t("Длительность", "Duration"), value: orderItem.serviceDurationLabel || t("Не указана", "Not specified") },
    { label: t("Контакты", "Contact"), value: formatAdminPhoneNumber(orderItem.entry.customerPhone) || orderItem.entry.customerEmail || t("Контакты не указаны", "No contact details") },
    { label: t("Заявка", "Request"), value: orderItem.entry.requestId || orderItem.entry.id },
    { label: t("Адрес", "Address"), value: orderItem.entry.fullAddress || t("Адрес не указан", "No address provided"), wide: true },
    { label: t("Комментарий", "Comment"), value: orderItem.assignment && orderItem.assignment.notes ? orderItem.assignment.notes : t("Пока без комментария", "No comment yet"), wide: true },
  ];

  return `<dialog class="admin-dialog admin-dialog-wide" id="${escapeHtmlAttribute(dialogId)}" aria-labelledby="${escapeHtmlAttribute(`${dialogId}-title`)}"${readOnly ? ' open data-admin-dialog-server-open="true" data-admin-dialog-autopen="true"' : ""}>
    <div class="admin-dialog-panel">
      <div class="admin-dialog-head">
        <div class="admin-dialog-copy-block">
          <p class="admin-card-eyebrow">${t("График", "Schedule")}</p>
          <h2 class="admin-dialog-title" id="${escapeHtmlAttribute(`${dialogId}-title`)}">${escapeHtml(orderItem.entry.customerName || t("Клиент", "Client"))}</h2>
          <p class="admin-dialog-copy">${escapeHtml(formatAdminServiceLabel(orderItem.entry.serviceName || orderItem.entry.serviceType))} • ${escapeHtml(formatCurrencyAmount(orderItem.entry.totalPrice))}</p>
        </div>
        ${readOnly
          ? `<a class="admin-link-button admin-button-secondary" href="${escapeHtmlAttribute(options.closeHref)}">${t("Закрыть", "Close")}</a>`
          : renderAdminDialogCloseButton(dialogId)}
      </div>
      <section class="admin-client-section">
        <div class="admin-subsection-head">
          <h3 class="admin-subsection-title">${t("Назначение", "Assignment")}</h3>
          <div class="admin-inline-badge-row">
            ${renderAssignmentStatusDisplayBadge(orderItem.assignmentStatus)}
            ${renderQuoteOpsStatusBadge(orderItem.entry.status)}
          </div>
        </div>
        <div class="admin-badge-row">
          ${currentTeamMarkup}
        </div>
        ${renderAdminClientInfoGrid(infoItems)}
      </section>
      ${readOnly ? "" : `<section class="admin-client-section">
        <div class="admin-subsection-head">
          <h3 class="admin-subsection-title">${t("Дорога", "Travel")}</h3>
          <span class="admin-action-hint">${t("Маршрут считается один раз от домашнего адреса сотрудника до адреса клиента и сохраняется в назначении.", "The route from the staff member's home address to the client is calculated once and saved with the assignment.")}</span>
        </div>
        ${renderStaffTravelEstimateList(orderItem, { showSourceDetail: true })}
      </section>
      <section class="admin-client-section">
        <div class="admin-subsection-head">
          <h3 class="admin-subsection-title">${t("Команда и смена", "Team and Shift")}</h3>
          <span class="admin-action-hint">${t("По умолчанию дата и время берутся из карточки заказа. Меняйте их только если для команды нужен отдельный слот.", "The order date and time are used by default. Change them only if the team needs a separate time slot.")}</span>
        </div>
        ${missingStaffBlock}
        <form
          class="admin-form-grid"
          method="post"
          action="${ADMIN_STAFF_PATH}"
          data-admin-async-save="true"
          ${getEntryOrderState(orderItem.entry).frequency ? 'data-admin-save-confirm="true" data-admin-recurring-schedule-confirm="true"' : ""}
          data-admin-async-success="${t("Назначение сохранено.", "Assignment saved.")}"
          data-admin-async-error="${t("Не удалось сохранить назначение.", "Could not save the assignment.")}"
        >
          <input type="hidden" name="action" value="save-assignment">
          <input type="hidden" name="entryId" value="${escapeHtmlAttribute(orderItem.entry.id)}">
          <input type="hidden" name="recurringEditScope" value="current">
          <input type="hidden" name="calendarView" value="${escapeHtmlAttribute(new URL(options.closeHref || ADMIN_STAFF_PATH, "http://localhost").searchParams.get("calendarView") || "week")}">
          <input type="hidden" name="expectedScheduleDate" value="${escapeHtmlAttribute(scheduleDateValue)}">
          <input type="hidden" name="expectedScheduleTime" value="${escapeHtmlAttribute(scheduleTimeValue)}">
          <div>
            ${selectableStaff.length > 0
              ? `<div class="admin-checkbox-grid">
                  ${selectableStaff
                    .map(
                      (record) => `<label class="admin-checkbox">
                        <input type="checkbox" name="staffIds" value="${escapeHtmlAttribute(record.id)}"${assignedIds.includes(record.id) ? " checked" : ""}>
                        <span>
                          <strong>${escapeHtml(record.name)}</strong>
                          <small>${escapeHtml([record.role, formatStaffStatusDisplay(record.status)].filter(Boolean).join(" • "))}</small>
                        </span>
                      </label>`
                    )
                    .join("")}
                </div>`
              : `<div class="admin-empty-state">${t("Сначала создайте сотрудника в разделе \"Настройки → Пользователи\". После этого он появится здесь для назначения на заказы.", "Add a staff member under Settings → Users before assigning them to orders.")}</div>`}
          </div>
          <div class="admin-form-grid admin-form-grid-two">
            <label class="admin-label">
              ${t("Дата смены", "Shift date")}
              <input class="admin-input" type="date" name="scheduleDate" value="${escapeHtmlAttribute(scheduleDateValue)}">
            </label>
            <label class="admin-label">
              ${t("Время смены", "Shift time")}
              <input class="admin-input" type="time" name="scheduleTime" value="${escapeHtmlAttribute(scheduleTimeValue)}">
            </label>
            <label class="admin-label">
              ${t("Статус", "Status")}
              <select class="admin-input" name="status">
                ${ASSIGNMENT_STATUS_VALUES.map((status) => `<option value="${escapeHtmlAttribute(status)}"${orderItem.assignmentStatus === status ? " selected" : ""}>${escapeHtml(formatAssignmentStatusDisplay(status))}</option>`).join("")}
              </select>
            </label>
          </div>
          <label class="admin-label">
            ${t("Комментарий", "Comment")}
            <textarea class="admin-input" name="notes" placeholder="${t("Ключи, инструкции по доступу, комментарий для команды", "Keys, access instructions, notes for the team")}">${escapeHtml(orderItem.assignment ? orderItem.assignment.notes : "")}</textarea>
          </label>
          <p class="admin-field-note" data-admin-async-feedback hidden></p>
          <div class="admin-inline-actions">
            <button class="admin-button" type="submit">${t("Сохранить назначение", "Save assignment")}</button>
          </div>
        </form>
        ${orderItem.assignment
          ? `<form class="admin-inline-actions" method="post" action="${ADMIN_STAFF_PATH}">
              <input type="hidden" name="action" value="clear-assignment">
              <input type="hidden" name="entryId" value="${escapeHtmlAttribute(orderItem.entry.id)}">
              <button class="admin-button admin-button-secondary" type="submit">${t("Очистить назначение", "Clear assignment")}</button>
            </form>`
          : ""}
      </section>`}
    </div>
  </dialog>`;
}
function renderStaffAssignmentsTable(orderItems) {
  if (!orderItems.length) {
    return `<div class="admin-empty-state">${t("Пока заказов нет. Как только появятся заявки, здесь можно будет назначать команду и вести график.", "No orders yet. When requests come in, you can assign staff and schedule shifts here.")}</div>`;
  }

  const sortedOrderItems = orderItems
    .slice()
    .sort((left, right) => {
      const leftUnassigned = !left || !Array.isArray(left.assignedStaff) || left.assignedStaff.length === 0;
      const rightUnassigned = !right || !Array.isArray(right.assignedStaff) || right.assignedStaff.length === 0;
      if (leftUnassigned !== rightUnassigned) {
        return leftUnassigned ? -1 : 1;
      }

      const leftHasTimestamp = Number.isFinite(left && left.scheduleTimestamp);
      const rightHasTimestamp = Number.isFinite(right && right.scheduleTimestamp);
      if (leftHasTimestamp && rightHasTimestamp && left.scheduleTimestamp !== right.scheduleTimestamp) {
        return left.scheduleTimestamp - right.scheduleTimestamp;
      }
      if (Boolean(left && left.hasSchedule) !== Boolean(right && right.hasSchedule)) {
        return left && left.hasSchedule ? -1 : 1;
      }

      const leftCreatedAt = Date.parse((left && left.entry && left.entry.createdAt) || "");
      const rightCreatedAt = Date.parse((right && right.entry && right.entry.createdAt) || "");
      return (Number.isFinite(rightCreatedAt) ? rightCreatedAt : 0) - (Number.isFinite(leftCreatedAt) ? leftCreatedAt : 0);
    });

  return `<div class="admin-table-wrap admin-orders-table-wrap">
    <table class="admin-table admin-staff-schedule-table">
      <thead>
        <tr>
          <th>${t("Заказ", "Order")}</th>
          <th>${t("Дата и время", "Date and time")}</th>
          <th>${t("Команда", "Team")}</th>
          <th>${t("Статус", "Status")}</th>
          <th>${t("Дорога", "Travel")}</th>
          <th>${t("Адрес", "Address")}</th>
        </tr>
      </thead>
      <tbody>
        ${sortedOrderItems.map((item) => renderStaffAssignmentTableRow(item)).join("")}
      </tbody>
    </table>
  </div>`;
}
function renderStaffAssignmentDialogs(orderItems, staffRecords, options = {}) {
  if (!Array.isArray(orderItems) || orderItems.length === 0) return "";
  const visibleItems = options.canEdit === false
    ? orderItems.filter((item) => item.entry.id === options.selectedEntryId)
    : orderItems;
  return visibleItems.map((item) => renderStaffAssignmentDialog(item, staffRecords, options)).join("");
}
function renderStaffTravelEstimateList(orderItem, options = {}) {
  const assignedStaff = Array.isArray(orderItem && orderItem.assignedStaff) ? orderItem.assignedStaff : [];
  const travelLegs = Array.isArray(orderItem && orderItem.travelLegs) ? orderItem.travelLegs : [];
  if (assignedStaff.length === 0) {
    return `<span class="admin-table-muted">${t("Появится после назначения команды.", "Available after a team is assigned.")}</span>`;
  }
  if (travelLegs.length === 0) {
    return `<span class="admin-table-muted">${t("Добавьте дату и адрес, чтобы посчитать маршрут.", "Add a date and address to calculate the route.")}</span>`;
  }
  return `<div class="admin-travel-estimate-list${options.compact ? " admin-travel-estimate-list-compact" : ""}">
    ${travelLegs.map((leg) => renderStaffTravelEstimateItem(leg, options)).join("")}
  </div>`;
}
function renderStaffTravelEstimateItem(leg, options = {}) {
  const showStaffName = !options.compact;
  const sourceLabel = normalizeString(leg && leg.sourceLabel, 80) || t("Маршрут", "Route");
  const estimate = leg && leg.travelEstimate ? leg.travelEstimate : null;
  const estimateLabel = estimate ? normalizeString(estimate.label, 120) : "";
  const estimateStatus = estimate ? normalizeString(estimate.status, 40).toLowerCase() : "";
  const savedText =
    estimateStatus === "ok" && estimateLabel
      ? `${sourceLabel}: ${estimateLabel}`
      : estimateStatus === "not-configured"
        ? `${sourceLabel}: ${t("карты не подключены", "maps are not connected")}`
        : estimateStatus === "unavailable"
          ? `${sourceLabel}: ${formatTravelEstimateUnavailableText(estimate) || t("маршрут недоступен", "route unavailable")}`
          : "";
  const fallbackText = leg && leg.status === "missing-destination"
    ? t("У заказа не указан адрес.", "No address is set for this order.")
    : leg && leg.status === "missing-origin"
      ? `${sourceLabel}: ${t("у сотрудника нет домашнего адреса.", "the staff member has no home address.")}`
      : leg && leg.status === "same-place"
        ? `${sourceLabel}: ${t("клинер уже на месте.", "the cleaner is already there.")}`
        : `${sourceLabel}: ${t("маршрут ожидает синхронизации.", "the route is waiting to sync.")}`;
  const travelText = savedText || fallbackText;
  const sourceDetail =
    options.showSourceDetail && leg && leg.sourceType === "previous-order" && leg.sourceTitle
      ? `<span class="admin-table-muted">${t("Точка старта: ", "Starting point: ")}${escapeHtml(leg.sourceTitle)}</span>`
      : "";
  const errorDetail =
    estimateStatus === "unavailable" && estimate && estimate.error
      ? `<span class="admin-table-muted">${t("Причина: ", "Reason: ")}${escapeHtml(formatTravelEstimateUnavailableText(estimate, { technical: true }))}</span>`
      : "";

  return `<div class="admin-table-cell-stack admin-travel-estimate-stack">
    ${showStaffName ? `<span class="admin-table-strong">${escapeHtml((leg && leg.staffName) || t("Сотрудник", "Staff member"))}</span>` : ""}
    <span class="admin-table-muted">${escapeHtml(travelText)}</span>
    ${sourceDetail}
    ${errorDetail}
  </div>`;
}

  return {
    getStaffCalendarTodayDateValue,
    normalizeStaffCalendarDateValue,
    parseStaffCalendarDate,
    addDaysToStaffCalendarDate,
    normalizeStaffTeamCalendarView,
    getStaffTeamCalendarView,
    getStaffTeamCalendarViewDayCount,
    buildStaffTeamCalendarWindow,
    buildStaffTeamCalendarMonthScrollWindows,
    formatStaffTeamCalendarRangeLabel,
    getStaffTeamCalendarStartDate,
    getStaffTeamCalendarColor,
    buildStaffTeamCalendarColorMap,
    renderStaffTeamCalendarColorVars,
    isStaffTeamCalendarAssignmentVisible,
    getStaffTeamCalendarWorkloadCount,
    doesStaffTeamCalendarBlockCoverDay,
    getStaffTeamCalendarDayAssignments,
    getStaffTeamCalendarUnavailableBlocks,
    buildStaffTeamCalendarTimelineSlots,
    isStaffTeamCalendarCellEmpty,
    renderStaffTeamCalendarCellMenu,
    renderStaffTeamCalendarAssignmentEntry,
    renderStaffTeamCalendarAvailabilityEntry,
    renderStaffTeamCalendarCell,
    renderStaffTeamCalendarTable,
    renderCreateStaffDialog,
    getStaffAssignmentDialogId,
    renderStaffAssignmentTableRow,
    renderStaffAssignmentDialog,
    renderStaffAssignmentsTable,
    renderStaffAssignmentDialogs,
    renderStaffTravelEstimateList,
    renderStaffTravelEstimateItem,
  };
}

module.exports = {
  createStaffScheduleUiHelpers,
};
