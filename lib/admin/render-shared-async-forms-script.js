"use strict";

const ADMIN_SHARED_ASYNC_FORMS_SCRIPT = `        const asyncFormFeedbackTimers = new WeakMap();

        function setAsyncFormFeedback(form, message, state) {
          if (!(form instanceof HTMLFormElement)) return;
          const feedback = form.querySelector("[data-admin-async-feedback]");
          if (!(feedback instanceof HTMLElement)) return;
          const previousTimer = asyncFormFeedbackTimers.get(form);
          if (previousTimer) {
            window.clearTimeout(previousTimer);
            asyncFormFeedbackTimers.delete(form);
          }
          feedback.textContent = message || "";
          feedback.hidden = !message;
          if (state) {
            feedback.setAttribute("data-state", state);
          } else {
            feedback.removeAttribute("data-state");
          }
          if (message && state === "success") {
            const timerId = window.setTimeout(() => {
              feedback.hidden = true;
              feedback.textContent = "";
              feedback.removeAttribute("data-state");
              asyncFormFeedbackTimers.delete(form);
            }, 2200);
            asyncFormFeedbackTimers.set(form, timerId);
          }
        }

        function buildAsyncFormBody(form) {
          if (!(form instanceof HTMLFormElement)) return null;
          const hasSelectedFiles = Array.from(form.querySelectorAll('input[type="file"]')).some((input) => (
            input instanceof HTMLInputElement && input.files && input.files.length > 0
          ));
          if (hasSelectedFiles) return null;

          const formData = new FormData(form);
          const body = new URLSearchParams();
          for (const [key, value] of formData.entries()) {
            if (typeof value === "string") {
              body.append(key, value);
            }
          }
          return body;
        }

        function buildAsyncFormErrorMessage(form, payload) {
          const errorCode =
            payload && typeof payload.error === "string"
              ? payload.error
              : payload && typeof payload.notice === "string"
                ? payload.notice
                : "";
          switch (errorCode) {
            case "client-missing":
              return adminText("Клиент больше не найден.", "Client not found.");
            case "client-save-failed":
              return adminText("Не удалось сохранить карточку клиента.", "Could not save the client record.");
            case "order-missing":
              return adminText("Заказ больше не найден.", "Order not found.");
            case "completion-save-failed":
              return adminText("Не удалось сохранить отчёт клинера.", "Could not save the cleaner's report.");
            case "staff-failed":
            case "staff-missing":
              return adminText("Не удалось сохранить карточку сотрудника.", "Could not save the staff record.");
            case "assignment-conflict":
              return adminText("Назначение конфликтует с календарём сотрудника.", "This assignment conflicts with the staff member's calendar.");
            case "assignment-save-failed":
              return adminText("Не удалось сохранить назначение.", "Could not save the assignment.");
            case "series-schedule-conflict":
              return payload.message || adminText("Серия изменилась. Обновите страницу и повторите перенос.", "The series changed. Refresh and try rescheduling again.");
            case "user-not-found":
            case "user-update-failed":
              return adminText("Не удалось сохранить карточку сотрудника.", "Could not save the staff record.");
            default:
              return form.getAttribute("data-admin-async-error") || adminText("Не удалось сохранить изменения.", "Could not save your changes.");
          }
        }

        async function submitAsyncAdminForm(form, body) {
          const response = await fetch(form.getAttribute("action") || window.location.href, {
            method: String(form.getAttribute("method") || "POST").toUpperCase(),
            headers: {
              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
              Accept: "application/json",
              "X-SHYNLI-ADMIN-AJAX": "1",
            },
            body: body.toString(),
            credentials: "same-origin",
          });
          let payload = null;
          try {
            payload = await response.json();
          } catch (error) {
            void error;
          }
          if (!response.ok || !payload || payload.ok !== true) {
            throw new Error(buildAsyncFormErrorMessage(form, payload));
          }
          return payload;
        }

        document.addEventListener("submit", async (event) => {
          const form = event.target;
          if (!(form instanceof HTMLFormElement)) return;
          if (form.getAttribute("data-admin-async-save") !== "true") return;

          const body = buildAsyncFormBody(form);
          if (!body) return;

          event.preventDefault();

          const submitter =
            event.submitter instanceof HTMLButtonElement || event.submitter instanceof HTMLInputElement
              ? event.submitter
              : (form.id
                  ? document.querySelector('button[form="' + form.id + '"][type="submit"], input[form="' + form.id + '"][type="submit"]')
                  : null) ||
                form.querySelector('button[type="submit"], input[type="submit"]');
          const idleLabel =
            submitter instanceof HTMLInputElement
              ? submitter.value
              : submitter instanceof HTMLButtonElement
                ? submitter.textContent
                : "";

          if (submitter instanceof HTMLButtonElement) {
            submitter.disabled = true;
            submitter.textContent = adminText("Сохраняем...", "Saving...");
          } else if (submitter instanceof HTMLInputElement) {
            submitter.disabled = true;
            submitter.value = adminText("Сохраняем...", "Saving...");
          }

          setAsyncFormFeedback(form, "", "");

          try {
            const payload = await submitAsyncAdminForm(form, body);
            if (payload && typeof payload.redirectUrl === "string" && payload.redirectUrl) {
              window.location.assign(payload.redirectUrl);
              return;
            }
            setAsyncFormFeedback(
              form,
              form.getAttribute("data-admin-async-success") || adminText("Сохранено.", "Saved."),
              "success"
            );
          } catch (error) {
            setAsyncFormFeedback(
              form,
              error && error.message ? error.message : adminText("Не удалось сохранить изменения.", "Could not save your changes."),
              "error"
            );
          } finally {
            if (submitter instanceof HTMLButtonElement) {
              submitter.disabled = false;
              submitter.textContent = idleLabel || adminText("Сохранить", "Save");
            } else if (submitter instanceof HTMLInputElement) {
              submitter.disabled = false;
              submitter.value = idleLabel || adminText("Сохранить", "Save");
            }
          }
        });

        document.addEventListener("submit", async (event) => {
          const form = event.target;
          if (!(form instanceof HTMLFormElement)) return;
          if (form.getAttribute("data-admin-ghl-sms") !== "true") return;

          const body = buildAsyncFormBody(form);
          if (!body) return;

          event.preventDefault();

          const submitter =
            event.submitter instanceof HTMLButtonElement || event.submitter instanceof HTMLInputElement
              ? event.submitter
              : form.querySelector('button[type="submit"], input[type="submit"]');
          const idleLabel =
            submitter instanceof HTMLInputElement
              ? submitter.value
              : submitter instanceof HTMLButtonElement
                ? submitter.textContent
                : "";

          if (submitter instanceof HTMLButtonElement) {
            submitter.disabled = true;
            submitter.textContent = adminText("Отправляем...", "Sending...");
          } else if (submitter instanceof HTMLInputElement) {
            submitter.disabled = true;
            submitter.value = adminText("Отправляем...", "Sending...");
          }

          try {
            const response = await fetch(form.getAttribute("action") || window.location.href, {
              method: String(form.getAttribute("method") || "POST").toUpperCase(),
              headers: {
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                Accept: "application/json",
                "X-SHYNLI-ADMIN-AJAX": "1",
              },
              body: body.toString(),
              credentials: "same-origin",
            });

            let payload = null;
            try {
              payload = await response.json();
            } catch (error) {
              void error;
            }

            const smsPayload = payload && payload.sms && typeof payload.sms === "object" ? payload.sms : null;
            if (smsPayload) {
              applyAdminGhlSmsPayload(form, smsPayload);
            }

            if (!response.ok || !payload || payload.ok !== true) {
              if (!smsPayload) {
                applyAdminGhlSmsPayload(form, {
                  feedbackState: "error",
                  feedbackMessage: adminText("Не удалось отправить SMS. Проверьте соединение и попробуйте ещё раз.", "Could not send the text. Check your connection and try again."),
                  draft: form.querySelector('textarea[name="message"]') instanceof HTMLTextAreaElement
                    ? form.querySelector('textarea[name="message"]').value
                    : "",
                });
              }
              return;
            }
          } catch (error) {
            applyAdminGhlSmsPayload(form, {
              feedbackState: "error",
              feedbackMessage: adminText("Не удалось отправить SMS. Проверьте соединение и попробуйте ещё раз.", "Could not send the text. Check your connection and try again."),
              draft: form.querySelector('textarea[name="message"]') instanceof HTMLTextAreaElement
                ? form.querySelector('textarea[name="message"]').value
                : "",
            });
          } finally {
            if (submitter instanceof HTMLButtonElement) {
              submitter.disabled = false;
              submitter.textContent = idleLabel || adminText("Отправить SMS", "Send text");
            } else if (submitter instanceof HTMLInputElement) {
              submitter.disabled = false;
              submitter.value = idleLabel || adminText("Отправить SMS", "Send text");
            }
          }
        });`;

module.exports = {
  ADMIN_SHARED_ASYNC_FORMS_SCRIPT,
};
