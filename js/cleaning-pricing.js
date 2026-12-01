(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ShynliPricing = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PRICING = Object.freeze({
    regular: Object.freeze({
      basePrices: Object.freeze({
        weekly: 101,
        biweekly: 111,
        monthly: 121,
      }),
      roomPrice: 12,
      firstBathroomPrice: 22,
      bathroomStepPrice: 12,
      bathroomStepSize: 0.5,
      squareFeetStepPrice: 30,
      basementCleaningFee: 45,
      includedServices: Object.freeze([]),
      defaultSelectedServices: Object.freeze([]),
    }),
    deep: Object.freeze({
      basePrice: 84.5,
      roomPrice: 22.5,
      firstBathroomPrice: 45,
      bathroomStepPrice: 22.5,
      bathroomStepSize: 0.5,
      squareFeetStepPrice: 30,
      basementCleaningFee: 65,
      includedServices: Object.freeze(["baseboardCleaning"]),
      defaultSelectedServices: Object.freeze([
        "baseboardCleaning",
        "doorsCleaning",
      ]),
    }),
    moving: Object.freeze({
      basePrice: 129.5,
      roomPrice: 22.5,
      firstBathroomPrice: 45,
      bathroomStepPrice: 22.5,
      bathroomStepSize: 0.5,
      squareFeetStepPrice: 30,
      basementCleaningFee: 65,
      includedServices: Object.freeze(["baseboardCleaning"]),
      defaultSelectedServices: Object.freeze([
        "ovenCleaning",
        "refrigeratorCleaning",
        "insideCabinets",
        "baseboardCleaning",
        "doorsCleaning",
        "rangeHood",
      ]),
      servicePrices: Object.freeze({ rangeHood: 25 }),
    }),
    squareFeetIncluded: 1200,
    squareFeetStep: 500,
    squareFeetStepPrice: 30,
    services: Object.freeze({
      ovenCleaning: 45,
      dishwasherCleaning: 30,
      refrigeratorCleaning: 45,
      baseboardCleaning: 22,
      doorsCleaning: 45,
      insideCabinets: 45,
      rangeHood: 22,
      furniturePolishing: 20,
      topKitchenCabinets: 45,
    }),
    quantityServices: Object.freeze({
      interiorWindowsCleaning: 6,
      interiorWindowsWithTracks: 8,
      slidingDoorInterior: 12,
      slidingDoorBothSides: 20,
      chandelierCleaning: 65,
      blindsCleaning: 8,
      bedLinenChange: 8,
    }),
  });

  const SERVICE_TYPE_NAMES = Object.freeze({
    regular: "Regular Cleaning",
    deep: "Deep Cleaning",
    moving: "Move In/Move Out Clean",
  });
  const ALLOWED_ROOM_COUNTS = new Set(Array.from({ length: 10 }, (_, i) => i + 1));
  const ALLOWED_BATHROOM_COUNTS = new Set(Array.from({ length: 19 }, (_, i) => 1 + i * 0.5));
  const SQUARE_FEET_PRICING_BUCKETS = Object.freeze([
    Object.freeze({ max: 1200, step: 0 }),
    Object.freeze({ max: 2000, step: 1 }),
    Object.freeze({ max: 2500, step: 2 }),
    Object.freeze({ max: 3000, step: 3 }),
    Object.freeze({ max: 3500, step: 4 }),
    Object.freeze({ max: 4000, step: 5 }),
    Object.freeze({ max: 5000, step: 6 }),
    ...Array.from({ length: 10 }, (_, i) => Object.freeze({ max: 5500 + i * 500, step: 7 + i })),
  ]);
  const ALLOWED_SQUARE_FEET_BUCKETS = Object.freeze(SQUARE_FEET_PRICING_BUCKETS.map(bucket => bucket.step));

  function formatSquareFeetBucket(value) {
    const step = Number(value);
    if (!Number.isInteger(step) || !ALLOWED_SQUARE_FEET_BUCKETS.includes(step)) return "";
    const min = step === 0 ? 700 : SQUARE_FEET_PRICING_BUCKETS[step - 1].max + 1;
    return `${min.toLocaleString("en-US")} - ${SQUARE_FEET_PRICING_BUCKETS[step].max.toLocaleString("en-US")} sq ft`;
  }

  function normalizeString(value, maxLength = 500) {
    return String(value || "")
      .trim()
      .slice(0, maxLength);
  }

  function normalizeInteger(value, fallback = 0, min = 0, max = 9999) {
    const parsed = Number.parseInt(String(value ?? "").trim(), 10);
    if (!Number.isFinite(parsed)) return fallback;
    if (parsed < min) return min;
    if (parsed > max) return max;
    return parsed;
  }

  function normalizeBoolean(value) {
    if (value === true) return true;
    const normalized = String(value || "")
      .trim()
      .toLowerCase();
    return (
      normalized === "yes" ||
      normalized === "true" ||
      normalized === "1" ||
      normalized === "on"
    );
  }

  function parseBathroomCount(value, fallback = 0) {
    const rawValue = String(value ?? "")
      .trim()
      .replace(",", ".");
    if (!rawValue) return fallback;
    if (rawValue.endsWith("+")) {
      const base = Number.parseFloat(rawValue.slice(0, -1));
      return Number.isFinite(base) ? base + 0.5 : fallback;
    }
    const parsed = Number.parseFloat(rawValue);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function normalizeRoomCount(value) {
    const parsed = normalizeInteger(value, 1, 1, 10);
    return ALLOWED_ROOM_COUNTS.has(parsed) ? parsed : 1;
  }

  function normalizeBathroomCount(value) {
    const parsed = parseBathroomCount(value, 1);
    return ALLOWED_BATHROOM_COUNTS.has(parsed) ? parsed : 1;
  }

  function normalizeSquareFeetBucket(value) {
    const parsed = normalizeInteger(value, 0, 0, 999999);
    if (parsed <= 0) return 0;

    // The pricing page stores square footage as step indexes. Keep that as the
    // canonical representation, and map old raw-square-foot submissions into it.
    if (ALLOWED_SQUARE_FEET_BUCKETS.includes(parsed)) return parsed;

    for (const bucket of SQUARE_FEET_PRICING_BUCKETS) {
      if (parsed <= bucket.max) return bucket.step;
    }

    return ALLOWED_SQUARE_FEET_BUCKETS[ALLOWED_SQUARE_FEET_BUCKETS.length - 1];
  }

  function normalizeServiceType(value) {
    const normalized = normalizeString(value, 32).toLowerCase();
    if (normalized === "deep") return "deep";
    if (["moving", "move-in/out", "move-in", "move-out"].includes(normalized))
      return "moving";
    return "regular";
  }

  function normalizeFrequency(value, serviceType = "regular") {
    if (serviceType !== "regular") return "";
    const normalized = normalizeString(value, 32).toLowerCase();
    if (
      normalized === "weekly" ||
      normalized === "monthly" ||
      normalized === "biweekly" ||
      normalized === "every3weeks"
    )
      return normalized;
    return "biweekly";
  }

  function normalizeServiceList(value) {
    const list = Array.isArray(value)
      ? value
      : typeof value === "string"
        ? value.split(",")
        : [];

    return Array.from(
      new Set(
        list
          .map((entry) => normalizeString(entry, 64))
          .filter(
            (entry) =>
              entry &&
              Object.prototype.hasOwnProperty.call(PRICING.services, entry),
          ),
      ),
    );
  }

  function normalizeQuantityServices(rawValue) {
    const quantitySource =
      rawValue && typeof rawValue === "object" && !Array.isArray(rawValue)
        ? rawValue
        : {};
    return Object.fromEntries(
      Object.keys(PRICING.quantityServices).map((key) => [
        key,
        normalizeInteger(quantitySource[key], 0, 0, 200),
      ]),
    );
  }

  function normalizeQuotePricingInput(rawInput = {}) {
    const quote = rawInput.calculatorData || rawInput.quote || rawInput;
    const serviceType = normalizeServiceType(quote.serviceType);

    return {
      serviceType,
      frequency: normalizeFrequency(quote.frequency, serviceType),
      rooms: normalizeRoomCount(quote.rooms),
      additionalRooms: Object.fromEntries(
        ["office", "sunroom", "familyRoom", "loft"].map((key) => [
          key,
          normalizeInteger(
            quote.additionalRooms && quote.additionalRooms[key],
            0,
            0,
            20,
          ),
        ]),
      ),
      hasPets: ["cat", "dog", "yes", "true", "1", "on"].includes(
        String(quote.hasPets || "").toLowerCase(),
      ),
      refrigeratorCondition:
        quote.refrigeratorCondition === "notEmptied" ? "notEmptied" : "emptied",
      cabinetsCondition:
        quote.cabinetsCondition === "notEmptied" ? "notEmptied" : "emptied",
      bathrooms: normalizeBathroomCount(quote.bathrooms),
      squareMeters: normalizeSquareFeetBucket(quote.squareMeters),
      basementCleaning: normalizeBoolean(quote.basementCleaning),
      services: normalizeServiceList(quote.services),
      quantityServices: normalizeQuantityServices(quote.quantityServices),
      selectedDate: normalizeString(quote.selectedDate, 32),
      selectedTime: normalizeString(quote.selectedTime, 32),
      formattedDateTime: normalizeString(quote.formattedDateTime, 120),
      address: normalizeString(quote.address, 500),
      fullAddress: normalizeString(quote.fullAddress, 500),
      addressLine2: normalizeString(quote.addressLine2, 200),
      city: normalizeString(quote.city, 120),
      state: normalizeString(quote.state, 32),
      zipCode: normalizeString(quote.zipCode, 32),
    };
  }

  function getRegularBasePrice(frequency) {
    const normalizedFrequency = normalizeFrequency(frequency);
    return (
      PRICING.regular.basePrices[
        normalizedFrequency === "every3weeks" ? "biweekly" : normalizedFrequency
      ] ?? PRICING.regular.basePrices.biweekly
    );
  }

  function calculateBedroomPrice(serviceType, rooms) {
    const typePricing = PRICING[serviceType] || PRICING.regular;
    return rooms * (typePricing.roomPrice || 0);
  }

  function calculateBathroomPrice(typePricing, bathrooms) {
    if (!bathrooms || bathrooms <= 0) return 0;
    const firstBathroomPrice = typePricing.firstBathroomPrice ?? 0;
    const bathroomStepPrice =
      typePricing.bathroomStepPrice ?? typePricing.bathroomPrice ?? 0;
    const bathroomStepSize = typePricing.bathroomStepSize ?? 0.5;

    if (bathrooms <= 1) return firstBathroomPrice;

    return (
      firstBathroomPrice +
      Math.max(0, (bathrooms - 1) / bathroomStepSize) * bathroomStepPrice
    );
  }

  function calculateSquareFeetPrice(typePricing, squareFeet) {
    const squareFeetStep = normalizeSquareFeetBucket(squareFeet);
    const stepPrice =
      typePricing.squareFeetStepPrice !== undefined
        ? typePricing.squareFeetStepPrice
        : PRICING.squareFeetStepPrice;

    return squareFeetStep * stepPrice;
  }

  function getBasementCleaningFee(serviceType) {
    const typePricing = PRICING[serviceType] || PRICING.regular;
    return typePricing.basementCleaningFee ?? 0;
  }

  function calculateQuotePricing(rawInput = {}) {
    const quote = normalizeQuotePricingInput(rawInput);
    const typePricing = PRICING[quote.serviceType] || PRICING.regular;
    const includedServices = typePricing.includedServices || [];
    const input = rawInput.calculatorData || rawInput.quote || rawInput;
    const requestedServices = Object.prototype.hasOwnProperty.call(
      input,
      "services",
    )
      ? quote.services
      : typePricing.defaultSelectedServices;
    const selectedServices = Array.from(
      new Set([...(requestedServices || []), ...includedServices]),
    ).filter(
      (key) => key !== "topKitchenCabinets" || quote.serviceType !== "regular",
    );

    let total =
      quote.serviceType === "regular"
        ? getRegularBasePrice(quote.frequency)
        : typePricing.basePrice;

    total += calculateBedroomPrice(
      quote.serviceType,
      quote.rooms +
        Object.values(quote.additionalRooms).reduce(
          (sum, count) => sum + count,
          0,
        ),
    );
    if (quote.hasPets) total += 25;
    total += calculateBathroomPrice(typePricing, quote.bathrooms);
    total += calculateSquareFeetPrice(typePricing, quote.squareMeters);

    if (quote.basementCleaning) {
      total += getBasementCleaningFee(quote.serviceType);
    }

    for (const service of selectedServices) {
      total += getServicePrice(service, quote);
    }

    for (const [serviceKey, quantity] of Object.entries(
      quote.quantityServices,
    )) {
      total += quantity * (PRICING.quantityServices[serviceKey] || 0);
    }

    const totalPrice = Number(total.toFixed(2));

    return {
      ...quote,
      services: selectedServices,
      includedServices: [...includedServices],
      defaultSelectedServices: [...(typePricing.defaultSelectedServices || [])],
      pricingFrequency:
        quote.frequency === "every3weeks" ? "biweekly" : quote.frequency,
      frequencyNotice:
        quote.frequency === "every3weeks"
          ? "Every 3 weeks is estimated at the biweekly rate. Your manager may adjust it to the monthly rate based on home condition."
          : "",
      totalPrice,
      fullPriceBeforeDiscount: totalPrice,
      ...calculateCleaningDuration(totalPrice, 2),
      totalPriceCents: Math.round(totalPrice * 100),
      currency: "usd",
      serviceName: SERVICE_TYPE_NAMES[quote.serviceType] || "Cleaning Service",
    };
  }

  function roundCustomerQuotePricing(pricing) {
    const totalPrice = Math.ceil(pricing.totalPriceCents / 100);
    return {
      ...pricing,
      totalPrice,
      fullPriceBeforeDiscount: totalPrice,
      totalPriceCents: totalPrice * 100,
    };
  }

  function calculateCleaningDuration(fullPrice, cleanerCount = 2) {
    const count = Number(cleanerCount);
    const cleaners = Number.isInteger(count) && count > 0 ? count : 2;
    const price = Math.max(0, Number(fullPrice) || 0);
    const estimatedDurationMinutes = Math.round((price / 45 / cleaners * 60) / 15) * 15;
    const serviceDurationMinutes = price > 0 ? estimatedDurationMinutes + 30 : 0;
    function label(minutes) {
      const hours = Math.floor(minutes / 60);
      const remainder = minutes % 60;
      return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
    }
    return { cleanerCount: cleaners, estimatedDurationMinutes, serviceDurationMinutes,
      durationLabel: `${label(estimatedDurationMinutes)} - ${label(serviceDurationMinutes)}` };
  }

  function getServicePrice(service, quote = {}) {
    if (service === "refrigeratorCleaning")
      return quote.refrigeratorCondition === "notEmptied" ? 90 : 45;
    if (service === "insideCabinets")
      return quote.cabinetsCondition === "notEmptied" ? 90 : 45;
    const typePrices = (PRICING[quote.serviceType] || {}).servicePrices || {};
    return typePrices[service] || PRICING.services[service] || 0;
  }

  return {
    ALLOWED_BATHROOM_COUNTS,
    ALLOWED_ROOM_COUNTS,
    ALLOWED_SQUARE_FEET_BUCKETS,
    PRICING,
    SQUARE_FEET_PRICING_BUCKETS,
    SERVICE_TYPE_NAMES,
    calculateQuotePricing,
    roundCustomerQuotePricing,
    calculateCleaningDuration,
    getServicePrice,
    calculateBathroomPrice,
    calculateBedroomPrice,
    calculateSquareFeetPrice,
    formatSquareFeetBucket,
    getBasementCleaningFee,
    getRegularBasePrice,
    normalizeQuotePricingInput,
  };
});
