#!/usr/bin/env node
"use strict";

const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const { URL } = require("url");
const accountAuth = require("./lib/account-auth");
const {
  loadAccountInviteEmailConfig,
  sendAccountInviteEmail,
  sendOrderPolicyConfirmationEmail,
  sendQuoteRequestConfirmationEmail,
  sendReviewRequestEmail,
  sendStaffW9ReminderEmail,
  sendTestEmail,
} = require("./lib/account-invite-email");
const { createAutoNotificationService } = require("./lib/auto-notifications");
const { createAdminAuditStore } = require("./lib/admin-audit-store");
const { createAuditedQuoteOpsLedger, runAuditContext } = require("./lib/admin-audit");
const { createAdminMailStore } = require("./lib/admin-mail-store");
const {
  createAdminGoogleMailClient,
  createAdminGoogleMailIntegration,
} = require("./lib/admin-google-mail");
const { createAccountRequestHandler } = require("./lib/account/handlers");
const { createAccountRenderers } = require("./lib/account/render");
const { createApiHandlers } = require("./lib/api/handlers");
const { createAdminDomainHelpers } = require("./lib/admin/domain");
const { createAdminRequestHandler } = require("./lib/admin/handlers");
const { createAdminPageRenderers } = require("./lib/admin/render-pages");
const { createAdminSharedRenderers } = require("./lib/admin/render-shared");
const {
  createAdminGoogleCalendarClient,
  createAdminGoogleCalendarIntegration,
} = require("./lib/admin-google-calendar");
const { createRequestHelpers } = require("./lib/http/request");
const { createTimingHelpers } = require("./lib/http/timing");
const { createSiteStaticHelpers } = require("./lib/site/assets");
const { BLOG_ARTICLES } = require("./lib/site/blog-articles");
const BLOG_WAVE_THREE_REDIRECTS = require("./lib/site/blog-wave-three-redirects.json");
const { citySeo, citySeoLastmod } = require("./lib/site/city-seo");
const { pages: SERVICE_EDITORIAL_PAGES } = require("./lib/site/service-editorial-data");
const { DEFAULT_GOOGLE_TAG_MANAGER_CONTAINER_ID } = require("./lib/site/google-tag-manager");
const { createSiteRequestHandler, loadSiteRoutes } = require("./lib/site/request-handler");
const { createPublicHtmlPreparer } = require("./lib/site/html-preparation");
const { SERVICE_AREA_ZIP_MAP } = require("./lib/service-area-zips");
const {
  PAYMENT_SHORT_LINK_PATH_PREFIX,
  buildPaymentShortLink,
  normalizePaymentShortCode,
  resolvePaymentShortLink,
} = require("./lib/payment-short-links");
const {
  applyStripeCheckoutPaymentOptions,
  ensureStripePaymentMethodDomain,
} = require("./lib/stripe-checkout-options");
const {
  ADMIN_POLICY_ACCEPTANCE_API_BASE_PATH,
  createOrderPolicyAcceptanceService,
} = require("./lib/order-policy");
const {
  createQuoteOpsStore: createQuoteOpsStoreModule,
  filterQuoteOpsEntries: filterQuoteOpsEntriesModule,
} = require("./lib/quote-ops/store");
const {
  createBufferedLogger,
  createEventLoopStats,
  createRequestPerfWindow,
  getMemoryUsageSnapshot,
  getPerfAlertReasons,
} = require("./lib/runtime/perf");
const { buildWatchedVisitLog } = require("./lib/runtime/watched-visits");
const { evaluateStartupEnvIntegrity } = require("./lib/runtime/env-integrity");
const { createAdminOrderMediaStorage } = require("./lib/admin-order-media-storage");
const { getEntryOrderState } = require("./lib/admin-order-state");
const { createAdminOrdersRecurringHelpers } = require("./lib/admin/handlers-orders-recurring");
const { startRecurringOrderMaintenance } = require("./lib/recurring-order-maintenance");
const { createStaffTravelEstimateService } = require("./lib/staff-travel-estimates");
let createSupabaseQuoteOpsClient;
let loadSupabaseQuoteOpsConfig;
try {
  ({ createSupabaseQuoteOpsClient, loadSupabaseQuoteOpsConfig } = require("./lib/supabase-quote-ops"));
} catch (error) {
  createSupabaseQuoteOpsClient = null;
  loadSupabaseQuoteOpsConfig = null;
}
let createSupabaseAdminStaffClient;
try {
  ({ createSupabaseAdminStaffClient } = require("./lib/supabase-admin-staff"));
} catch (error) {
  createSupabaseAdminStaffClient = null;
}
let createSupabaseAdminUsersClient;
try {
  ({ createSupabaseAdminUsersClient } = require("./lib/supabase-admin-users"));
} catch (error) {
  createSupabaseAdminUsersClient = null;
}
let createSupabaseAdminMailClient;
try {
  ({ createSupabaseAdminMailClient } = require("./lib/supabase-admin-mail"));
} catch (error) {
  createSupabaseAdminMailClient = null;
}
let createLeadConnectorClient;
let loadLeadConnectorConfig;
try {
  ({ createLeadConnectorClient, loadLeadConnectorConfig } = require("./lib/leadconnector"));
} catch (error) {
  createLeadConnectorClient = () => {
    throw new Error("Lead connector module is not available in this build.");
  };
  loadLeadConnectorConfig = null;
}
const {
  ALLOWED_BATHROOM_COUNTS,
  ALLOWED_ROOM_COUNTS,
  ALLOWED_SQUARE_FEET_BUCKETS,
  PRICING,
  calculateQuotePricing,
} = require("./lib/quote-pricing");
let QuoteTokenError;
let createQuoteToken;
let getQuoteTokenSecret;
let getQuoteTokenTtlSeconds;
let verifyQuoteToken;
try {
  ({ QuoteTokenError, createQuoteToken, getQuoteTokenSecret, getQuoteTokenTtlSeconds, verifyQuoteToken } = require("./lib/quote-token"));
} catch (error) {
  QuoteTokenError = class QuoteTokenError extends Error {};
  createQuoteToken = () => {
    throw new QuoteTokenError("Quote token module is not available in this build.");
  };
  getQuoteTokenSecret = () => "";
  getQuoteTokenTtlSeconds = () => 0;
  verifyQuoteToken = () => {
    throw new QuoteTokenError("Quote token module is not available in this build.");
  };
}
let createSlidingWindowRateLimiter;
try {
  ({ createSlidingWindowRateLimiter } = require("./lib/rate-limit"));
} catch (error) {
  createSlidingWindowRateLimiter = () => ({
    check: () => true,
    reset: () => {},
  });
}
let adminAuth;
try {
  adminAuth = require("./lib/admin-auth");
} catch (error) {
  adminAuth = null;
}
const {
  ASSIGNMENT_STATUS_VALUES,
  STAFF_STATUS_VALUES,
  createAdminStaffStore,
} = require("./lib/admin-staff-store");
const { createAdminSettingsStore } = require("./lib/admin-settings-store");
const { USER_ROLE_VALUES, USER_STATUS_VALUES, createAdminUsersStore } = require("./lib/admin-users-store");
let QRCode;
try {
  QRCode = require("qrcode");
} catch (error) {
  QRCode = null;
}

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 3000);
const SITE_DIR = __dirname;
const ROUTES_PATH = path.join(SITE_DIR, "routes.json");
const NOT_FOUND_PAGE = "page113047926.html";
const ADMIN_ROOT_PATH = "/admin";
const ADMIN_LOGIN_PATH = "/admin/login";
const ADMIN_2FA_PATH = "/admin/2fa";
const ADMIN_LOGOUT_PATH = "/admin/logout";
const ADMIN_CLIENTS_PATH = "/admin/clients";
const ADMIN_ORDERS_PATH = "/admin/orders";
const ADMIN_STAFF_PATH = "/admin/staff";
const ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH = "/admin/staff/contract";
const ADMIN_STAFF_W9_DOWNLOAD_PATH = "/admin/staff/w9";
const ADMIN_STAFF_GOOGLE_CONNECT_PATH = "/admin/staff/google/connect";
const ADMIN_GOOGLE_MAIL_CONNECT_PATH = "/admin/google-mail/connect";
const ADMIN_SETTINGS_PATH = "/admin/settings";
const ADMIN_PAYROLL_PATH = "/admin/payroll";
const ADMIN_MESSAGES_PATH = "/admin/messages";
const ADMIN_QUOTE_OPS_PATH = "/admin/quote-ops";
const ADMIN_QUOTE_OPS_RETRY_PATH = "/admin/quote-ops/retry";
const ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH = "/admin/google-calendar/callback";
const ADMIN_GOOGLE_MAIL_CALLBACK_PATH = "/admin/google-mail/callback";
const ADMIN_INTEGRATIONS_PATH = "/admin/integrations";
const ADMIN_RUNTIME_PATH = "/admin/runtime";
const ADMIN_SESSION_COOKIE = "shynli_admin_session";
const ADMIN_CHALLENGE_COOKIE = "shynli_admin_challenge";
const ACCOUNT_ROOT_PATH = "/account";
const ACCOUNT_CONTRACT_DOWNLOAD_PATH = "/account/contract";
const ACCOUNT_W9_DOWNLOAD_PATH = "/account/w9";
const ACCOUNT_GOOGLE_CALENDAR_CONNECT_PATH = "/account/google-calendar/connect";
const ACCOUNT_LOGIN_PATH = "/account/login";
const ACCOUNT_LOGOUT_PATH = "/account/logout";
const ACCOUNT_VERIFY_EMAIL_PATH = "/account/verify-email";
const USER_PASSWORD_SETUP_COOKIE = "shynli_user_password_setup";
const USER_SESSION_COOKIE = "shynli_user_session";
const ADMIN_APP_ROUTES = new Set([
  ADMIN_ROOT_PATH,
  ADMIN_CLIENTS_PATH,
  ADMIN_MESSAGES_PATH,
  ADMIN_ORDERS_PATH,
  ADMIN_PAYROLL_PATH,
  ADMIN_STAFF_PATH,
  ADMIN_SETTINGS_PATH,
  ADMIN_QUOTE_OPS_PATH,
  "/admin/audit",
  "/admin/trash",
]);
const ADMIN_ALL_ROUTES = new Set([
  ...ADMIN_APP_ROUTES,
  "/admin/profitability",
  "/admin/profitability/api",
  ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
  ADMIN_STAFF_W9_DOWNLOAD_PATH,
  ADMIN_STAFF_GOOGLE_CONNECT_PATH,
  ADMIN_GOOGLE_MAIL_CONNECT_PATH,
  ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH,
  ADMIN_GOOGLE_MAIL_CALLBACK_PATH,
  ADMIN_QUOTE_OPS_RETRY_PATH,
  ADMIN_LOGIN_PATH,
  ADMIN_2FA_PATH,
  ADMIN_LOGOUT_PATH,
]);
const ACCOUNT_ALL_ROUTES = new Set([
  ACCOUNT_ROOT_PATH,
  ACCOUNT_CONTRACT_DOWNLOAD_PATH,
  ACCOUNT_W9_DOWNLOAD_PATH,
  ACCOUNT_GOOGLE_CALENDAR_CONNECT_PATH,
  ACCOUNT_LOGIN_PATH,
  ACCOUNT_LOGOUT_PATH,
  ACCOUNT_VERIFY_EMAIL_PATH,
]);
const ADMIN_APP_NAV_ITEMS = Object.freeze([
  {
    path: ADMIN_ROOT_PATH,
    label: "Дашборд",
  },
  {
    path: ADMIN_MESSAGES_PATH,
    label: "Сообщения",
  },
  {
    path: ADMIN_QUOTE_OPS_PATH,
    label: "Архив заявок",
  },
  {
    path: `${ADMIN_QUOTE_OPS_PATH}?section=tasks`,
    label: "Таски",
  },
  {
    path: ADMIN_ORDERS_PATH,
    label: "Заказы",
  },
  {
    path: ADMIN_PAYROLL_PATH,
    label: "Зарплаты",
  },
  {
    path: ADMIN_CLIENTS_PATH,
    label: "Клиенты",
  },
  {
    path: ADMIN_STAFF_PATH,
    label: "Сотрудники",
  },
  {
    path: ADMIN_SETTINGS_PATH,
    label: "Настройки",
  },
  {
    path: "/admin/audit",
    label: "Журнал действий",
  },
  { path: "/admin/trash", label: "Корзина" },
]);
const ORDER_STATUS_VALUES = new Set(["new", "scheduled", "in-progress", "completed", "canceled", "rescheduled"]);
const ORDER_FREQUENCY_VALUES = new Set(["weekly", "biweekly", "every3weeks", "monthly"]);
const ORDER_ASSIGNMENT_VALUES = new Set(["all", "assigned", "unassigned"]);
const QUOTE_PUBLIC_PATH = "/quote";
const QUOTE_NO_CALCULATOR_PUBLIC_PATH = "/quote-no-calculator";
const QUOTE_NO_PRICE_PUBLIC_PATH = "/quote-no-price";
const QUOTE_V2_PUBLIC_PATH = "/quote2";
const QUOTE_PUBLIC_PATHS = new Set([QUOTE_PUBLIC_PATH, QUOTE_NO_CALCULATOR_PUBLIC_PATH, QUOTE_NO_PRICE_PUBLIC_PATH, QUOTE_V2_PUBLIC_PATH]);
const REDIRECT_ROUTES = new Map([
  ...Object.entries(BLOG_WAVE_THREE_REDIRECTS),
  ["/cleaners-near-me", "/service-areas"],
  ["/cleaners-near-me/ads-lp", "/service-areas"],
  ["/home2", "/"],
  ["/home-copy", "/"],
  ["/home-simple", "/"],
  ["/about-us-copy", "/about-us"],
  ["/blog-copy", "/blog"],
  ["/contacts-copy", "/contacts"],
  ["/pricing-copy", "/pricing"],
  ["/service-areas-copy", "/service-areas"],
  ["/services/airbnb-cleaning-copy", "/services/airbnb-cleaning"],
  ["/services/commercial-cleaning-copy", "/services/commercial-cleaning"],
  ["/services/deep-cleaning-copy", "/services/deep-cleaning"],
  ["/services/move-in-move-out-cleaning-copy", "/services/move-in-move-out-cleaning"],
  ["/services/regular-cleaning-copy", "/services/regular-cleaning"],
  ["/действуй", "/quote"],
  ["/post-construction-cleaning", "/services/post-construction-cleaning"],
  ["/sugargrove2", "/sugargrove"],
  [QUOTE_V2_PUBLIC_PATH, QUOTE_PUBLIC_PATH],
  ["/admin/setup", ADMIN_ROOT_PATH],
  ["/admin/users", ADMIN_ROOT_PATH],
  [ADMIN_INTEGRATIONS_PATH, ADMIN_ROOT_PATH],
  [ADMIN_RUNTIME_PATH, ADMIN_ROOT_PATH],
]);
const SITE_ORIGIN = normalizeConfiguredOrigin(
  process.env.PUBLIC_SITE_ORIGIN || process.env.SITE_BASE_URL || "https://shynlicleaningservice.com"
);
const CITY_ROUTE_LABELS = Object.freeze(
  Array.from(
    Object.values(SERVICE_AREA_ZIP_MAP)
      .flat()
      .reduce((cityByPath, target) => cityByPath.set(target.url, target.city), new Map())
      .entries()
  ).sort(([leftPath], [rightPath]) => leftPath.localeCompare(rightPath))
);
const CITY_ROUTE_META_OVERRIDES = Object.freeze(
  Object.fromEntries(
    CITY_ROUTE_LABELS.map(([routePath, city]) => {
      const title = citySeo[routePath]?.title || `House Cleaning Services in ${city}, IL | Shynli Cleaning`;
      const description = citySeo[routePath]?.description || `Professional house cleaning services in ${city}, IL. Regular, deep, move-in and move-out cleaning for local homes. Get a fast free quote from Shynli Cleaning.`;
      return [routePath, {
        title,
        description,
        ogTitle: title,
        ogDescription: description,
        canonical: `${SITE_ORIGIN}${routePath}`,
      }];
    })
  )
);
const BLOG_CATEGORY_PAGES = Object.freeze([
  {
    path: "/blog/checklists",
    label: "Checklists",
    title: "Home Cleaning Checklists & Room-by-Room Guides | SHYNLI Blog",
    description:
      "Practical home cleaning checklists for kitchens, bathrooms, recurring resets, move-out prep, and seasonal routines.",
    ogTitle: "Home Cleaning Checklists & Room-by-Room Guides | SHYNLI Blog",
    ogDescription:
      "Practical home cleaning checklists for kitchens, bathrooms, recurring resets, move-out prep, and seasonal routines.",
  },
  {
    path: "/blog/whats-included",
    label: "What's Included",
    title: "What’s Included in House Cleaning? | SHYNLI Blog",
    description:
      "Clear guides on what is included in regular cleaning, deep cleaning, move-out cleaning, and turnover service.",
    ogTitle: "What’s Included in House Cleaning? | SHYNLI Blog",
    ogDescription:
      "Clear guides on what is included in regular cleaning, deep cleaning, move-out cleaning, and turnover service.",
  },
  {
    path: "/blog/services",
    label: "Services",
    title: "House Cleaning Services Explained | SHYNLI Blog",
    description:
      "Compare house cleaning services, understand when each one fits best, and choose the right service for your home.",
    ogTitle: "House Cleaning Services Explained | SHYNLI Blog",
    ogDescription:
      "Compare house cleaning services, understand when each one fits best, and choose the right service for your home.",
  },
  {
    path: "/blog/bathroom",
    label: "Bathroom",
    title: "Bathroom Cleaning Guides, Tips & Checklists | SHYNLI Blog",
    description:
      "Bathroom cleaning guides for soap scum, mirrors, grout, fixtures, weekly upkeep, and deep-clean bathroom resets.",
    ogTitle: "Bathroom Cleaning Guides, Tips & Checklists | SHYNLI Blog",
    ogDescription:
      "Bathroom cleaning guides for soap scum, mirrors, grout, fixtures, weekly upkeep, and deep-clean bathroom resets.",
  },
  {
    path: "/blog/kitchen",
    label: "Kitchen",
    title: "Kitchen Cleaning Guides, Tips & Checklists | SHYNLI Blog",
    description:
      "Kitchen cleaning guides for counters, sinks, cabinets, appliances, grease buildup, and routine kitchen maintenance.",
    ogTitle: "Kitchen Cleaning Guides, Tips & Checklists | SHYNLI Blog",
    ogDescription:
      "Kitchen cleaning guides for counters, sinks, cabinets, appliances, grease buildup, and routine kitchen maintenance.",
  },
  {
    path: "/blog/floors",
    label: "Floors",
    title: "Floor Cleaning Guides for Hardwood, Tile & More | SHYNLI Blog",
    description:
      "Floor cleaning advice for hardwood, tile, vinyl, dust buildup, mopping frequency, and home traffic patterns.",
    ogTitle: "Floor Cleaning Guides for Hardwood, Tile & More | SHYNLI Blog",
    ogDescription:
      "Floor cleaning advice for hardwood, tile, vinyl, dust buildup, mopping frequency, and home traffic patterns.",
  },
  {
    path: "/blog/dust",
    label: "Dust",
    title: "Dusting Guides, Routines & Cleaning Tips | SHYNLI Blog",
    description:
      "Dusting guides for shelves, baseboards, blinds, vents, high surfaces, and routines that keep homes feeling cleaner.",
    ogTitle: "Dusting Guides, Routines & Cleaning Tips | SHYNLI Blog",
    ogDescription:
      "Dusting guides for shelves, baseboards, blinds, vents, high surfaces, and routines that keep homes feeling cleaner.",
  },
  {
    path: "/blog/pet-hair",
    label: "Pet Hair",
    title: "Pet Hair Cleaning Tips & Home Maintenance Guides | SHYNLI Blog",
    description:
      "Pet hair cleaning tips for floors, furniture, corners, recurring upkeep, and keeping a home guest-ready.",
    ogTitle: "Pet Hair Cleaning Tips & Home Maintenance Guides | SHYNLI Blog",
    ogDescription:
      "Pet hair cleaning tips for floors, furniture, corners, recurring upkeep, and keeping a home guest-ready.",
  },
  {
    path: "/blog/move-in-move-out",
    label: "Move-in / Move-out",
    title: "Move-In & Move-Out Cleaning Guides | SHYNLI Blog",
    description:
      "Move-in and move-out cleaning guides for empty homes, landlord expectations, deposits, turnovers, and final walkthrough prep.",
    ogTitle: "Move-In & Move-Out Cleaning Guides | SHYNLI Blog",
    ogDescription:
      "Move-in and move-out cleaning guides for empty homes, landlord expectations, deposits, turnovers, and final walkthrough prep.",
  },
  {
    path: "/blog/airbnb",
    label: "Airbnb",
    title: "Airbnb Cleaning Guides & Turnover Tips | SHYNLI Blog",
    description:
      "Airbnb cleaning guides for turnover speed, guest-ready presentation, restocking rhythm, and short-term rental upkeep.",
    ogTitle: "Airbnb Cleaning Guides & Turnover Tips | SHYNLI Blog",
    ogDescription:
      "Airbnb cleaning guides for turnover speed, guest-ready presentation, restocking rhythm, and short-term rental upkeep.",
  },
  {
    path: "/blog/seasonal",
    label: "Seasonal",
    title: "Seasonal Cleaning Guides for Spring, Holidays & More | SHYNLI Blog",
    description:
      "Seasonal cleaning guides for spring resets, holiday prep, weather changes, and deeper home maintenance moments.",
    ogTitle: "Seasonal Cleaning Guides for Spring, Holidays & More | SHYNLI Blog",
    ogDescription:
      "Seasonal cleaning guides for spring resets, holiday prep, weather changes, and deeper home maintenance moments.",
  },
  {
    path: "/blog/cleaning-hacks",
    label: "Cleaning Hacks",
    title: "Cleaning Hacks, Time-Saving Tips & Shortcuts | SHYNLI Blog",
    description:
      "Cleaning hacks and practical shortcuts for busy homes that need faster resets, better routines, and less backtracking.",
    ogTitle: "Cleaning Hacks, Time-Saving Tips & Shortcuts | SHYNLI Blog",
    ogDescription:
      "Cleaning hacks and practical shortcuts for busy homes that need faster resets, better routines, and less backtracking.",
  },
]);
const BLOG_ARTICLE_PAGES = Object.freeze(
  BLOG_ARTICLES.map((article) => ({
    path: article.path,
    label: article.title,
    title: article.metaTitle || article.title,
    description: article.description || article.excerpt || "",
    ogTitle: article.ogTitle || article.metaTitle || article.title,
    ogDescription: article.ogDescription || article.description || article.excerpt || "",
  }))
);
const BLOG_ARTICLE_LEGACY_REDIRECTS = new Map([
  ...BLOG_ARTICLES.map(({ path }) => [`/blog/${path.split("/").at(-1)}`, path]),
  ...Object.entries(BLOG_WAVE_THREE_REDIRECTS).map(([source, target]) => [
    `/blog/${source.split("/").at(-1)}`, target,
  ]),
]);
function toSitemapDateOnlyIso(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return `${raw}T00:00:00.000Z`;
  }
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return "";
  return new Date(parsed).toISOString();
}

function latestBlogArticleLastmod(articles) {
  return articles.reduce((latest, article) => {
    const current = toSitemapDateOnlyIso(article && (article.modifiedAt || article.publishedAt));
    if (!current) return latest;
    if (!latest) return current;
    return current > latest ? current : latest;
  }, "");
}
const LATEST_BLOG_ARTICLE_LASTMOD = latestBlogArticleLastmod(BLOG_ARTICLES);
const BLOG_ROUTE_HTML_FILE = "page108872586.html";
const MANAGED_BLOG_HTML_ROUTES = Object.freeze([
  ["/blog", BLOG_ROUTE_HTML_FILE],
  ...BLOG_CATEGORY_PAGES.map((page) => [page.path, BLOG_ROUTE_HTML_FILE]),
  ...BLOG_ARTICLE_PAGES.map((page) => [page.path, BLOG_ROUTE_HTML_FILE]),
]);
const ADVERTISING_NOINDEX_ROUTES = new Set([
  "/ads",
  "/ads-v2",
  "/pricing-v2",
  "/service-areas-v2",
  "/services/deep-cleaning/ads",
  "/services/deep-cleaning/ads-v2",
  "/services/move-in-move-out-cleaning/ads",
  "/services/move-in-move-out-cleaning/ads-v2",
  "/services/regular-cleaning/ads",
  "/services/regular-cleaning/ads-v2",
]);
const NOINDEX_ROUTES = new Set([
  ...ADVERTISING_NOINDEX_ROUTES,
  "/home-calculator",
  "/oauth/callback",
  "/quote",
  "/quote-no-calculator",
  "/quote-no-price",
  "/quote2",
  "/services/deep-cleaning/ads-lp",
  "/services/move-in-move-out-cleaning/ads-lp",
  "/services/regular-cleaning/ads-lp",
  ACCOUNT_GOOGLE_CALENDAR_CONNECT_PATH,
  ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH,
  ADMIN_GOOGLE_MAIL_CALLBACK_PATH,
]);
const SITEMAP_EXCLUDED_ROUTES = new Set([
  ...NOINDEX_ROUTES,
  ...Array.from(REDIRECT_ROUTES.keys()),
]);
const SITEMAP_LASTMOD_OVERRIDES = new Map([
  ...Object.entries(require("./lib/site/sitemap-preserved-lastmod.json")),
  ...require("./lib/site/naperville-pilot").napervilleLastmod(),
  ...require("./lib/site/city-editorial").cityEditorialLastmod(),
  ...require("./lib/site/city-batch-one").cityBatchOneLastmod(),
  ...require("./lib/site/city-batch-two").cityBatchTwoLastmod(),
  ...require("./lib/site/city-batch-three").cityBatchThreeLastmod(),
  ...require("./lib/site/city-batch-four").cityBatchFourLastmod(),
  ...citySeoLastmod(),
  ...require("./lib/site/service-city").serviceCityLastmod(),
  ...require("./lib/site/service-editorial").serviceEditorialLastmod(),
  ...require("./lib/site/services-hub").servicesHubLastmod(),
  ...Object.entries(require("./lib/site/structured-data-lastmod.json")),
  ["/blog", LATEST_BLOG_ARTICLE_LASTMOD],
  ...BLOG_CATEGORY_PAGES.map((page) => [page.path, latestBlogArticleLastmod(BLOG_ARTICLES.filter((article) => article.categoryPath === page.path))]),
  ...BLOG_ARTICLES.map((article) => [article.path, toSitemapDateOnlyIso(article.modifiedAt || article.publishedAt)]),
]);
const BREADCRUMB_LABELS = new Map([
  ["/ads", "Home"],
  ["/ads-v2", "Home"],
  ["/about-us", "About Us"],
  ["/blog", "Blog"],
  ...BLOG_CATEGORY_PAGES.map((page) => [page.path, page.label]),
  ...BLOG_ARTICLE_PAGES.map((page) => [page.path, page.label]),
  ["/cancellation-policy", "Cancellation Policy"],
  ["/contacts", "Contact Us"],
  ["/faq", "FAQ"],
  ["/home-calculator", "Home Calculator"],
  ["/oauth/callback", "OAuth Callback"],
  ["/pricing", "Pricing"],
  ["/pricing-v2", "Pricing"],
  ["/privacy-policy", "Privacy Policy"],
  ["/quote", "Quote"],
  ["/quote-no-calculator", "Quote"],
  ["/quote-no-price", "Quote"],
  ["/quote2", "Quote"],
  ["/service-areas", "Service Areas"],
  ["/service-areas-v2", "Service Areas"],
  ...CITY_ROUTE_LABELS,
  ["/terms-of-service", "Terms of Service"],
  ["/services", "Services"],
  ["/services/deep-cleaning/ads", "Deep Cleaning"],
  ["/services/deep-cleaning/ads-lp", "Deep Cleaning"],
  ["/services/deep-cleaning/ads-v2", "Deep Cleaning"],
  ["/services/move-in-move-out-cleaning/ads", "Move-In & Move-Out Cleaning"],
  ["/services/move-in-move-out-cleaning/ads-lp", "Move-In & Move-Out Cleaning"],
  ["/services/move-in-move-out-cleaning/ads-v2", "Move-In & Move-Out Cleaning"],
  ["/services/regular-cleaning/ads", "Regular Cleaning"],
  ["/services/regular-cleaning/ads-lp", "Regular Cleaning"],
  ["/services/regular-cleaning/ads-v2", "Regular Cleaning"],
]);
const ROUTE_META_OVERRIDES = {
  "/": {
    title: "House Cleaning Services in Naperville & Chicago Suburbs | Shynli Cleaning",
    description:
      "Professional house cleaning in Naperville, Aurora, Sugar Grove, and nearby Chicago suburbs. Regular, deep, and move-out cleaning with fast free quotes.",
    ogTitle: "House Cleaning Services in Naperville & Chicago Suburbs | Shynli Cleaning",
    ogDescription:
      "Professional house cleaning in Naperville, Aurora, Sugar Grove, and nearby Chicago suburbs. Regular, deep, and move-out cleaning with fast free quotes.",
  },
  "/ads": {
    title: "House Cleaning Services in Chicago Suburbs | Shynli Cleaning",
    description:
      "Looking for reliable home cleaning in the Chicago area? Fully insured local cleaners, flexible scheduling, and upfront pricing. Request a free quote today.",
    canonical: `${SITE_ORIGIN}/ads`,
    ogTitle: "House Cleaning Services in Chicago Suburbs | Shynli Cleaning",
    ogDescription:
      "Trusted local house cleaning in Chicago suburbs with upfront pricing, flexible scheduling, and insured cleaners.",
  },
  "/ads-v2": {
    title: "House Cleaning Services in Chicago Suburbs | Shynli Cleaning",
    description:
      "Looking for reliable home cleaning in the Chicago area? Fully insured local cleaners, flexible scheduling, and upfront pricing. Request a free quote today.",
    canonical: `${SITE_ORIGIN}/ads-v2`,
    ogTitle: "House Cleaning Services in Chicago Suburbs | Shynli Cleaning",
    ogDescription:
      "Trusted local house cleaning in Chicago suburbs with upfront pricing, flexible scheduling, and insured cleaners.",
  },
  "/about-us": {
    title: "About Shynli Cleaning | Chicago Suburbs House Cleaners",
    description:
      "Learn about Shynli Cleaning, a home cleaning company serving the Chicago suburbs. Reliable cleaners, transparent pricing, and consistent quality.",
  },
  "/blog": {
    title: "Home Cleaning Guides and Checklists | SHYNLI Blog",
    description:
      "Practical home cleaning guides: checklists, what's included, bathrooms, kitchens, floors, pet hair, move-out cleaning, Airbnb turnovers, and more.",
  },
  "/contacts": {
    title: "Contact Shynli Cleaning | Chicago Suburbs",
  },
  "/home-calculator": {
    title: "Instant House Cleaning Cost Calculator | Shynli Cleaning",
    description:
      "Use our instant house cleaning calculator to estimate regular, deep, and move-out cleaning prices across Chicago suburbs.",
    ogTitle: "Instant House Cleaning Cost Calculator | Shynli Cleaning",
    ogDescription:
      "Estimate your cleaning cost online for regular, deep, and move-out services in Chicago suburbs.",
    canonical: `${SITE_ORIGIN}/home-calculator`,
    robots: "noindex,follow",
  },
  "/services/post-construction-cleaning": {
    title: SERVICE_EDITORIAL_PAGES["/services/post-construction-cleaning"].title,
    description: SERVICE_EDITORIAL_PAGES["/services/post-construction-cleaning"].description,
  },
  "/services/airbnb-cleaning": {
    title: SERVICE_EDITORIAL_PAGES["/services/airbnb-cleaning"].title,
    description: SERVICE_EDITORIAL_PAGES["/services/airbnb-cleaning"].description,
  },
  "/services/commercial-cleaning": {
    title: SERVICE_EDITORIAL_PAGES["/services/commercial-cleaning"].title,
    description: SERVICE_EDITORIAL_PAGES["/services/commercial-cleaning"].description,
  },
  "/services/deep-cleaning": {
    title: "Deep Cleaning Services | Shynli Cleaning",
    robots: "index,follow",
  },
  "/services/deep-cleaning/ads": {
    title: "Deep Cleaning Services | Shynli Cleaning",
    canonical: `${SITE_ORIGIN}/services/deep-cleaning/ads`,
  },
  "/services/deep-cleaning/ads-v2": {
    title: "Deep Cleaning Services | Shynli Cleaning",
    canonical: `${SITE_ORIGIN}/services/deep-cleaning/ads-v2`,
  },
  "/services/deep-cleaning/ads-lp": {
    title: "Deep House Cleaning Service in Chicagoland - $195 | Shynli Cleaning",
    description:
      "Deep house cleaning in Chicagoland. Deep cleaning $195. A full home reset for kitchens, bathrooms, baseboards, dust, buildup, and detailed cleaning before recurring service.",
    canonical: `${SITE_ORIGIN}/services/deep-cleaning/ads-lp`,
    ogUrl: `${SITE_ORIGIN}/services/deep-cleaning/ads-lp`,
    ogTitle: "Deep House Cleaning Service in Chicagoland - $195 | Shynli Cleaning",
    ogDescription:
      "Detailed deep cleaning for homes that need a reset, renovation dust cleanup, seasonal refresh, or a first visit before recurring service.",
    robots: "noindex,follow",
  },
  "/services/move-in-move-out-cleaning": {
    title: "Move-In & Move-Out Cleaning | Shynli Cleaning",
    description:
      "Professional move-in and move-out cleaning services for apartments and homes. Perfect for tenants, landlords, and homeowners. Get a free quote today.",
    canonical: `${SITE_ORIGIN}/services/move-in-move-out-cleaning`,
    ogUrl: `${SITE_ORIGIN}/services/move-in-move-out-cleaning`,
    ogTitle: "Move-In & Move-Out Cleaning | Shynli Cleaning",
    ogDescription:
      "Professional move-in and move-out cleaning services for apartments and homes. Perfect for tenants, landlords, and homeowners. Get a free quote today.",
    robots: "index,follow",
  },
  "/services/move-in-move-out-cleaning/ads": {
    title: "Move-In & Move-Out Cleaning Service | Shynli Cleaning",
    description:
      "Professional move-in and move-out cleaning service in Chicagoland. Inspection-ready results. Get a free quote in 60 seconds.",
    canonical: `${SITE_ORIGIN}/services/move-in-move-out-cleaning/ads`,
  },
  "/services/move-in-move-out-cleaning/ads-v2": {
    title: "Move-In & Move-Out Cleaning Service | Shynli Cleaning",
    description:
      "Professional move-in and move-out cleaning service in Chicagoland. Inspection-ready results. Get a free quote in 60 seconds.",
    canonical: `${SITE_ORIGIN}/services/move-in-move-out-cleaning/ads-v2`,
  },
  "/services/move-in-move-out-cleaning/ads-lp": {
    title: "Move-In and Move-Out Cleaning - Deposit-Back Ready $241 | Shynli Cleaning",
    description:
      "Professional move-in and move-out cleaning in Chicagoland. Inspection-ready results for renters, landlords, and buyers. Free quote in 60 seconds.",
    canonical: `${SITE_ORIGIN}/services/move-in-move-out-cleaning/ads-lp`,
    ogUrl: `${SITE_ORIGIN}/services/move-in-move-out-cleaning/ads-lp`,
    ogTitle: "Move-In and Move-Out Cleaning - Deposit-Back Ready $241 | Shynli Cleaning",
    ogDescription:
      "Move-in and move-out cleaning for inspections, security deposits, landlords, buyers, and fresh starts across Chicago suburbs.",
    robots: "noindex,follow",
  },
  "/services/regular-cleaning": {
    title: "Recurring House Cleaning Services | Shynli Cleaning",
  },
  "/services/regular-cleaning/ads": {
    title: "Recurring House Cleaning Services | Shynli Cleaning",
    canonical: `${SITE_ORIGIN}/services/regular-cleaning/ads`,
  },
  "/services/regular-cleaning/ads-v2": {
    title: "Recurring House Cleaning Services | Shynli Cleaning",
    canonical: `${SITE_ORIGIN}/services/regular-cleaning/ads-v2`,
  },
  "/services/regular-cleaning/ads-lp": {
    title: "House Cleaning Service in Chicagoland - $135/Visit | Shynli Cleaning",
    description:
      "Recurring house cleaning service in Chicagoland. Regular cleaning $135 per visit. Same cleaner whenever possible, no contract, no hidden fees, and pay after cleaning.",
    canonical: `${SITE_ORIGIN}/services/regular-cleaning/ads-lp`,
    ogUrl: `${SITE_ORIGIN}/services/regular-cleaning/ads-lp`,
    ogTitle: "House Cleaning Service in Chicagoland - $135/Visit | Shynli Cleaning",
    ogDescription:
      "Weekly, bi-weekly, and monthly recurring house cleaning in Chicago suburbs with no contracts and fast quote by text.",
    robots: "noindex,follow",
  },
  "/oauth/callback": {
    robots: "noindex,nofollow",
  },
  "/pricing": {
    title: "House Cleaning Prices | Shynli Cleaning",
  },
  "/pricing-v2": {
    title: "House Cleaning Service Prices in Chicagoland | Shynli Cleaning",
    description:
      "Compare Shynli Cleaning rates for weekly, bi-weekly, monthly, regular, deep, and move-in/move-out cleaning in Chicago suburbs. Free quote in 60 seconds.",
    canonical: `${SITE_ORIGIN}/pricing-v2`,
    ogTitle: "House Cleaning Service Prices in Chicagoland | Shynli Cleaning",
    ogDescription:
      "Transparent house cleaning rates from $135 per visit with no contracts, no hidden fees, and insured local cleaners.",
  },
  "/service-areas-v2": {
    title: "Service Areas | Shynli Cleaning",
    description:
      "Browse all 40+ Chicago suburb service areas for Shynli Cleaning. Find local pricing by city across DuPage, Will, and Kane counties.",
    ogDescription:
      "Browse all 40+ Chicago suburb service areas for Shynli Cleaning. Find local pricing by city across DuPage, Will, and Kane counties.",
    canonical: `${SITE_ORIGIN}/service-areas-v2`,
  },
  ...CITY_ROUTE_META_OVERRIDES,
  "/quote": {
    title: "Get a Free Quote | Shynli Cleaning",
    description:
      "Request a flat-rate cleaning quote from Shynli Cleaning in Chicagoland.",
    ogTitle: "Get a Free Quote | Shynli Cleaning",
    ogDescription:
      "Request a flat-rate cleaning quote from Shynli Cleaning in Chicagoland.",
    canonical: `${SITE_ORIGIN}/quote`,
    robots: "noindex,nofollow",
  },
  "/quote2": {
    title: "Get a Free Quote | Shynli Cleaning",
    description:
      "Request a flat-rate cleaning quote from Shynli Cleaning in Chicagoland.",
    ogTitle: "Get a Free Quote | Shynli Cleaning",
    ogDescription:
      "Request a flat-rate cleaning quote from Shynli Cleaning in Chicagoland.",
    canonical: `${SITE_ORIGIN}/quote`,
    robots: "noindex,nofollow",
  },
  "/quote-no-calculator": {
    title: "Get a Free Quote | Shynli Cleaning",
    description:
      "Request a callback for a flat-rate cleaning quote from Shynli Cleaning in Chicagoland.",
    ogTitle: "Get a Free Quote | Shynli Cleaning",
    ogDescription:
      "Request a callback for a flat-rate cleaning quote from Shynli Cleaning in Chicagoland.",
    canonical: `${SITE_ORIGIN}/quote-no-calculator`,
    robots: "noindex,nofollow",
  },
  "/quote-no-price": {
    title: "Get a Free Quote | Shynli Cleaning",
    description:
      "Request a cleaning quote from Shynli Cleaning in Chicagoland without showing an upfront online estimate.",
    ogTitle: "Get a Free Quote | Shynli Cleaning",
    ogDescription:
      "Request a cleaning quote from Shynli Cleaning in Chicagoland without showing an upfront online estimate.",
    canonical: `${SITE_ORIGIN}/quote-no-price`,
    robots: "noindex,nofollow",
  },
  ...Object.fromEntries(
    BLOG_CATEGORY_PAGES.map((page) => [
      page.path,
      {
        title: page.title,
        description: page.description,
        ogTitle: page.ogTitle,
        ogDescription: page.ogDescription,
        canonical: `${SITE_ORIGIN}${page.path}`,
      },
    ])
  ),
  ...Object.fromEntries(
    BLOG_ARTICLE_PAGES.map((page) => [
      page.path,
      {
        title: page.title,
        description: page.description,
        ogTitle: page.ogTitle,
        ogDescription: page.ogDescription,
        canonical: `${SITE_ORIGIN}${page.path}`,
      },
    ])
  ),
};

const CONTENT_TYPES = {
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg"]);
const NEGOTIATED_IMAGE_VARY = "Accept, Sec-CH-Width, Viewport-Width, DPR";
const REQUEST_LOG_BUFFER_LIMIT = Number(process.env.REQUEST_LOG_BUFFER_LIMIT || 4000);
const REQUEST_LOG_FLUSH_INTERVAL_MS = Number(process.env.REQUEST_LOG_FLUSH_INTERVAL_MS || 250);
const HTML_CACHE_WARM_MODE = String(process.env.HTML_CACHE_WARM_MODE || "minimal").toLowerCase();
const PERF_WINDOW_MS = Number(process.env.PERF_WINDOW_MS || 5 * 60 * 1000);
const PERF_SUMMARY_INTERVAL_MS = Number(process.env.PERF_SUMMARY_INTERVAL_MS || 60 * 1000);
const PERF_MAX_SAMPLES = Number(process.env.PERF_MAX_SAMPLES || 40000);
const ALERT_P95_MS = Number(process.env.ALERT_P95_MS || 500);
const ALERT_P99_MS = Number(process.env.ALERT_P99_MS || 1000);
const ALERT_5XX_RATE = Number(process.env.ALERT_5XX_RATE || 0.01);
const ALERT_EVENT_LOOP_P95_MS = Number(process.env.ALERT_EVENT_LOOP_P95_MS || 100);
const STRIPE_CHECKOUT_ENDPOINT = "/api/stripe/checkout-session";
const STRIPE_WEBHOOK_ENDPOINT = "/api/stripe/webhook";
const GHL_INBOUND_SMS_WEBHOOK_ENDPOINT = "/api/ghl/inbound-sms";
const CLEANER_APPLICATION_SUBMIT_ENDPOINT = "/api/cleaner-application/submit";
const QUOTE_REQUEST_ENDPOINT = "/api/quote/request";
const QUOTE_SUBMIT_ENDPOINT = "/api/quote/submit";
const MAX_JSON_BODY_BYTES = Number(process.env.MAX_JSON_BODY_BYTES || 64 * 1024);
const STRIPE_MIN_AMOUNT_CENTS = Number(process.env.STRIPE_MIN_AMOUNT_CENTS || 50);
const STRIPE_MAX_AMOUNT_CENTS = Number(process.env.STRIPE_MAX_AMOUNT_CENTS || 200000);
const POST_RATE_LIMIT_WINDOW_MS = Number(process.env.POST_RATE_LIMIT_WINDOW_MS || 60_000);
const POST_RATE_LIMIT_MAX_REQUESTS = Number(process.env.POST_RATE_LIMIT_MAX_REQUESTS || 10);
const QUOTE_OPS_LEDGER_LIMIT = Number(process.env.QUOTE_OPS_LEDGER_LIMIT || 250);
const CLIENT_REMINDER_SCAN_LIMIT = Number(process.env.CLIENT_REMINDER_SCAN_LIMIT || 1000);
const CLIENT_REMINDER_BOOTSTRAP_DELAY_MS = Number(
  process.env.CLIENT_REMINDER_BOOTSTRAP_DELAY_MS || 20_000
);
const ADMIN_LOGIN_RATE_LIMIT_WINDOW_MS = Number(process.env.ADMIN_LOGIN_RATE_LIMIT_WINDOW_MS || 10 * 60_000);
const ADMIN_LOGIN_RATE_LIMIT_MAX_REQUESTS = Number(process.env.ADMIN_LOGIN_RATE_LIMIT_MAX_REQUESTS || 5);
const ADMIN_2FA_RATE_LIMIT_WINDOW_MS = Number(process.env.ADMIN_2FA_RATE_LIMIT_WINDOW_MS || 10 * 60_000);
const ADMIN_2FA_RATE_LIMIT_MAX_REQUESTS = Number(process.env.ADMIN_2FA_RATE_LIMIT_MAX_REQUESTS || 10);
const TRUST_PROXY_HEADERS = /^(1|true|yes)$/i.test(String(process.env.TRUST_PROXY_HEADERS || ""));
const TRUSTED_PROXY_IPS = new Set(
  String(process.env.TRUSTED_PROXY_IPS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
    .map((value) => {
      if (value === "::1") return "127.0.0.1";
      return value.startsWith("::ffff:") ? value.slice(7) : value;
    })
);
const PERF_ENDPOINT_ENABLED = /^(1|true|yes)$/i.test(String(process.env.ENABLE_PERF_ENDPOINT || ""));
const PERF_ENDPOINT_TOKEN = String(process.env.PERF_ENDPOINT_TOKEN || "").trim();
const GOOGLE_TAG_MANAGER_CONTAINER_ID = String(
  process.env.GOOGLE_TAG_MANAGER_CONTAINER_ID || DEFAULT_GOOGLE_TAG_MANAGER_CONTAINER_ID
).trim();
const GOOGLE_PLACES_API_KEY = String(process.env.GOOGLE_PLACES_API_KEY || "").trim();
const staffTravelEstimateService = createStaffTravelEstimateService({
  googleMapsApiKey: GOOGLE_PLACES_API_KEY,
  fetch: global.fetch,
});
const PUBLIC_ASSET_DIRECTORIES = new Set(["css", "fonts", "images", "js"]);
const PUBLIC_ASSET_FILES = new Set(["apple-touch-icon.png", "d011b5e6aa5a4fda9d84b514cf52fd35.txt", "llms.txt", "robots.txt", "site.webmanifest", "sitemap.xml"]);
const STARTUP_ENV_INTEGRITY = evaluateStartupEnvIntegrity(process.env);
const BASE_SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy":
    "base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self' https://checkout.stripe.com https://api.stripe.com;",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
});

let stripeClient = null;
let leadConnectorClient = null;
const postRateLimiter = createSlidingWindowRateLimiter({
  windowMs: POST_RATE_LIMIT_WINDOW_MS,
  maxRequests: POST_RATE_LIMIT_MAX_REQUESTS,
});
const adminLoginRateLimiter = createSlidingWindowRateLimiter({
  windowMs: ADMIN_LOGIN_RATE_LIMIT_WINDOW_MS,
  maxRequests: ADMIN_LOGIN_RATE_LIMIT_MAX_REQUESTS,
});
const adminTwoFactorRateLimiter = createSlidingWindowRateLimiter({
  windowMs: ADMIN_2FA_RATE_LIMIT_WINDOW_MS,
  maxRequests: ADMIN_2FA_RATE_LIMIT_MAX_REQUESTS,
});

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;
  if (stripeClient) return stripeClient;
  // Lazy load keeps server start resilient even if Stripe is not configured yet.
  const Stripe = require("stripe");
  stripeClient = new Stripe(secretKey);
  return stripeClient;
}

function getLeadConnectorClient() {
  if (leadConnectorClient) return leadConnectorClient;
  leadConnectorClient = createLeadConnectorClient({
    env: process.env,
    fetch: global.fetch,
  });
  return leadConnectorClient;
}

function getRequestDurationMs(startTimeNs) {
  return Number(process.hrtime.bigint() - startTimeNs) / 1e6;
}

const {
  redirectWithTiming,
  writeHeadWithTiming,
  writeHtmlWithTiming,
  writeJsonWithTiming,
} = createTimingHelpers({
  baseSecurityHeaders: BASE_SECURITY_HEADERS,
  getRequestDurationMs,
});

function roundNumber(value, digits = 2) {
  if (!Number.isFinite(value)) return 0;
  return Number(value.toFixed(digits));
}

function normalizeConfiguredOrigin(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function getStripeReturnOrigin() {
  return SITE_ORIGIN;
}

function enforcePostRateLimit(req, res, requestStartNs, requestContext, routeKey) {
  const decision = postRateLimiter.take(`${routeKey}:${getClientAddress(req)}`);
  if (decision.allowed) return false;

  requestContext.cacheHit = false;
  writeHeadWithTiming(
    res,
    429,
    {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": String(Math.max(1, Math.ceil(decision.retryAfterMs / 1000))),
    },
    requestStartNs,
    requestContext.cacheHit
  );
  res.end(JSON.stringify({ error: "Too many requests. Please try again later." }));
  return true;
}

function normalizeString(value, maxLength = 500) {
  return String(value || "").trim().slice(0, maxLength);
}

function resolveOrderAmountCents(entry = {}) {
  const orderState = getEntryOrderState(entry);
  const candidates = [
    entry && entry.totalPriceCents,
    orderState && orderState.totalPriceCents,
  ];

  for (const candidate of candidates) {
    const parsed = Number(candidate);
    if (Number.isFinite(parsed) && parsed >= STRIPE_MIN_AMOUNT_CENTS && parsed <= STRIPE_MAX_AMOUNT_CENTS) {
      return Math.round(parsed);
    }
  }

  const fallbackPrice = normalizeString(
    (entry && entry.totalPrice) || (orderState && orderState.totalPrice),
    64
  ).replace(/[^0-9.]+/g, "");
  if (!fallbackPrice) return 0;
  const parsedDollars = Number.parseFloat(fallbackPrice);
  if (!Number.isFinite(parsedDollars)) return 0;
  const cents = Math.round(parsedDollars * 100);
  return cents >= STRIPE_MIN_AMOUNT_CENTS && cents <= STRIPE_MAX_AMOUNT_CENTS ? cents : 0;
}

async function createOrderInvoicePaymentLink(entry = {}) {
  const stripe = getStripeClient();
  if (!stripe) {
    return {
      ok: false,
      code: "STRIPE_NOT_CONFIGURED",
      message: "Stripe is not configured.",
    };
  }

  const requestId = normalizeString(entry && entry.requestId, 120);
  if (!requestId) {
    return {
      ok: false,
      code: "ORDER_REQUEST_ID_MISSING",
      message: "Order is missing request ID.",
    };
  }

  const amountCents = resolveOrderAmountCents(entry);
  if (!amountCents) {
    return {
      ok: false,
      code: "ORDER_AMOUNT_INVALID",
      message: "Order amount is invalid for Stripe checkout.",
    };
  }

  const serviceName = normalizeString(entry && entry.serviceName, 120) || "Cleaning Service";
  const customerEmail = normalizeString(entry && entry.customerEmail, 320);
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail);
  const successUrl = process.env.STRIPE_SUCCESS_URL || `${getStripeReturnOrigin()}${QUOTE_PUBLIC_PATH}?payment=success`;
  const cancelUrl = process.env.STRIPE_CANCEL_URL || `${getStripeReturnOrigin()}${QUOTE_PUBLIC_PATH}?payment=cancelled`;
  const metadata = {
    request_id: requestId,
    entry_id: normalizeString(entry && entry.id, 120),
    service_type: normalizeString(entry && entry.serviceType, 100),
    selected_date: normalizeString(entry && entry.selectedDate, 100),
    selected_time: normalizeString(entry && entry.selectedTime, 100),
    customer_name: normalizeString(entry && entry.customerName, 250),
    customer_phone: normalizeString(entry && entry.customerPhone, 80),
    full_address: normalizeString((entry && entry.fullAddress) || "", 500),
  };

  try {
    await ensureStripePaymentMethodDomain(stripe, {
      env: process.env,
      siteOrigin: SITE_ORIGIN,
    });

    const session = await stripe.checkout.sessions.create(applyStripeCheckoutPaymentOptions({
      mode: "payment",
      client_reference_id: requestId,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: amountCents,
            product_data: {
              name: serviceName,
              description: "Cleaning service invoice",
            },
          },
        },
      ],
      phone_number_collection: { enabled: true },
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata,
      ...(isValidEmail ? { customer_email: customerEmail } : {}),
    }));
    const shortLink = buildPaymentShortLink({
      siteOrigin: SITE_ORIGIN,
      entryId: metadata.entry_id,
      requestId,
      checkoutSessionId: session && session.id,
      checkoutUrl: session && session.url,
    });
    return {
      ok: true,
      id: normalizeString(session && session.id, 120),
      url: normalizeString(session && session.url, 4000),
      shortCode: normalizeString(shortLink.code, 80),
      shortUrl: normalizeString(shortLink.url, 500),
    };
  } catch (error) {
    return {
      ok: false,
      code: "STRIPE_CHECKOUT_CREATE_FAILED",
      message: normalizeString(error && error.message, 300) || "Failed to create Stripe checkout session.",
    };
  }
}

async function handlePaymentShortLinkRequest(req, res, requestStartNs, requestContext, requestLogger, quoteOpsLedger) {
  requestContext.cacheHit = false;

  if (req.method !== "GET" && req.method !== "HEAD") {
    writeHeadWithTiming(
      res,
      405,
      {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        Allow: "GET, HEAD",
      },
      requestStartNs,
      requestContext.cacheHit
    );
    res.end(req.method === "HEAD" ? "" : "Method not allowed");
    return;
  }

  const requestUrl = getRequestUrl(req);
  const code = normalizePaymentShortCode(requestUrl.pathname.slice(PAYMENT_SHORT_LINK_PATH_PREFIX.length));
  if (!code || !quoteOpsLedger || typeof quoteOpsLedger.listEntries !== "function") {
    writeHeadWithTiming(
      res,
      404,
      {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
      requestStartNs,
      requestContext.cacheHit
    );
    res.end(req.method === "HEAD" ? "" : "Payment link not found");
    return;
  }

  let match = null;
  try {
    match = resolvePaymentShortLink(await quoteOpsLedger.listEntries({ limit: 1000 }), code);
  } catch (error) {
    try {
      requestLogger.log({
        ts: new Date().toISOString(),
        type: "payment_short_link_lookup_failed",
        code,
        message: normalizeString(error && error.message, 300),
      });
    } catch {}
  }

  if (!match || !match.checkoutUrl) {
    writeHeadWithTiming(
      res,
      404,
      {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
      requestStartNs,
      requestContext.cacheHit
    );
    res.end(req.method === "HEAD" ? "" : "Payment link not found");
    return;
  }

  writeHeadWithTiming(
    res,
    302,
    {
      Location: match.checkoutUrl,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
    requestStartNs,
    requestContext.cacheHit
  );
  res.end(req.method === "HEAD" ? "" : "Redirecting to secure payment.");
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(value) {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

const {
  clearCookie,
  getClientAddress,
  getFormValue,
  getFormValues,
  getRequestUrl,
  parseMultipartFormBody,
  parseCookies,
  parseFormBody,
  readBufferBody,
  readJsonBody,
  readTextBody,
  serializeCookie,
  shouldTrustProxyHeaders,
  shouldUseSecureCookies,
} = createRequestHelpers({
  MAX_JSON_BODY_BYTES,
  TRUST_PROXY_HEADERS,
  TRUSTED_PROXY_IPS,
  normalizeString,
});

const adminSharedRenderers = createAdminSharedRenderers({
  adminAuth,
  ADMIN_APP_NAV_ITEMS,
  ADMIN_LOGIN_PATH,
  ADMIN_2FA_PATH,
  ADMIN_LOGOUT_PATH,
  QUOTE_PUBLIC_PATH,
  escapeHtml,
  escapeHtmlAttribute,
  escapeHtmlText,
});

const {
  addRecurringScheduleDate,
  applyLeadEntryUpdates,
  applyClientEntryUpdates,
  applyOrderEntryUpdates,
  applyPaymentEntryUpdates,
  buildRecurringOrderSubmission,
  buildRecurringOrderSeriesSubmissions,
  buildAdminQrMarkup,
  buildAdminRedirectPath,
  buildOrdersReturnPath,
  buildQuoteOpsReturnPath,
  buildStaffPlanningContext,
  getOrderSelectedDate,
  collectAdminClientRecords,
  collectAdminOrderRecords,
  countOrdersByStatus,
  filterAdminClientRecords,
  filterAdminOrderRecords,
  formatAdminCalendarDate,
  formatAdminClockTime,
  formatAdminDateTime,
  formatAdminOrderDateInputValue,
  formatAdminOrderPriceInputValue,
  formatAdminOrderTimeInputValue,
  formatAdminServiceLabel,
  formatAssignmentStatusLabel,
  formatCurrencyAmount,
  formatLeadStatusLabel,
  formatOrderCountLabel,
  formatStaffCountLabel,
  formatStaffStatusLabel,
  getAdminAuthState,
  getAdminCookieOptions,
  getAdminClientsFilters,
  getEntryAdminLeadData,
  getEntryLeadTasks,
  getEntryOpenLeadTask,
  getEntryAdminOrderData,
  getEntryOrderCompletionData,
  getEntryOrderPolicyAcceptanceData,
  getLeadStatus,
  getOrderStatus,
  getOrdersFilters,
  getQuoteOpsFilters,
  isOrderCreatedEntry,
  normalizeLeadStatus,
  normalizeOrderStatus,
  renderAssignmentStatusBadge,
  renderStaffStatusBadge,
} = createAdminDomainHelpers({
  ADMIN_CHALLENGE_COOKIE,
  ADMIN_ORDERS_PATH,
  ADMIN_QUOTE_OPS_PATH,
  ADMIN_SESSION_COOKIE,
  ADMIN_STAFF_PATH,
  GOOGLE_PLACES_API_KEY,
  ORDER_ASSIGNMENT_VALUES,
  PERF_ENDPOINT_ENABLED,
  PERF_ENDPOINT_TOKEN,
  QRCode,
  SITE_ORIGIN,
  adminAuth,
  adminSharedRenderers,
  escapeHtmlText,
  getClientAddress,
  getQuoteTokenSecret,
  getQuoteTokenTtlSeconds,
  getRequestUrl,
  loadLeadConnectorConfig,
  loadSupabaseQuoteOpsConfig,
  normalizeString,
  parseCookies,
  shouldTrustProxyHeaders,
  shouldUseSecureCookies,
});

let usersStore = null;
let leadManagersStaffStore = null;
let autoNotificationService = null;

function inferWorkspaceLeadRole(value) {
  const normalized = normalizeString(value, 80).toLowerCase();
  if (!normalized) return "";
  if (normalized === "admin" || normalized === "админ" || normalized === "administrator") {
    return "admin";
  }
  if (
    normalized === "manager" ||
    normalized === "менеджер" ||
    normalized.includes("manager") ||
    normalized.includes("lead")
  ) {
    return "manager";
  }
  if (normalized === "cleaner" || normalized === "клинер" || normalized.includes("clean")) {
    return "cleaner";
  }
  return "";
}

async function listActiveLeadWorkspaceUsers(allowedRoles = [], options = {}) {
  if (!usersStore || typeof usersStore.getSnapshot !== "function") {
    return [];
  }

  const includeStaffFallback = Boolean(options && options.includeStaffFallback);
  const allowedRoleSet = new Set(
    (Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles])
      .map((role) => normalizeString(role, 32).toLowerCase())
      .filter(Boolean)
  );
  if (allowedRoleSet.size === 0) {
    return [];
  }

  const [usersSnapshot, staffSnapshot] = await Promise.all([
    usersStore.getSnapshot(),
    leadManagersStaffStore && typeof leadManagersStaffStore.getSnapshot === "function"
      ? leadManagersStaffStore.getSnapshot()
      : Promise.resolve({ staff: [] }),
  ]);

  const staffMetaById = new Map(
    (Array.isArray(staffSnapshot && staffSnapshot.staff) ? staffSnapshot.staff : [])
      .map((record) => [
        normalizeString(record && record.id, 120),
        {
          name: normalizeString(record && record.name, 200),
          phone: normalizeString(record && record.phone, 80),
          email: normalizeString(record && record.email, 250).toLowerCase(),
          status: normalizeString(record && record.status, 32).toLowerCase(),
          role: inferWorkspaceLeadRole(record && record.role),
        },
      ])
      .filter(([id]) => Boolean(id))
  );

  const users = Array.isArray(usersSnapshot && usersSnapshot.users) ? usersSnapshot.users : [];
  const linkedStaffIds = new Set(
    users
      .map((user) => normalizeString(user && user.staffId, 120))
      .filter(Boolean)
  );
  const recipients = [];

  users.forEach((user) => {
    const id = normalizeString(user && user.id, 120);
    if (!id) return;
    const staffId = normalizeString(user && user.staffId, 120);
    const email = normalizeString(user && user.email, 250).toLowerCase();
    const userRole = normalizeString(user && user.role, 32).toLowerCase();
    const userStatus = normalizeString(user && user.status, 32).toLowerCase();
    const staffMeta = staffMetaById.get(staffId) || {};
    const hasLinkedStaffRecord = Boolean(staffId && staffMetaById.has(staffId));
    const effectiveRole = allowedRoleSet.has(userRole) ? userRole : staffMeta.role;
    if (
      userStatus !== "active" ||
      (hasLinkedStaffRecord && staffMeta.status !== "active") ||
      !allowedRoleSet.has(effectiveRole)
    ) {
      return;
    }
    recipients.push({
      id,
      email: email || staffMeta.email || "",
      phone: normalizeString(staffMeta.phone || user.phone, 80),
      name: normalizeString(staffMeta.name, 200) || email || "Менеджер",
      role: effectiveRole,
    });
  });

  if (includeStaffFallback) {
    for (const [staffId, staffMeta] of staffMetaById.entries()) {
      if (linkedStaffIds.has(staffId)) continue;
      if (staffMeta.status !== "active" || !allowedRoleSet.has(staffMeta.role)) {
        continue;
      }
      recipients.push({
        id: `staff:${staffId}`,
        email: staffMeta.email || "",
        phone: staffMeta.phone,
        name: staffMeta.name || "Менеджер",
        role: staffMeta.role,
      });
    }
  }

  return recipients
    .filter((recipient) => Boolean(recipient && recipient.id))
    .sort((left, right) => left.name.localeCompare(right.name, "ru"));
}

async function listLeadManagers() {
  return listActiveLeadWorkspaceUsers(["manager"]);
}

async function resolveLeadManagerById(managerId) {
  const normalizedManagerId = normalizeString(managerId, 120);
  if (!normalizedManagerId || !usersStore || typeof usersStore.getSnapshot !== "function") {
    return null;
  }

  const [usersSnapshot, staffSnapshot] = await Promise.all([
    usersStore.getSnapshot(),
    leadManagersStaffStore && typeof leadManagersStaffStore.getSnapshot === "function"
      ? leadManagersStaffStore.getSnapshot()
      : Promise.resolve({ staff: [] }),
  ]);

  const users = Array.isArray(usersSnapshot && usersSnapshot.users) ? usersSnapshot.users : [];
  const userRecord = users.find((user) => {
    if (!user || normalizeString(user.id, 120) !== normalizedManagerId) return false;
    if (normalizeString(user.status, 32).toLowerCase() !== "active") return false;
    return normalizeString(user.role, 32).toLowerCase() === "manager";
  });
  if (!userRecord) {
    return null;
  }

  const staffRecords = Array.isArray(staffSnapshot && staffSnapshot.staff) ? staffSnapshot.staff : [];
  const staffRecord = staffRecords.find(
    (record) => normalizeString(record && record.id, 120) === normalizeString(userRecord.staffId, 120)
  ) || null;
  if (staffRecord && normalizeString(staffRecord.status, 32).toLowerCase() !== "active") {
    return null;
  }

  return {
    id: normalizedManagerId,
    email: normalizeString(userRecord.email, 250).toLowerCase(),
    phone: normalizeString((staffRecord && staffRecord.phone) || userRecord.phone, 80),
    name:
      normalizeString(staffRecord && staffRecord.name, 200) ||
      normalizeString(userRecord.name, 200) ||
      normalizeString(userRecord.email, 200) ||
      "Менеджер",
    role: "manager",
  };
}

async function listLeadAlertRecipients() {
  const recipients = await listActiveLeadWorkspaceUsers(["manager", "admin"], {
    includeStaffFallback: true,
  });
  const seenIds = new Set();
  const seenPhones = new Set();
  return recipients.filter((recipient) => {
    const recipientId = normalizeString(recipient && recipient.id, 120);
    const recipientPhone = normalizeString(recipient && recipient.phone, 80);
    if (!recipientId) return false;
    if (seenIds.has(recipientId)) return false;
    if (recipientPhone && seenPhones.has(recipientPhone)) return false;
    seenIds.add(recipientId);
    if (recipientPhone) seenPhones.add(recipientPhone);
    return true;
  });
}

const orderPolicyAcceptance = createOrderPolicyAcceptanceService({
  env: process.env,
  siteOrigin: SITE_ORIGIN,
  getAdminAuthState,
  hasAdminWorkspaceAccess: async (req) => {
    const adminState = getAdminAuthState(req);
    if (adminState && adminState.session) return true;
    if (!accountAuth || !usersStore) return false;

    const userAuthConfig =
      typeof accountAuth.loadUserAuthConfig === "function"
        ? accountAuth.loadUserAuthConfig(process.env)
        : { configured: false };
    if (!userAuthConfig || !userAuthConfig.configured) return false;

    const cookies = parseCookies(req && req.headers ? req.headers.cookie : "");
    const token = cookies[USER_SESSION_COOKIE];
    if (!token) return false;

    try {
      const session = accountAuth.verifyUserSessionToken(token, userAuthConfig);
      const user = await usersStore.getUserById(session.userId, { includeSecret: true });
      const role = normalizeString(user && user.role, 32).toLowerCase();
      return Boolean(
        user &&
        user.status === "active" &&
        (!user.emailVerificationRequired || user.emailVerifiedAt) &&
        (role === "admin" || role === "manager")
      );
    } catch {
      return false;
    }
  },
  getClientAddress,
  getRequestUrl,
  parseFormBody,
  readJsonBody,
  readTextBody,
  writeHeadWithTiming,
  writeHtmlWithTiming,
  writeJsonWithTiming,
});

const adminPageRenderers = createAdminPageRenderers({
  ADMIN_POLICY_ACCEPTANCE_API_BASE_PATH,
  ADMIN_CLIENTS_PATH,
  ADMIN_INTEGRATIONS_PATH,
  ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH,
  ADMIN_GOOGLE_MAIL_CONNECT_PATH,
  ADMIN_MESSAGES_PATH,
  ADMIN_ORDERS_PATH,
  ADMIN_PAYROLL_PATH,
  ADMIN_ROOT_PATH,
  ADMIN_RUNTIME_PATH,
  ADMIN_SETTINGS_PATH,
  ADMIN_STAFF_PATH,
  ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
  ADMIN_STAFF_W9_DOWNLOAD_PATH,
  ADMIN_STAFF_GOOGLE_CONNECT_PATH,
  ADMIN_QUOTE_OPS_PATH,
  ADMIN_QUOTE_OPS_RETRY_PATH,
  ASSIGNMENT_STATUS_VALUES,
  GOOGLE_PLACES_API_KEY,
  QUOTE_OPS_LEDGER_LIMIT,
  QUOTE_PUBLIC_PATH,
  STAFF_STATUS_VALUES,
  USER_ROLE_VALUES,
  USER_STATUS_VALUES,
  buildAdminRedirectPath,
  buildOrdersReturnPath,
  buildQuoteOpsReturnPath,
  buildStaffPlanningContext,
  collectAdminClientRecords,
  collectAdminOrderRecords,
  countOrdersByStatus,
  escapeHtml,
  escapeHtmlAttribute,
  escapeHtmlText,
  filterAdminClientRecords,
  filterAdminOrderRecords,
  filterQuoteOpsEntries: (entries, filters) => filterQuoteOpsEntriesModule(entries, filters, normalizeString),
  formatAdminCalendarDate,
  formatAdminClockTime,
  formatAdminDateTime,
  formatAdminOrderDateInputValue,
  formatAdminOrderPriceInputValue,
  formatAdminOrderTimeInputValue,
  formatAdminServiceLabel,
  formatAssignmentStatusLabel,
  formatCurrencyAmount,
  formatLeadStatusLabel,
  formatOrderCountLabel,
  formatStaffCountLabel,
  formatStaffStatusLabel,
  getAdminClientsFilters,
  getEntryAdminLeadData,
  getEntryLeadTasks,
  getEntryOpenLeadTask,
  getOrdersFilters,
  getQuoteOpsFilters,
  getLeadStatus,
  isOrderCreatedEntry,
  getRequestUrl,
  normalizeLeadStatus,
  normalizeOrderStatus,
  normalizeString,
  renderAssignmentStatusBadge,
  renderStaffStatusBadge,
  shared: adminSharedRenderers,
});

const accountInviteEmail = {
  async getStatus() {
    return {
      configured: false,
      activeProvider: "",
      legacyConfigured: false,
      legacyProvider: "",
      legacyFromEmail: "",
      legacyReplyToEmail: "",
      googleConfigured: false,
      googleConnected: false,
      googleAccountEmail: "",
      googleLastError: "",
    };
  },
  async sendInvite() {
    throw new Error("ACCOUNT_INVITE_EMAIL_NOT_CONFIGURED");
  },
  async sendW9Reminder() {
    throw new Error("ACCOUNT_INVITE_EMAIL_NOT_CONFIGURED");
  },
  async sendOrderPolicyConfirmation() {
    throw new Error("ACCOUNT_INVITE_EMAIL_NOT_CONFIGURED");
  },
};

const handleAdminRequest = createAdminRequestHandler({
  ACCOUNT_LOGIN_PATH,
  ACCOUNT_VERIFY_EMAIL_PATH,
  ADMIN_2FA_PATH,
  ADMIN_APP_ROUTES,
  ADMIN_CHALLENGE_COOKIE,
  ADMIN_CLIENTS_PATH,
  ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH,
  ADMIN_GOOGLE_MAIL_CALLBACK_PATH,
  ADMIN_GOOGLE_MAIL_CONNECT_PATH,
  ADMIN_LOGIN_PATH,
  ADMIN_LOGOUT_PATH,
  ACCOUNT_LOGOUT_PATH,
  ADMIN_POLICY_ACCEPTANCE_API_BASE_PATH,
  ADMIN_MESSAGES_PATH,
  ADMIN_ORDERS_PATH,
  ADMIN_PAYROLL_PATH,
  ADMIN_QUOTE_OPS_PATH,
  ADMIN_QUOTE_OPS_RETRY_PATH,
  ADMIN_ROOT_PATH,
  ADMIN_SESSION_COOKIE,
  ADMIN_SETTINGS_PATH,
  ADMIN_STAFF_PATH,
  ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
  ADMIN_STAFF_W9_DOWNLOAD_PATH,
  ADMIN_STAFF_GOOGLE_CONNECT_PATH,
  ACCOUNT_LOGIN_PATH,
  ACCOUNT_ROOT_PATH,
  QUOTE_OPS_LEDGER_LIMIT,
  USER_SESSION_COOKIE,
  SITE_ORIGIN,
  adminAuth,
  accountAuth,
  adminLoginRateLimiter,
  accountInviteEmail,
  adminPageRenderers,
  adminSharedRenderers,
  adminTwoFactorRateLimiter,
  addRecurringScheduleDate,
  buildRecurringOrderSubmission,
  buildRecurringOrderSeriesSubmissions,
  buildAdminQrMarkup,
  buildAdminRedirectPath,
  buildOrdersReturnPath,
  buildQuoteOpsReturnPath,
  clearCookie,
  collectAdminClientRecords,
  escapeHtml,
  filterQuoteOpsEntries: (entries, filters) => filterQuoteOpsEntriesModule(entries, filters, normalizeString),
  getAdminAuthState,
  getAdminCookieOptions,
  getClientAddress,
  getFormValue,
  getFormValues,
  getLeadConnectorClient,
  getRequestUrl,
  getEntryAdminOrderData,
  getEntryOpenLeadTask,
  getEntryOrderCompletionData,
  getEntryOrderPolicyAcceptanceData,
  getQuoteOpsFilters,
  getLeadStatus,
  getOrderStatus,
  formatAdminDateTime,
  normalizeLeadStatus,
  normalizeOrderStatus,
  normalizeString,
  orderPolicyAcceptance,
  parseMultipartFormBody,
  parseCookies,
  parseFormBody,
  readBufferBody,
  readJsonBody,
  readTextBody,
  redirectWithTiming,
  serializeCookie,
  shouldUseSecureCookies,
  staffTravelEstimateService,
  writeHeadWithTiming,
  writeHtmlWithTiming,
  writeJsonWithTiming,
});

const accountRenderers = createAccountRenderers({
  ACCOUNT_CONTRACT_DOWNLOAD_PATH,
  ACCOUNT_W9_DOWNLOAD_PATH,
  ACCOUNT_GOOGLE_CALENDAR_CONNECT_PATH,
  ACCOUNT_LOGIN_PATH,
  ACCOUNT_LOGOUT_PATH,
  ACCOUNT_ROOT_PATH,
  GOOGLE_TAG_MANAGER_CONTAINER_ID,
  GOOGLE_PLACES_API_KEY,
  escapeHtml,
  escapeHtmlAttribute,
  escapeHtmlText,
  formatAdminDateTime,
  formatAdminServiceLabel,
  formatCurrencyAmount,
  formatOrderCountLabel,
  normalizeString,
  renderAssignmentStatusBadge,
  renderStaffStatusBadge,
  shared: adminSharedRenderers,
});

const handleAccountRequest = createAccountRequestHandler({
  ACCOUNT_CONTRACT_DOWNLOAD_PATH,
  ACCOUNT_W9_DOWNLOAD_PATH,
  ACCOUNT_GOOGLE_CALENDAR_CONNECT_PATH,
  ACCOUNT_LOGIN_PATH,
  ACCOUNT_LOGOUT_PATH,
  ACCOUNT_ROOT_PATH,
  ACCOUNT_VERIFY_EMAIL_PATH,
  USER_PASSWORD_SETUP_COOKIE,
  USER_SESSION_COOKIE,
  USER_SESSION_TTL_SECONDS: accountAuth.USER_SESSION_TTL_SECONDS,
  adminAuth,
  accountAuth,
  accountRenderers,
  buildStaffPlanningContext,
  getOrderSelectedDate,
  isOrderCreatedEntry,
  clearCookie,
  getFormValue,
  getFormValues,
  getRequestUrl,
  normalizeString,
  parseMultipartFormBody,
  parseCookies,
  parseFormBody,
  readBufferBody,
  readTextBody,
  redirectWithTiming,
  serializeCookie,
  shouldUseSecureCookies,
  writeHeadWithTiming,
  writeHtmlWithTiming,
  writeJsonWithTiming,
});

const {
  handleCleanerApplicationSubmissionRequest,
  handleEvaCallSummaryRequest,
  handleGhlInboundSmsWebhookRequest,
  handleQuoteSubmissionRequest,
  handleStripeCheckoutRequest,
  handleStripeWebhookRequest,
} = createApiHandlers({
  CLEANER_APPLICATION_SUBMIT_ENDPOINT,
  MAX_JSON_BODY_BYTES,
  GHL_INBOUND_SMS_WEBHOOK_ENDPOINT,
  QUOTE_PUBLIC_PATH,
  QUOTE_PUBLIC_PATHS,
  QUOTE_SUBMIT_ENDPOINT,
  SITE_ORIGIN,
  STRIPE_CHECKOUT_ENDPOINT,
  STRIPE_WEBHOOK_ENDPOINT,
  STRIPE_MAX_AMOUNT_CENTS,
  STRIPE_MIN_AMOUNT_CENTS,
  QuoteTokenError,
  applyOrderEntryUpdates,
  calculateQuotePricing,
  createQuoteToken,
  enforcePostRateLimit,
  getAutoNotificationService: () => autoNotificationService,
  getLeadConnectorClient,
  listLeadManagers,
  getStripeClient,
  getStripeReturnOrigin,
  normalizeString,
  readBufferBody,
  readJsonBody,
  verifyQuoteToken,
  writeHeadWithTiming,
  writeJsonWithTiming,
});

function normalizeRoute(rawPath) {
  let value = rawPath || "/";
  if (!value.startsWith("/")) value = `/${value}`;
  if (value.length > 1 && value.endsWith("/")) value = value.slice(0, -1);
  return value;
}

function escapeHtmlAttribute(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const publicHtmlPreparer = createPublicHtmlPreparer({
  seoOptions: { BREADCRUMB_LABELS, NOINDEX_ROUTES, ROUTE_META_OVERRIDES, SITE_ORIGIN },
  sanitizerOptions: { GOOGLE_TAG_MANAGER_CONTAINER_ID, GOOGLE_PLACES_API_KEY },
});

const siteStaticHelpers = createSiteStaticHelpers({
  ADVERTISING_NOINDEX_ROUTES,
  CONTENT_TYPES,
  HTML_CACHE_WARM_MODE,
  IMAGE_EXTENSIONS,
  NEGOTIATED_IMAGE_VARY,
  NOINDEX_ROUTES,
  NOT_FOUND_PAGE,
  SITE_DIR,
  fs,
  fsp,
  path,
  prepareHtml: publicHtmlPreparer.prepare,
  writeHeadWithTiming,
});

const handleSiteRequest = createSiteRequestHandler({
  ACCOUNT_ALL_ROUTES,
  ADMIN_ALL_ROUTES,
  ALERT_5XX_RATE,
  ALERT_EVENT_LOOP_P95_MS,
  ALERT_P95_MS,
  ALERT_P99_MS,
  BLOG_ARTICLE_LEGACY_REDIRECTS,
  PERF_ENDPOINT_ENABLED,
  PERF_ENDPOINT_TOKEN,
  PUBLIC_ASSET_DIRECTORIES,
  PUBLIC_ASSET_FILES,
  SITE_ORIGIN,
  STARTUP_ENV_INTEGRITY,
  SITEMAP_EXCLUDED_ROUTES,
  SITEMAP_LASTMOD_OVERRIDES,
  GHL_INBOUND_SMS_WEBHOOK_ENDPOINT,
  CLEANER_APPLICATION_SUBMIT_ENDPOINT,
  QUOTE_REQUEST_ENDPOINT,
  QUOTE_SUBMIT_ENDPOINT,
  REDIRECT_ROUTES,
  SITE_DIR,
  PAYMENT_SHORT_LINK_PATH_PREFIX,
  STRIPE_CHECKOUT_ENDPOINT,
  STRIPE_WEBHOOK_ENDPOINT,
  handleCleanerApplicationSubmissionRequest,
  handleEvaCallSummaryRequest,
  handleGhlInboundSmsWebhookRequest,
  handleAccountRequest,
  handleAdminRequest,
  handlePaymentShortLinkRequest,
  handleQuoteSubmissionRequest,
  handleStripeCheckoutRequest,
  handleStripeWebhookRequest,
  normalizeRoute,
  orderPolicyAcceptance,
  siteStaticHelpers,
  writeHeadWithTiming,
  writeJsonWithTiming,
});

async function main() {
  const requestLogger = createBufferedLogger({
    bufferLimit: REQUEST_LOG_BUFFER_LIMIT,
    flushIntervalMs: REQUEST_LOG_FLUSH_INTERVAL_MS,
  });
  requestLogger.log({
    ts: new Date().toISOString(),
    type: "startup_env_integrity",
    mode: STARTUP_ENV_INTEGRITY.mode,
    ready: STARTUP_ENV_INTEGRITY.readinessOk,
    blocking_issue_codes: STARTUP_ENV_INTEGRITY.blockingIssueCodes,
    warning_issue_codes: STARTUP_ENV_INTEGRITY.warningIssueCodes,
  });
  if (STARTUP_ENV_INTEGRITY.mode === "fail" && STARTUP_ENV_INTEGRITY.blockingIssueCodes.length > 0) {
    requestLogger.close();
    throw new Error(
      `Startup blocked by environment integrity checks: ${STARTUP_ENV_INTEGRITY.blockingIssueCodes.join(", ")}`
    );
  }
  const routes = await loadSiteRoutes({
    ROUTES_PATH,
    fsp,
    managedHtmlRoutes: [...MANAGED_BLOG_HTML_ROUTES, ...require("./lib/site/service-city").serviceCityRoutes(require("./routes.json")), ...require("./lib/site/services-hub").servicesHubRoutes(require("./routes.json"))],
    normalizeRoute,
  });
  const runtimeIndex = await siteStaticHelpers.buildRuntimeIndex(routes);
  requestLogger.log({
    ts: new Date().toISOString(),
    type: "startup_index_built",
    routes_count: Object.keys(routes).length,
    indexed_files: runtimeIndex.existingFiles.size,
    indexed_image_variant_sets: runtimeIndex.imageVariantsByOriginal.size,
    memory: getMemoryUsageSnapshot(roundNumber),
  });

  const { htmlCache, warmedCount } = await siteStaticHelpers.warmHtmlCache(runtimeIndex);
  requestLogger.log({
    ts: new Date().toISOString(),
    type: "startup_cache_warmed",
    warm_mode: HTML_CACHE_WARM_MODE,
    warmed_html_cache_entries: warmedCount,
    memory: getMemoryUsageSnapshot(roundNumber),
  });

  const requestPerfWindow = createRequestPerfWindow({
    maxSamples: PERF_MAX_SAMPLES,
    perfWindowMs: PERF_WINDOW_MS,
    roundNumber,
  });
  const eventLoopStats = createEventLoopStats({ roundNumber });
  const auditStore = createAdminAuditStore();
  const quoteOpsLedger = createAuditedQuoteOpsLedger(createQuoteOpsStoreModule({
    QUOTE_OPS_LEDGER_LIMIT,
    applyLeadEntryUpdates,
    applyClientEntryUpdates,
    applyOrderEntryUpdates,
    applyPaymentEntryUpdates,
    createSupabaseQuoteOpsClient,
    normalizeString,
  }), auditStore, event => requestLogger.log(event), { previewOrderUpdate: applyOrderEntryUpdates });
  const settingsStore = createAdminSettingsStore();
  usersStore = createAdminUsersStore({
    createSupabaseAdminUsersClient,
    env: process.env,
    fetch: global.fetch,
  });
  const mailStore = createAdminMailStore({
    createSupabaseAdminMailClient,
    env: process.env,
    fetch: global.fetch,
  });
  const staffStore = createAdminStaffStore({
    createSupabaseAdminStaffClient,
    env: process.env,
    fetch: global.fetch,
  });
  leadManagersStaffStore = staffStore;
  let recurringOrderMaintenance = null;
  if (process.env.RECURRING_ORDER_MAINTENANCE_ENABLED !== "0") {
    const { ensureAllRecurringOrderSeries } = createAdminOrdersRecurringHelpers({
      addRecurringScheduleDate, buildRecurringOrderSeriesSubmissions, getEntryOrderState,
      normalizeString,
    });
    recurringOrderMaintenance = startRecurringOrderMaintenance({
      runSweep: () => ensureAllRecurringOrderSeries({ quoteOpsLedger, staffStore }),
      log: entry => requestLogger.log(entry),
    });
  }
  const orderMediaStorage = createAdminOrderMediaStorage({
    env: process.env,
    fetch: global.fetch,
  });
  const googleCalendarClient = createAdminGoogleCalendarClient({
    env: process.env,
    fetch: global.fetch,
    siteOrigin: SITE_ORIGIN,
  });
  const googleCalendarIntegration = createAdminGoogleCalendarIntegration({
    client: googleCalendarClient,
    quoteOpsLedger,
    staffStore,
    usersStore,
  });
  const googleMailClient = createAdminGoogleMailClient({
    env: process.env,
    fetch: global.fetch,
    siteOrigin: SITE_ORIGIN,
  });
  const googleMailIntegration = createAdminGoogleMailIntegration({
    client: googleMailClient,
    mailStore,
  });

  accountInviteEmail.getStatus = async function getStatus(config = {}) {
    const legacyConfig = loadAccountInviteEmailConfig(process.env);
    const googleStatus =
      googleMailIntegration && typeof googleMailIntegration.getStatus === "function"
        ? await googleMailIntegration.getStatus(config)
        : {
            configured: false,
            connected: false,
            provider: "",
            accountEmail: "",
            lastError: "",
            connection: null,
          };

    return {
      configured: Boolean(
        legacyConfig.configured || (googleStatus && googleStatus.connected)
      ),
      activeProvider: googleStatus && googleStatus.connected ? "google-mail" : legacyConfig.provider,
      legacyConfigured: legacyConfig.configured,
      legacyProvider: legacyConfig.provider,
      legacyFromEmail: legacyConfig.fromEmail || "",
      legacyReplyToEmail: legacyConfig.replyToEmail || "",
      googleConfigured: Boolean(googleStatus && googleStatus.configured),
      googleConnected: Boolean(googleStatus && googleStatus.connected),
      googleAccountEmail: googleStatus && googleStatus.accountEmail ? googleStatus.accountEmail : "",
      googleLastError: googleStatus && googleStatus.lastError ? googleStatus.lastError : "",
    };
  };

  function isGoogleMailReconnectError(error) {
    const message = String(error && error.message ? error.message : error || "").toLowerCase();
    if (!message) return false;
    return (
      message.includes("invalid_grant") ||
      message.includes("expired or revoked") ||
      message.includes("refresh token") ||
      message.includes("google_mail_refresh_token_missing") ||
      message.includes("google_mail_token_response_invalid")
    );
  }

  async function sendAccountEmailWithPreferredProvider(config, googleSend, fallbackSend) {
    const legacyConfig = loadAccountInviteEmailConfig(process.env);
    const googleStatus =
      googleMailIntegration && typeof googleMailIntegration.getStatus === "function"
        ? await googleMailIntegration.getStatus(config)
        : null;

    if (googleStatus && googleStatus.connected) {
      try {
        return await googleSend(legacyConfig, googleStatus);
      } catch (error) {
        if (legacyConfig.configured && isGoogleMailReconnectError(error)) {
          return fallbackSend();
        }
        throw error;
      }
    }

    return fallbackSend();
  }

  accountInviteEmail.sendInvite = async function sendInvite(payload, config = {}) {
    return sendAccountEmailWithPreferredProvider(
      config,
      (legacyConfig, googleStatus) =>
        googleMailIntegration.sendInviteEmail(payload, config, {
          fromEmail: legacyConfig.fromEmail || googleStatus.accountEmail,
          replyToEmail: legacyConfig.replyToEmail || "",
        }),
      () =>
        sendAccountInviteEmail({
          ...payload,
          env: process.env,
          fetch: global.fetch,
        })
    );
  };

  accountInviteEmail.sendW9Reminder = async function sendW9Reminder(payload, config = {}) {
    return sendAccountEmailWithPreferredProvider(
      config,
      (legacyConfig, googleStatus) =>
        googleMailIntegration.sendW9ReminderEmail(payload, config, {
          fromEmail: legacyConfig.fromEmail || googleStatus.accountEmail,
          replyToEmail: legacyConfig.replyToEmail || "",
        }),
      () =>
        sendStaffW9ReminderEmail({
          ...payload,
          env: process.env,
          fetch: global.fetch,
        })
    );
  };

  accountInviteEmail.sendQuoteRequestConfirmation = async function sendQuoteRequestConfirmation(
    payload,
    config = {}
  ) {
    return sendAccountEmailWithPreferredProvider(
      config,
      (legacyConfig, googleStatus) =>
        googleMailIntegration.sendQuoteRequestConfirmationEmail(payload, config, {
          fromEmail: legacyConfig.fromEmail || googleStatus.accountEmail,
          replyToEmail: legacyConfig.replyToEmail || "",
        }),
      () =>
        sendQuoteRequestConfirmationEmail({
          ...payload,
          env: process.env,
          fetch: global.fetch,
        })
    );
  };

  accountInviteEmail.sendReviewRequest = async function sendReviewRequest(
    payload,
    config = {}
  ) {
    return sendAccountEmailWithPreferredProvider(
      config,
      (legacyConfig, googleStatus) =>
        googleMailIntegration.sendReviewRequestEmail(payload, config, {
          fromEmail: legacyConfig.fromEmail || googleStatus.accountEmail,
          replyToEmail: legacyConfig.replyToEmail || "",
        }),
      () =>
        sendReviewRequestEmail({
          ...payload,
          env: process.env,
          fetch: global.fetch,
        })
    );
  };

  accountInviteEmail.sendOrderPolicyConfirmation = async function sendOrderPolicyConfirmation(
    payload,
    config = {}
  ) {
    return sendAccountEmailWithPreferredProvider(
      config,
      (legacyConfig, googleStatus) =>
        googleMailIntegration.sendOrderPolicyConfirmationEmail(payload, config, {
          fromEmail: legacyConfig.fromEmail || googleStatus.accountEmail,
          replyToEmail: legacyConfig.replyToEmail || "",
        }),
      () =>
        sendOrderPolicyConfirmationEmail({
          ...payload,
          env: process.env,
          fetch: global.fetch,
        })
    );
  };

  accountInviteEmail.sendTest = async function sendTest(payload, config = {}) {
    return sendAccountEmailWithPreferredProvider(
      config,
      (legacyConfig, googleStatus) =>
        googleMailIntegration.sendTestEmail(payload, config, {
          fromEmail: legacyConfig.fromEmail || googleStatus.accountEmail,
          replyToEmail: legacyConfig.replyToEmail || "",
        }),
      () =>
        sendTestEmail({
          ...payload,
          env: process.env,
          fetch: global.fetch,
        })
    );
  };

  autoNotificationService = createAutoNotificationService({
    accountInviteEmail,
    createOrderInvoicePaymentLink,
    getLeadConnectorClient,
    getMailConfig: () =>
      adminAuth && typeof adminAuth.loadAdminConfig === "function"
        ? adminAuth.loadAdminConfig(process.env)
        : {},
    listLeadManagers,
    listLeadAlertRecipients,
    resolveLeadManagerById,
    quoteOpsLedger,
    reminderScanLimit: CLIENT_REMINDER_SCAN_LIMIT,
    siteOrigin: SITE_ORIGIN,
    reviewUrl: process.env.CUSTOMER_REVIEW_URL || "",
    staffStore,
    log: (entry) => requestLogger.log(entry),
  });

  function triggerClientReminderSweep(trigger = "interval") {
    if (!autoNotificationService || typeof autoNotificationService.runClientReminderSweep !== "function") {
      return;
    }
    autoNotificationService.runClientReminderSweep().catch((error) => {
      requestLogger.log({
        ts: new Date().toISOString(),
        type:
          trigger === "startup"
            ? "auto_notification_bootstrap_error"
            : "auto_notification_sweep_error",
        message: normalizeString(error && error.message ? error.message : "Auto notification sweep failed.", 300),
      });
    });
  }

  const autoNotificationSweepTimer = setInterval(() => {
    triggerClientReminderSweep("interval");
  }, 5 * 60 * 1000);
  autoNotificationSweepTimer.unref();

  const bootstrapReminderDelayMs = Math.max(0, CLIENT_REMINDER_BOOTSTRAP_DELAY_MS);
  if (bootstrapReminderDelayMs === 0) {
    triggerClientReminderSweep("startup");
  } else {
    const bootstrapReminderTimer = setTimeout(() => {
      triggerClientReminderSweep("startup");
    }, bootstrapReminderDelayMs);
    bootstrapReminderTimer.unref();
  }

  const perfSummaryTimer = setInterval(() => {
    const requestSnapshot = requestPerfWindow.snapshot();
    const eventLoopSnapshot = eventLoopStats.readSnapshot(true);
    requestLogger.log({
      ts: new Date().toISOString(),
      type: "perf_summary",
      request: requestSnapshot,
      event_loop: eventLoopSnapshot,
    });

    const reasons = getPerfAlertReasons(requestSnapshot, eventLoopSnapshot, {
      alert5xxRate: ALERT_5XX_RATE,
      alertEventLoopP95Ms: ALERT_EVENT_LOOP_P95_MS,
      alertP95Ms: ALERT_P95_MS,
      alertP99Ms: ALERT_P99_MS,
    });
    if (reasons.length > 0) {
      requestLogger.log({
        ts: new Date().toISOString(),
        type: "perf_alert",
        level: "warn",
        reasons,
        thresholds: {
          p95_ms: ALERT_P95_MS,
          p99_ms: ALERT_P99_MS,
          status_5xx_rate: ALERT_5XX_RATE,
          event_loop_p95_ms: ALERT_EVENT_LOOP_P95_MS,
        },
        request: requestSnapshot,
        event_loop: eventLoopSnapshot,
      });
    }
  }, PERF_SUMMARY_INTERVAL_MS);
  perfSummaryTimer.unref();

  const server = http.createServer(async (req, res) => {
    const requestStartNs = process.hrtime.bigint();
    const requestContext = {
      cacheHit: false,
      route: "/",
    };

    res.on("finish", () => {
      const durationMs = getRequestDurationMs(requestStartNs);
      requestPerfWindow.record(res.statusCode, durationMs);
      const logLine = {
        ts: new Date().toISOString(),
        route: requestContext.route,
        status: res.statusCode,
        duration_ms: Number(durationMs.toFixed(2)),
        cache_hit: requestContext.cacheHit,
      };
      requestLogger.log(logLine);
    });

    // "close" also fires when the visitor leaves before the page is sent.
    res.on("close", () => {
      const watchedVisit = buildWatchedVisitLog(req, res, { completed: res.writableFinished });
      if (watchedVisit) requestLogger.log(watchedVisit);
    });

    await runAuditContext({ method: req.method, route: String(req.url || "/").split("?")[0] }, () =>
      handleSiteRequest(req, res, requestStartNs, requestContext, requestLogger, {
        auditStore,
        autoNotificationService,
        eventLoopStats,
        googleMailIntegration,
        htmlCache,
        googleCalendarIntegration,
        quoteOpsLedger,
        requestPerfWindow,
        runtimeIndex,
        usersStore,
        settingsStore,
        staffStore,
        orderMediaStorage,
        accountInviteEmail,
      }));
  });

  let shuttingDown = false;
  function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    recurringOrderMaintenance?.stop();
    clearInterval(autoNotificationSweepTimer);
    clearInterval(perfSummaryTimer);
    eventLoopStats.close();
    requestLogger.log({
      ts: new Date().toISOString(),
      type: "shutdown",
      signal,
    });

    server.close(async () => {
      await publicHtmlPreparer.close();
      requestLogger.close();
      process.exit(0);
    });

    const forceExitTimer = setTimeout(() => {
      requestLogger.log({
        ts: new Date().toISOString(),
        type: "force_exit",
      });
      requestLogger.close();
      process.exit(1);
    }, 5000);
    forceExitTimer.unref();
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (reason) => {
    requestLogger.log({
      ts: new Date().toISOString(),
      type: "unhandled_rejection",
      reason: reason instanceof Error ? reason.stack || reason.message : String(reason),
      memory: getMemoryUsageSnapshot(roundNumber),
    });
  });
  process.on("uncaughtException", (error) => {
    requestLogger.log({
      ts: new Date().toISOString(),
      type: "uncaught_exception",
      error: error && error.stack ? error.stack : String(error),
      memory: getMemoryUsageSnapshot(roundNumber),
    });
    requestLogger.close();
    setTimeout(() => process.exit(1), 100).unref();
  });

  server.listen(PORT, HOST, () => {
    requestLogger.log({
      ts: new Date().toISOString(),
      type: "startup_ready",
      host: HOST,
      port: PORT,
      routes_count: Object.keys(routes).length,
      indexed_files: runtimeIndex.existingFiles.size,
      indexed_image_variant_sets: runtimeIndex.imageVariantsByOriginal.size,
      warm_mode: HTML_CACHE_WARM_MODE,
      warmed_html_cache_entries: warmedCount,
      env_mode: STARTUP_ENV_INTEGRITY.mode,
      env_ready: STARTUP_ENV_INTEGRITY.readinessOk,
      env_blocking_issue_codes: STARTUP_ENV_INTEGRITY.blockingIssueCodes,
      memory: getMemoryUsageSnapshot(roundNumber),
    });
  });
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
