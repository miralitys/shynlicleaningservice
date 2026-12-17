"use strict";

const { t } = require("../interface-language");
const { formatSquareFeetBucket } = require("../../quote-pricing");

const ROOMS = { office: ["Кабинет", "Office"], sunroom: ["Солнечная комната", "Sunroom"], familyRoom: ["Семейная комната", "Family room"], loft: ["Лофт", "Loft"] };
const SERVICES = {
  ovenCleaning: ["Духовка внутри", "Inside oven"], dishwasherCleaning: ["Посудомоечная машина внутри", "Inside dishwasher"],
  refrigeratorCleaning: ["Холодильник внутри", "Inside refrigerator"], baseboardCleaning: ["Плинтусы во всём доме", "Baseboards throughout the home"],
  doorsCleaning: ["Двери", "Doors"], insideCabinets: ["Шкафы внутри", "Inside cabinets"], rangeHood: ["Вытяжка", "Range hood"],
  furniturePolishing: ["Полировка деревянной мебели", "Wood furniture polishing"], topKitchenCabinets: ["Верх кухонных шкафов", "Tops of kitchen cabinets"],
  interiorWindowsCleaning: ["Окна внутри без направляющих", "Interior windows without tracks"], interiorWindowsWithTracks: ["Окна внутри с направляющими", "Interior windows with tracks"],
  slidingDoorInterior: ["Стеклянные двери изнутри с направляющими", "Interior side of glass doors with tracks"],
  slidingDoorBothSides: ["Стеклянные двери с двух сторон с направляющими", "Both sides of glass doors with tracks"],
  chandelierCleaning: ["Люстра", "Chandelier"], blindsCleaning: ["Жалюзи", "Blinds"], bedLinenChange: ["Смена постельного белья / чехлов дивана", "Change bed linens / sofa covers"],
};
const token = value => String(value).toLowerCase().replace(/[\s_\-/]+/g, "");
const SERVICE_NAMES = Object.fromEntries(Object.entries(SERVICES).map(([key, label]) => [token(key), label]));
for (const [alias, key] of Object.entries({
  insideoven: "ovenCleaning", insideovencleaning: "ovenCleaning", oven: "ovenCleaning",
  fridge: "refrigeratorCleaning", insidefridge: "refrigeratorCleaning", insidefridgecleaning: "refrigeratorCleaning",
  fridgecleaning: "refrigeratorCleaning", insiderefrigeratorcleaning: "refrigeratorCleaning",
  baseboards: "baseboardCleaning", doors: "doorsCleaning",
  cabinets: "insideCabinets", insidecabinetscleaning: "insideCabinets", woodfurniturepolishing: "furniturePolishing",
})) SERVICE_NAMES[alias] = SERVICES[key];

const LABELS = {
  ...ROOMS, ...SERVICES, name: ["Имя", "Name"], email: ["Email", "Email"], phone: ["Телефон", "Phone"], address: ["Адрес", "Address"],
  propertyType: ["Тип жилья", "Property type"], rooms: ["Спальни", "Bedrooms"], bedrooms: ["Спальни", "Bedrooms"], roomCount: ["Спальни", "Bedrooms"],
  bathrooms: ["Санузлы", "Bathrooms"], bathroomCount: ["Санузлы", "Bathrooms"], squareFootage: ["Площадь, кв. футы", "Area, sq ft"],
  squareMeters: ["Площадь", "Area"], pets: ["Питомцы", "Pets"], hasPets: ["Питомцы", "Pets"], basementCleaning: ["Уборка подвала", "Basement cleaning"],
  notes: ["Комментарий", "Comment"], specialInstructions: ["Особые указания", "Special instructions"], sizeDetails: ["Параметры жилья", "Property details"],
  additionalRooms: ["Дополнительные комнаты", "Additional rooms"], quantityServices: ["Количество дополнительных услуг", "Add-on service quantities"],
  services: ["Дополнительные услуги", "Add-on services"], refrigeratorCondition: ["Холодильник внутри", "Inside refrigerator"], cabinetsCondition: ["Шкафы внутри", "Inside cabinets"],
  label: ["Название", "Label"], hint: ["Уточнение", "Hint"], completed: ["Выполнено", "Completed"], text: ["Комментарий", "Comment"], comment: ["Комментарий", "Comment"],
  authorName: ["Автор", "Author"], authorEmail: ["Email автора", "Author email"], createdAt: ["Создано", "Created"], updatedAt: ["Обновлено", "Updated"],
  items: ["Выплаты", "Payroll entries"], staffName: ["Сотрудник", "Staff member"], staffId: ["ID сотрудника", "Staff ID"], id: ["ID", "ID"],
  compensationType: ["Способ расчёта", "Pay type"], compensationValue: ["Ставка", "Rate"], appliedCompensationValue: ["Применённая ставка", "Applied rate"],
  teamSize: ["Клинеров в команде", "Cleaners on team"], orderTotalCents: ["Сумма заказа", "Order total"], amountCents: ["К выплате", "Owed"],
  status: ["Статус", "Status"], paidAt: ["Дата выплаты", "Payment date"], paidByName: ["Выплату отметил", "Marked paid by"], paidByEmail: ["Email сотрудника", "Staff email"],
  automaticNotificationsEnabled: ["Автосообщения", "Automatic messages"], paymentNotificationsEnabled: ["Уведомления об оплате", "Payment notifications"],
};
const ORDER_STATUSES = {
  new: ["Новый", "New"], scheduled: ["Запланировано", "Scheduled"], enroute: ["В пути", "En route"], inprogress: ["В пути", "En route"],
  cleaningstarted: ["Начать уборку", "Start cleaning"], startcleaning: ["Начать уборку", "Start cleaning"], checklist: ["Чеклист", "Checklist"],
  photo: ["Фото", "Photos"], photos: ["Фото", "Photos"], cleaningcomplete: ["Уборка завершена", "Cleaning complete"], cleaningcompleted: ["Уборка завершена", "Cleaning complete"],
  invoicesent: ["Инвойс отправлен", "Invoice sent"], paid: ["Оплачено", "Paid"], awaitingreview: ["Ждём отзыв", "Awaiting review"], waitingreview: ["Ждём отзыв", "Awaiting review"],
  completed: ["Завершено", "Completed"], canceled: ["Отменено", "Canceled"], cancelled: ["Отменено", "Canceled"], rescheduled: ["Перенесено", "Rescheduled"], owed: ["К выплате", "Owed"],
};
const ENUMS = {
  status: ORDER_STATUSES,
  paymentStatus: { paid: ["Оплачено", "Paid"], unpaid: ["Не оплачено", "Unpaid"], partial: ["Частично оплачено", "Partially paid"] },
  paymentMethod: { cash: ["Наличные", "Cash"], card: ["Карта", "Card"], check: ["Чек", "Check"], cheque: ["Чек", "Check"], invoice: ["Инвойс", "Invoice"], zelle: ["Zelle", "Zelle"], venmo: ["Venmo", "Venmo"] },
  frequency: { weekly: ["Каждую неделю", "Weekly"], biweekly: ["Каждые 2 недели", "Every 2 weeks"], every3weeks: ["Каждые 3 недели", "Every 3 weeks"], monthly: ["Каждый месяц", "Monthly"], onetime: ["Разовая уборка", "One-time cleaning"] },
  serviceType: { standard: ["Стандартная уборка", "Standard cleaning"], regular: ["Стандартная уборка", "Standard cleaning"], deep: ["Генеральная уборка", "Deep cleaning"],
    movein: ["Уборка перед въездом", "Move-in cleaning"], moveincleaning: ["Уборка перед въездом", "Move-in cleaning"], moveout: ["Уборка после выезда", "Move-out cleaning"],
    moveoutcleaning: ["Уборка после выезда", "Move-out cleaning"], moving: ["Уборка при въезде / выезде", "Move-in / move-out cleaning"], moveinout: ["Уборка при въезде / выезде", "Move-in / move-out cleaning"],
    estimate: ["Бесплатная оценка на дому", "Free in-home estimate"], freeestimate: ["Бесплатная оценка на дому", "Free in-home estimate"],
    inhomeestimate: ["Бесплатная оценка на дому", "Free in-home estimate"], freeinhomeestimate: ["Бесплатная оценка на дому", "Free in-home estimate"] },
  propertyType: { house: ["Дом", "House"], home: ["Дом", "House"], townhouse: ["Таунхаус", "Townhouse"], townhome: ["Таунхаус", "Townhouse"],
    apartment: ["Квартира", "Apartment"], apt: ["Квартира", "Apartment"], flat: ["Квартира", "Apartment"], office: ["Офис", "Office"], airbnb: ["Жильё Airbnb", "Airbnb property"] },
  compensationType: { fixed: ["Фиксированная сумма", "Fixed amount"], percent: ["Процент", "Percentage"] },
};
const BOOLEAN_FIELDS = new Set(["initialCleaning", "consent", "basementCleaning", "policyAccepted", "photosSkipped",
  "automaticNotificationsEnabled", "paymentNotificationsEnabled", "completed"]);
const STRUCTURED_FIELDS = new Set(["additionalRooms", "quantityServices", "services", "checklistItems", "cleanerComments",
  "addressBook", "payrollOverrides", "payroll", "assignedStaff", "removedAddressKeys"]);
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dateTime = Object.fromEntries(["ru-RU", "en-US"].map(locale =>
  [locale, new Intl.DateTimeFormat(locale, { timeZone: "America/Chicago", dateStyle: "short", timeStyle: "short" })]));
const squareFootage = ["700–1 200", "1 201–2 000", "2 001–2 500", "2 501–3 000", "3 001–3 500", "3 501–4 000", "4 001–5 000", "5 001 и более"];
const squareFootageCodes = [950, 1600, 2250, 2750, 3250, 3750, 4500, 5500];

function normalizeBoolean(value) {
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : value;
  if ([true, 1, "yes", "true", "1", "on"].includes(normalized)) return true;
  if ([false, 0, "no", "false", "0", "off", "none"].includes(normalized)) return false;
  return null;
}

function booleanLabel(value) {
  const state = normalizeBoolean(value);
  return state === null ? null : state ? t("Да", "Yes") : t("Нет", "No");
}

function scalarLabel(field, value) {
  if (value == null || value === "") return t("Не указано", "Not specified");
  const key = field.split(".").pop();
  const code = token(value);
  if (typeof value === "boolean" || BOOLEAN_FIELDS.has(key)) return booleanLabel(value) || String(value);
  if (key === "hasPets" || key === "pets") return (code === "cat" ? t("Кошка", "Cat") : code === "dog" ? t("Собака", "Dog") : "") || booleanLabel(value) || String(value);
  if (key === "refrigeratorCondition" || key === "cabinetsCondition") {
    const labels = key === "cabinetsCondition" ? { emptied: t("Освобождены", "Emptied"), notemptied: t("Не освобождены", "Not emptied") }
      : { emptied: t("Освобождён", "Emptied"), notemptied: t("Не освобождён", "Not emptied") };
    return (Object.hasOwn(labels, code) ? labels[code] : "") || (code === "none" || code === "no" ? t("Не заказано", "Not requested") : String(value));
  }
  if (Object.hasOwn(ENUMS, key)) return (Object.hasOwn(ENUMS[key], code) ? t(...ENUMS[key][code]) : "") ||
    (["notset", "none"].includes(code) ? t("Не указано", "Not specified") : String(value));
  if (["totalPrice", "amountCents", "orderTotalCents"].includes(key) && Number.isFinite(Number(value)))
    return money.format(Number(value) / (key.endsWith("Cents") ? 100 : 1));
  if (key === "serviceDurationMinutes" && Number.isFinite(Number(value))) {
    const minutes = Number(value);
    return [Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}${t(" ч", " hr")}` : "", minutes % 60 || !minutes ? `${minutes % 60}${t(" мин", " min")}` : ""].filter(Boolean).join(" ");
  }
  if (key === "squareMeters" && Number.isFinite(Number(value))) {
    const number = Number(value);
    if (number >= 8 && formatSquareFeetBucket(number)) return formatSquareFeetBucket(number);
    const range = squareFootage[number] || squareFootage[squareFootageCodes.indexOf(number)] || (number === 6500 ? squareFootage[7] : "");
    return `${range === squareFootage[7] ? t(range, "5,001 or more") : range || value}${t(" кв. футов", " sq ft")}`;
  }
  if (/At$/.test(key) && /^\d{4}-\d{2}-\d{2}T/.test(String(value)) && Number.isFinite(Date.parse(value)))
    return dateTime[t("ru-RU", "en-US")].format(new Date(value));
  if ((key === "selectedDate" || key === "recurringSeriesCanceledFromDate") && /^\d{4}-\d{2}-\d{2}$/.test(String(value)))
    return t(String(value).split("-").reverse().join("."), String(value));
  return String(value);
}

function renderAuditValue(field, source, escape) {
  const key = field.split(".").pop();
  let value = source;
  // Some old journal records contain structured values encoded as JSON strings.
  if (STRUCTURED_FIELDS.has(key) && typeof value === "string" && /^[\[{]/.test(value.trim())) {
    try { value = JSON.parse(value); } catch { /* Keep an unreadable legacy value visible rather than losing it. */ }
  }
  const text = item => escape(String(item)).replace(/\r?\n/g, "<br>");
  const list = (items, empty = t("Нет записей", "No entries")) => items.length
    ? `<ul class="audit-value-list">${items.map(item => `<li>${item}</li>`).join("")}</ul>` : text(empty);
  const label = name => Object.hasOwn(LABELS, name) ? t(...LABELS[name]) : name;
  const service = name => Object.hasOwn(SERVICE_NAMES, token(name)) ? t(...SERVICE_NAMES[token(name)]) : String(name);
  if (key === "services" && typeof value === "string" && value.trim()) value = ["none", "notset", "no"].includes(token(value))
    ? [] : value.split(",").map(item => item.trim()).filter(Boolean);
  if (value == null || value === "") return text(t("Не указано", "Not specified"));
  if (key === "recurringSchedule" && typeof value === "object") return text(
    `${scalarLabel("selectedDate", value.date)}, ${value.time}, ${scalarLabel("frequency", value.frequency)}`
  );
  if (key === "services" && Array.isArray(value)) return list(value.map(item => text(service(item))), t("Не выбраны", "None selected"));
  if (["additionalRooms", "quantityServices"].includes(key) && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value).filter(([name, count]) => !(Object.hasOwn(ROOMS, name) || Object.hasOwn(SERVICES, name)) || Number(count) !== 0);
    return list(entries.map(([name, count]) => `${text(key === "quantityServices" ? service(name) : label(name))}: ${text(count)}`),
      key === "additionalRooms" ? t("Нет дополнительных комнат", "No additional rooms") : t("Не выбраны", "None selected"));
  }
  if (key === "checklistItems" && Array.isArray(value)) return list(value.map(item => {
    if (!item || typeof item !== "object") return text(item);
    const completed = normalizeBoolean(item.completed);
    const status = completed === true ? t("Выполнено", "Completed") : completed === false ? t("Не выполнено", "Not completed") : t("Статус не указан", "No status set");
    return `<strong>${text(item.label || t("Пункт чеклиста", "Checklist item"))}</strong> — ${status}${item.hint ? `<small>${text(item.hint)}</small>` : ""}`;
  }), t("Чеклист пуст", "Checklist is empty"));
  if (key === "cleanerComments" && Array.isArray(value)) return list(value.map(item => {
    if (!item || typeof item !== "object") return text(item);
    const author = item.authorName || item.authorEmail || t("Автор не указан", "Author not specified");
    return `<strong>${text(author)}</strong>: ${text(item.text || item.comment || item.body || t("Не указано", "Not specified"))}`;
  }));
  if (key === "payrollOverrides" && typeof value === "object" && !Array.isArray(value))
    return list(Object.entries(value).map(([staffId, amount]) => `${text(`${t("Сотрудник (ID: ", "Staff member (ID: ")}${staffId})`)}: ${text(Number.isFinite(Number(amount)) ? money.format(Number(amount)) : amount)}`), t("Нет фиксированных сумм", "No fixed amounts"));
  if (Array.isArray(value)) return list(value.map(item => renderAuditValue(field, item, escape)));
  if (typeof value === "object") return list(Object.entries(value).map(([name, item]) =>
    `<strong>${text(label(name))}:</strong> ${renderAuditValue(name, item, escape)}`));
  return text(scalarLabel(field, value));
}

module.exports = { renderAuditValue };
