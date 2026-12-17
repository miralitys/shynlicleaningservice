"use strict";

const { ADMIN_MY_SETTINGS_PATH, getAdminLanguage, isAdminLanguage, t } = require("./interface-language");

function createAdminMySettingsHandler({ redirectWithTiming, writeHeadWithTiming, writeHtmlWithTiming,
  getRequestUrl, parseFormBody, readTextBody, renderAdminLayout, renderAdminAppSidebar, shouldUseSecureCookies, siteOrigin }) {
  return async function handleAdminMySettings({ req, res, start, access, usersStore }) {
    if (!access.canSetInterfaceLanguage || !usersStore) {
      redirectWithTiming(res, 303, "/admin", start, false);
      return;
    }

    const render = (status, notice = "", isError = false) => {
      const current = getAdminLanguage();
      const title = t("Мои настройки", "My Settings");
      writeHtmlWithTiming(res, status, renderAdminLayout(title, `
        ${notice ? `<p role="${isError ? "alert" : "status"}" class="admin-alert admin-alert-${isError ? "error" : "info"}">${notice}</p>` : ""}
        <form class="admin-form" method="post" action="${ADMIN_MY_SETTINGS_PATH}">
          <div class="admin-label">
            <label for="admin-interface-language">${t("Язык интерфейса", "Interface language")}</label>
            <select class="admin-input" id="admin-interface-language" name="language">
              <option value="ru"${current === "ru" ? " selected" : ""}>Русский</option>
              <option value="en"${current === "en" ? " selected" : ""}>English</option>
            </select>
          </div>
          <div class="admin-inline-actions"><button class="admin-button" type="submit">${t("Сохранить", "Save")}</button></div>
        </form>`, {
        kicker: false,
        readOnly: true,
        contentFirstOnMobile: true,
        sidebar: renderAdminAppSidebar(ADMIN_MY_SETTINGS_PATH, { ...access, canSetInterfaceLanguage: true }),
      }), start, false);
    };

    if (req.method === "GET") {
      render(200, getRequestUrl(req).searchParams.get("saved") === "1" ? t("Язык сохранён.", "Language saved.") : "");
      return;
    }
    if (req.method === "HEAD") {
      writeHeadWithTiming(res, 200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow" }, start, false);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      writeHeadWithTiming(res, 405, { Allow: "GET, HEAD, POST", "Cache-Control": "no-store" }, start, false);
      res.end();
      return;
    }
    const origin = req.headers.origin;
    const requestUrl = getRequestUrl(req);
    if (shouldUseSecureCookies(req)) requestUrl.protocol = "https:";
    if (req.headers["sec-fetch-site"] === "cross-site" ||
        (origin && origin !== siteOrigin && origin !== requestUrl.origin)) {
      render(403, t("Нельзя сохранить настройки с другого сайта.", "Settings cannot be saved from another site."), true);
      return;
    }
    let language;
    try {
      language = parseFormBody(await readTextBody(req, 4096)).language;
    } catch {
      render(400, t("Не удалось прочитать форму.", "The form could not be read."), true);
      return;
    }
    if (!isAdminLanguage(language)) {
      render(400, t("Выберите русский или английский язык.", "Choose Russian or English."), true);
      return;
    }
    try {
      await usersStore.setInterfaceLanguage(access.user.id, language);
    } catch {
      render(503, t("Не удалось сохранить язык. Попробуйте ещё раз.", "Could not save the language. Try again."), true);
      return;
    }
    redirectWithTiming(res, 303, `${ADMIN_MY_SETTINGS_PATH}?saved=1`, start, false);
  };
}

module.exports = { createAdminMySettingsHandler };
