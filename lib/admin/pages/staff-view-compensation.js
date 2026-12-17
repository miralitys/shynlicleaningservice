"use strict";

const { t } = require("../interface-language");

function createStaffViewCompensationHelpers(deps = {}) {
  const {
    STAFF_COMPENSATION_OPTIONS,
    escapeHtmlAttribute,
    escapeHtmlText,
    formatCurrencyAmount,
    normalizeString,
    renderAdminSelectOptions,
  } = deps;

  function normalizeCompensationFieldValue(value) {
    const normalized = normalizeString(value, 32).replace(/,/g, ".");
    if (!normalized) return "";
    const cleaned = normalized.replace(/[^0-9.]/g, "");
    if (!cleaned) return "";
    const [wholePart, ...fractionParts] = cleaned.split(".");
    const whole = wholePart.replace(/^0+(?=\d)/, "") || "0";
    const fraction = fractionParts.join("").slice(0, 2);
    return fraction ? `${whole}.${fraction}` : whole;
  }

  function formatStaffCompensationTypeLabel(value) {
    return normalizeString(value, 32).toLowerCase() === "percent"
      ? t("Процент (делится в команде)", "Percentage (split across the team)")
      : t("Фиксированная оплата", "Fixed pay");
  }

  function formatStaffCompensationLabel(record = {}) {
    const value = normalizeCompensationFieldValue(
      record && (record.compensationValue || record.salaryValue || record.payRateValue)
    );
    if (!value) return t("Не указана", "Not specified");
    if (normalizeString(record && record.compensationType, 32).toLowerCase() === "percent") {
      return `${value}%${t(" (если один)", " (solo)")}`;
    }
    return formatCurrencyAmount(value);
  }

  function renderStaffCompensationFields(options = {}) {
    const value = normalizeCompensationFieldValue(options.value);
    const type = normalizeString(options.type, 32).toLowerCase() === "percent" ? "percent" : "fixed";

    return `<label class="admin-label">
      ${t("Оплата", "Pay")}
      <input
        class="admin-input"
        type="text"
        name="${escapeHtmlAttribute(options.valueName || "compensationValue")}"
        value="${escapeHtmlText(value)}"
        inputmode="decimal"
        placeholder="${escapeHtmlAttribute(options.placeholder || "30")}"
      >
    </label>
    <label class="admin-label">
      ${t("Тип оплаты", "Pay type")}
      <select class="admin-input" name="${escapeHtmlAttribute(options.typeName || "compensationType")}">
        ${renderAdminSelectOptions(STAFF_COMPENSATION_OPTIONS.map((option) => ({
          ...option,
          label: t(option.label, option.value === "percent" ? "Percentage" : "Fixed pay"),
        })), type)}
      </select>
      <small class="admin-field-hint">${t("Если выбран процент, это ставка за сольный выезд. В команде процент автоматически делится на число назначенных сотрудников.", "The percentage is the solo rate. For a team assignment, it is divided evenly among assigned staff.")}</small>
    </label>`;
  }

  return {
    normalizeCompensationFieldValue,
    formatStaffCompensationTypeLabel,
    formatStaffCompensationLabel,
    renderStaffCompensationFields,
  };
}

module.exports = {
  createStaffViewCompensationHelpers,
};
