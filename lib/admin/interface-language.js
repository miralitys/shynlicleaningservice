"use strict";

const { AsyncLocalStorage } = require("node:async_hooks");

const ADMIN_MY_SETTINGS_PATH = "/admin/my-settings";
const languageContext = new AsyncLocalStorage();

function isAdminLanguage(value) {
  return value === "en" || value === "ru";
}

function normalizeAdminLanguage(value) {
  return value === "en" ? "en" : "ru";
}

function runWithAdminLanguage(language, work) {
  return languageContext.run({ language: normalizeAdminLanguage(language) }, work);
}

function setAdminLanguage(language) {
  const context = languageContext.getStore();
  if (context) context.language = normalizeAdminLanguage(language);
}

function getAdminLanguage() {
  return languageContext.getStore()?.language || "ru";
}

function t(ru, en) {
  return getAdminLanguage() === "en" ? en ?? ru : ru;
}

module.exports = { ADMIN_MY_SETTINGS_PATH, getAdminLanguage, isAdminLanguage, normalizeAdminLanguage,
  runWithAdminLanguage, setAdminLanguage, t };
