"use strict";

const ADMIN_SHARED_DIALOG_LOGOUT_SCRIPT = `        const dialogSelector = "dialog.admin-dialog";
        const confirmDialog = document.getElementById("admin-confirm-dialog");
        const confirmTitle = document.getElementById("admin-confirm-title");
        const confirmCopy = document.getElementById("admin-confirm-copy");
        const saveConfirmDialog = document.getElementById("admin-save-confirm-dialog");
        const saveConfirmTitle = document.getElementById("admin-save-confirm-title");
        const saveConfirmCopy = document.getElementById("admin-save-confirm-copy");
        const saveConfirmCancel = saveConfirmDialog
          ? saveConfirmDialog.querySelector("[data-admin-save-confirm-cancel]")
          : null;
        const saveConfirmAccept = saveConfirmDialog
          ? saveConfirmDialog.querySelector("[data-admin-save-confirm-accept]")
          : null;
        const reminderConfirmSkip = saveConfirmDialog
          ? saveConfirmDialog.querySelector("[data-admin-reminder-confirm-skip]")
          : null;
        const adminDialogLoadPromises = new Map();
        let pendingConfirmForm = null;
        let pendingSaveConfirmSubmission = null;
        let pendingSaveConfirmActionResolve = null;

        function syncAdminOrderCancelScope(statusSelect) {
          if (!(statusSelect instanceof HTMLSelectElement)) return;
          const form = statusSelect.form;
          const field = form ? form.querySelector("[data-admin-order-cancel-scope]") : null;
          if (!(field instanceof HTMLElement)) return;
          field.hidden = statusSelect.value !== "canceled";
        }

        function syncAdminRecurringEditScope(scopeSelect) {
          if (!(scopeSelect instanceof HTMLSelectElement)) return;
          const dialog = scopeSelect.closest(dialogSelector);
          if (!(dialog instanceof HTMLElement)) return;
          dialog.querySelectorAll("[data-admin-recurring-edit-scope-mirror]").forEach((field) => {
            if (field instanceof HTMLInputElement) field.value = scopeSelect.value;
          });
        }

        function getAdminSaveConfirmSubmitter(form, submitter) {
          if (!(form instanceof HTMLFormElement)) return null;
          if (
            (submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement) &&
            submitter.form === form
          ) {
            return submitter;
          }
          if (form.id) {
            const externalSubmitter = document.querySelector(
              'button[form="' + form.id + '"][type="submit"], input[form="' + form.id + '"][type="submit"]'
            );
            if (
              (externalSubmitter instanceof HTMLButtonElement || externalSubmitter instanceof HTMLInputElement) &&
              externalSubmitter.form === form
            ) {
              return externalSubmitter;
            }
          }
          const localSubmitter = form.querySelector('button[type="submit"], input[type="submit"]');
          return localSubmitter instanceof HTMLButtonElement || localSubmitter instanceof HTMLInputElement
            ? localSubmitter
            : null;
        }

        function submitAdminSaveConfirmedForm() {
          const pendingSubmission = pendingSaveConfirmSubmission;
          pendingSaveConfirmSubmission = null;
          if (!pendingSubmission || !(pendingSubmission.form instanceof HTMLFormElement)) return;
          const form = pendingSubmission.form;
          const submitter = getAdminSaveConfirmSubmitter(form, pendingSubmission.submitter);
          form.setAttribute("data-admin-save-confirm-approved", "true");
          if (typeof form.requestSubmit === "function") {
            if (submitter) {
              form.requestSubmit(submitter);
            } else {
              form.requestSubmit();
            }
          } else {
            HTMLFormElement.prototype.submit.call(form);
          }
        }

        function setUpdatedReminderAction(form, action) {
          if (!(form instanceof HTMLFormElement)) return;
          let field = form.elements.namedItem("updatedReminderAction");
          if (!(field instanceof HTMLInputElement)) {
            field = document.createElement("input");
            field.type = "hidden";
            field.name = "updatedReminderAction";
            form.appendChild(field);
          }
          field.value = action === "send" ? "send" : "skip";
        }

        function setRecurringCommentScope(form, scope) {
          if (!(form instanceof HTMLFormElement)) return;
          let field = form.elements.namedItem("commentEditScope");
          if (!(field instanceof HTMLInputElement)) {
            field = document.createElement("input");
            field.type = "hidden";
            field.name = "commentEditScope";
            form.appendChild(field);
          }
          field.value = scope === "future" ? "future" : "current";
        }

        function setRecurringEditScope(form, scope) {
          if (!(form instanceof HTMLFormElement)) return;
          let field = form.elements.namedItem("recurringEditScope");
          if (!(field instanceof HTMLInputElement)) {
            field = document.createElement("input");
            field.type = "hidden";
            field.name = "recurringEditScope";
            form.appendChild(field);
          }
          field.value = scope === "future" ? "future" : "current";
        }

        function getFieldCurrentValues(form, name) {
          if (!(form instanceof HTMLFormElement)) return [];
          return Array.from(form.elements)
            .filter((field) => field && field.name === name)
            .map((field) => {
              if (field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio")) {
                return field.checked ? field.value : "";
              }
              return typeof field.value === "string" ? field.value : "";
            });
        }

        function getFieldInitialValues(form, name) {
          if (!(form instanceof HTMLFormElement)) return [];
          return Array.from(form.elements)
            .filter((field) => field && field.name === name)
            .map((field) => {
              if (field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio")) {
                return field.defaultChecked ? field.value : "";
              }
              if (field instanceof HTMLSelectElement) {
                const selected = Array.from(field.options).filter((option) => option.defaultSelected);
                return selected.length > 0 ? selected.map((option) => option.value).join("|") : field.options[0]?.value || "";
              }
              return typeof field.defaultValue === "string" ? field.defaultValue : "";
            });
        }

        function hasReminderSensitiveChanges(form) {
          if (!(form instanceof HTMLFormElement)) return false;
          const names = String(form.getAttribute("data-admin-reminder-fields") || "")
            .split(",")
            .map((name) => name.trim())
            .filter(Boolean);
          return names.some((name) =>
            JSON.stringify(getFieldCurrentValues(form, name)) !==
            JSON.stringify(getFieldInitialValues(form, name))
          );
        }

        function shouldConfirmUpdatedReminder(form, submitter) {
          if (!(form instanceof HTMLFormElement)) return false;
          if (form.getAttribute("data-admin-reminder-confirm") !== "true") return false;
          if (hasReminderSensitiveChanges(form)) return true;
          const quoteFormId = submitter instanceof HTMLElement
            ? submitter.getAttribute("data-admin-order-quote-form") || ""
            : "";
          const quoteForm = quoteFormId ? document.getElementById(quoteFormId) : null;
          const quotePanel = quoteForm instanceof HTMLFormElement
            ? quoteForm.closest("[data-admin-toggle-panel]")
            : null;
          return Boolean(
            quoteForm instanceof HTMLFormElement &&
            quoteForm.getAttribute("data-admin-reminder-confirm") === "true" &&
            quotePanel &&
            !quotePanel.hidden &&
            hasReminderSensitiveChanges(quoteForm)
          );
        }

        function shouldConfirmRecurringComment(form, submitter) {
          if (!(form instanceof HTMLFormElement)) return false;
          let quoteForm = form;
          const quoteFormId = submitter instanceof HTMLElement
            ? submitter.getAttribute("data-admin-order-quote-form") || ""
            : "";
          if (quoteFormId) {
            const linkedQuoteForm = document.getElementById(quoteFormId);
            const quotePanel = linkedQuoteForm instanceof HTMLFormElement
              ? linkedQuoteForm.closest("[data-admin-toggle-panel]")
              : null;
            if (!(linkedQuoteForm instanceof HTMLFormElement) || !quotePanel || quotePanel.hidden) return false;
            quoteForm = linkedQuoteForm;
          }
          if (quoteForm.getAttribute("data-admin-recurring-comment-confirm") !== "true") return false;
          return getFieldCurrentValues(quoteForm, "quoteAdditionalDetails").length > 0;
        }

        function shouldConfirmRecurringEdit(form) {
          return Boolean(
            form instanceof HTMLFormElement &&
            (form.getAttribute("data-admin-recurring-edit-confirm") === "true" ||
              (form.getAttribute("data-admin-recurring-schedule-confirm") === "true" &&
                ["scheduleDate", "scheduleTime"].some(name =>
                  JSON.stringify(getFieldCurrentValues(form, name)) !== JSON.stringify(getFieldInitialValues(form, name)))))
          );
        }

        function setSaveConfirmMode(mode) {
          const reminderMode = mode === "reminder";
          const recurringCommentMode = mode === "recurring-comment";
          const recurringEditMode = mode === "recurring-edit";
          if (saveConfirmTitle) {
            saveConfirmTitle.textContent = recurringCommentMode
              ? adminText("К каким уборкам применить комментарий?", "Which visits should use this comment?")
              : recurringEditMode
                ? adminText("К каким уборкам применить изменения?", "Which visits should these changes apply to?")
              : reminderMode
                ? "An automatic reminder for this appointment has already been sent."
                : adminText("Сохранить?", "Save changes?");
          }
          if (saveConfirmCopy) {
            saveConfirmCopy.textContent = recurringCommentMode
              ? adminText("Выберите, сохранить его только для этой уборки или также для всех последующих уборок серии.", "Choose whether to save the comment for this visit only or for this and all future visits.")
              : recurringEditMode
                ? adminText("Выберите, изменить только эту уборку или также все последующие уборки серии.", "Choose whether to change this visit only or this and all future visits.")
              : reminderMode
                ? "Would you like to send an updated reminder to the client?"
                : adminText("Изменения сохранятся только после подтверждения.", "Your changes will be saved after you confirm.");
          }
          if (saveConfirmCancel instanceof HTMLElement) saveConfirmCancel.hidden = reminderMode || recurringCommentMode || recurringEditMode;
          if (reminderConfirmSkip instanceof HTMLElement) {
            reminderConfirmSkip.hidden = !reminderMode && !recurringCommentMode && !recurringEditMode;
            reminderConfirmSkip.textContent = recurringCommentMode || recurringEditMode ? adminText("Только для этой уборки", "This visit only") : "Don’t send";
          }
          if (saveConfirmAccept instanceof HTMLElement) {
            saveConfirmAccept.textContent = recurringCommentMode || recurringEditMode
              ? adminText("Для этой и всех следующих", "This and all future visits")
              : reminderMode
                ? "Send updated reminder"
                : adminText("Сохранить", "Save");
          }
          if (saveConfirmDialog) {
            saveConfirmDialog.setAttribute(
              "data-admin-save-confirm-mode",
              recurringCommentMode ? "recurring-comment" : recurringEditMode ? "recurring-edit" : reminderMode ? "reminder" : "save"
            );
          }
        }

        window.__adminConfirmSaveAction = function confirmAdminSaveAction() {
          return new Promise((resolve) => {
            if (pendingSaveConfirmActionResolve || pendingSaveConfirmSubmission) {
              resolve(false);
              return;
            }

            if (!saveConfirmDialog) {
              resolve(window.confirm(adminText("Сохранить?", "Save changes?")));
              return;
            }

            pendingSaveConfirmActionResolve = resolve;
            openDialog(saveConfirmDialog);
          });
        };

        document.addEventListener("submit", (event) => {
          const form = event.target;
          if (!(form instanceof HTMLFormElement)) return;
          const completionStatus = form.getAttribute("data-admin-completion-status");
          if (completionStatus !== null && completionStatus !== "completed" && form.elements.namedItem("orderStatus")?.value === "completed") {
            const paymentStatus = form.elements.namedItem("paymentStatus")?.value || form.getAttribute("data-admin-completion-payment");
            if (paymentStatus !== "paid" && !window.confirm(adminText("Оплата не проставлена. Точно завершить?", "This order is not marked paid. Complete it anyway?"))) {
              event.preventDefault();
              event.stopImmediatePropagation();
            }
            return;
          }
          if (form.getAttribute("data-admin-save-confirm") !== "true") return;
          if (form.getAttribute("data-admin-save-confirm-approved") === "true") {
            form.removeAttribute("data-admin-save-confirm-approved");
            return;
          }

          event.preventDefault();
          event.stopImmediatePropagation();
          if (pendingSaveConfirmActionResolve) {
            pendingSaveConfirmActionResolve(false);
            pendingSaveConfirmActionResolve = null;
          }
          pendingSaveConfirmSubmission = {
            form,
            submitter: event.submitter || null,
          };

          if (saveConfirmDialog) {
            const submitter = event.submitter || null;
            setSaveConfirmMode(
              shouldConfirmRecurringComment(form, submitter)
                ? "recurring-comment"
                : shouldConfirmRecurringEdit(form)
                  ? "recurring-edit"
                : shouldConfirmUpdatedReminder(form, submitter)
                  ? "reminder"
                  : "save"
            );
            openDialog(saveConfirmDialog);
            return;
          }

          if (window.confirm(adminText("Сохранить?", "Save changes?"))) {
            submitAdminSaveConfirmedForm();
          } else {
            pendingSaveConfirmSubmission = null;
          }
        }, true);

        function setLogoutPending(form, pending) {
          if (!(form instanceof HTMLFormElement)) return;
          form.setAttribute("data-admin-logout-pending", pending ? "true" : "false");
          const submitter = form.querySelector("[data-admin-logout-trigger], button[type='submit'], input[type='submit']");
          if (submitter instanceof HTMLButtonElement) {
            submitter.disabled = pending;
            submitter.setAttribute("aria-busy", pending ? "true" : "false");
          } else if (submitter instanceof HTMLInputElement) {
            submitter.disabled = pending;
            submitter.setAttribute("aria-busy", pending ? "true" : "false");
          }
        }

        async function submitLogoutForm(form) {
          if (!(form instanceof HTMLFormElement)) return;
          if (form.getAttribute("data-admin-logout-pending") === "true") return;

          const action = form.getAttribute("action") || window.location.href;
          const method = String(form.getAttribute("method") || "POST").toUpperCase();
          const isBodylessMethod = method === "GET" || method === "HEAD";
          const requestBody = isBodylessMethod
            ? undefined
            : new URLSearchParams(new FormData(form)).toString();

          setLogoutPending(form, true);

          try {
            const response = await window.fetch(action, {
              method,
              headers: isBodylessMethod
                ? {
                    Accept: "text/html,application/xhtml+xml",
                  }
                : {
                    "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                    Accept: "text/html,application/xhtml+xml",
                  },
              body: requestBody,
              credentials: "same-origin",
              redirect: "follow",
            });

            if (response.redirected || response.ok) {
              window.location.assign(response.url || action);
              return;
            }
          } catch (error) {
            void error;
          }

          setLogoutPending(form, false);
          HTMLFormElement.prototype.submit.call(form);
        }`;

const ADMIN_SHARED_DIALOG_STATE_SCRIPT = `        function updateDialogState() {
          const hasOpenDialog = Array.from(document.querySelectorAll(dialogSelector)).some((dialog) => dialog.hasAttribute("open"));
          document.documentElement.classList.toggle("admin-dialog-open", hasOpenDialog);
          document.body.classList.toggle("admin-dialog-open", hasOpenDialog);
        }

        function getDialogScrollContainer(dialog, target) {
          if (!(dialog instanceof HTMLElement) || !(target instanceof HTMLElement)) return dialog;
          let node = target.parentElement;
          while (node && node !== dialog) {
            const style = window.getComputedStyle(node);
            const overflowY = style ? style.overflowY : "";
            if (
              (overflowY === "auto" || overflowY === "scroll") &&
              node.scrollHeight > node.clientHeight + 8
            ) {
              return node;
            }
            node = node.parentElement;
          }
          return dialog;
        }

        function scrollDialogToTarget(dialog, focusSelector) {
          if (!(dialog instanceof HTMLElement) || !focusSelector) return;
          const target = dialog.querySelector(focusSelector);
          if (!(target instanceof HTMLElement)) return;
          const scrollContainer = getDialogScrollContainer(dialog, target);
          if (!(scrollContainer instanceof HTMLElement)) return;

          const containerRect = scrollContainer.getBoundingClientRect();
          const targetRect = target.getBoundingClientRect();
          const nextScrollTop =
            targetRect.top - containerRect.top + scrollContainer.scrollTop - 16;

          if (typeof scrollContainer.scrollTo === "function") {
            scrollContainer.scrollTo({
              top: Math.max(0, nextScrollTop),
              left: 0,
              behavior: "auto",
            });
          } else {
            scrollContainer.scrollTop = Math.max(0, nextScrollTop);
          }
        }

        function scheduleDialogTargetScroll(dialog, focusSelector) {
          if (!(dialog instanceof HTMLElement) || !focusSelector) return;
          const attemptScroll = (attempt) => {
            window.requestAnimationFrame(() => {
              scrollDialogToTarget(dialog, focusSelector);
              if (attempt < 3) {
                window.setTimeout(() => attemptScroll(attempt + 1), attempt === 0 ? 120 : 220);
              }
            });
          };
          attemptScroll(0);
        }

        function serializeDialogFormState(dialog) {
          if (!(dialog instanceof HTMLElement)) return "";
          return Array.from(dialog.querySelectorAll("input, select, textarea"))
            .map((field, index) => {
              if (!(field instanceof HTMLInputElement) && !(field instanceof HTMLSelectElement) && !(field instanceof HTMLTextAreaElement)) return "";
              const tagName = field.tagName.toLowerCase();
              const type = field instanceof HTMLInputElement ? String(field.type || "").toLowerCase() : tagName;
              if (type === "button" || type === "submit" || type === "reset") return "";
              const key = field.getAttribute("name") || field.id || String(index);
              const value =
                field instanceof HTMLInputElement && (type === "checkbox" || type === "radio")
                  ? (field.checked ? "checked" : "unchecked")
                  : String(field.value || "");
              return [tagName, type, key, value].join("\\u001f");
            })
            .filter(Boolean)
            .join("\\u001e");
        }

        function hasDialogDirtyCloseGuard(dialog) {
          return Boolean(
            dialog instanceof HTMLElement &&
            dialog.getAttribute("data-admin-dialog-dirty-confirm") === "true"
          );
        }

        function captureDialogCleanState(dialog) {
          if (!hasDialogDirtyCloseGuard(dialog)) return;
          dialog.setAttribute("data-admin-dialog-clean-state", serializeDialogFormState(dialog));
        }

        function isDialogCloseGuardDirty(dialog) {
          if (!hasDialogDirtyCloseGuard(dialog)) return false;
          const cleanState = dialog.getAttribute("data-admin-dialog-clean-state");
          if (cleanState === null) {
            captureDialogCleanState(dialog);
            return false;
          }
          return serializeDialogFormState(dialog) !== cleanState;
        }

        function canCloseDialog(dialog, options) {
          if (!isDialogCloseGuardDirty(dialog)) return true;
          if (options && options.skipDirtyConfirm) return true;
          const message =
            dialog.getAttribute("data-admin-dialog-dirty-message") ||
            adminText("В форме есть несохранённые данные. Закрыть окно и сбросить их?", "There are unsaved changes. Close and discard them?");
          return window.confirm(message);
        }

        function renderAdminMessageReadBadgeHtml() {
          return '<span class="admin-badge admin-badge-muted">' + adminText("Прочитано", "Read") + '</span>';
        }

        function updateAdminMessageUnreadSummary(delta) {
          const numericDelta = Number.parseInt(String(delta || 0), 10) || 0;
          if (numericDelta <= 0) return;
          document.querySelectorAll("[data-admin-message-summary-unread]").forEach((summaryNode) => {
            if (!(summaryNode instanceof HTMLElement)) return;
            const currentValue = Number.parseInt(summaryNode.textContent || "0", 10) || 0;
            summaryNode.textContent = String(Math.max(0, currentValue - numericDelta));
          });
        }

        function ensureAdminUnreadListEmptyState() {
          document.querySelectorAll('[data-admin-message-list="unread"]').forEach((listRoot) => {
            if (!(listRoot instanceof HTMLElement)) return;
            const tbody = listRoot.querySelector("tbody");
            if (!(tbody instanceof HTMLElement)) return;
            if (tbody.querySelectorAll("tr").length > 0) return;
            const emptyState = document.createElement("div");
            emptyState.className = "admin-empty-state";
            emptyState.setAttribute("data-admin-message-empty-state", "true");
            emptyState.textContent = adminText("Сообщений в этом списке пока нет.", "No messages in this list yet.");
            listRoot.replaceWith(emptyState);
          });
        }

        function updateAdminMessageDialogRowsRead(dialogKey, changedCount) {
          const normalizedDialogKey = typeof dialogKey === "string" ? dialogKey : "";
          if (!normalizedDialogKey) return;
          const numericChangedCount = Math.max(0, Number.parseInt(String(changedCount || 0), 10) || 0);
          let removedUnreadRows = 0;

          document.querySelectorAll("[data-admin-message-dialog-key]").forEach((row) => {
            if (!(row instanceof HTMLElement)) return;
            if (row.getAttribute("data-admin-message-dialog-key") !== normalizedDialogKey) return;

            const unreadCount = Math.max(
              0,
              Number.parseInt(row.getAttribute("data-admin-message-unread-count") || "0", 10) || 0
            );
            row.setAttribute("data-admin-message-status", "read");
            row.setAttribute("data-admin-message-unread-count", "0");
            row.setAttribute("data-admin-message-refs", "[]");
            row.removeAttribute("data-admin-message-read-pending");
            row.classList.remove("admin-message-row-new");

            const statusCell = row.querySelector("[data-admin-message-status-cell]");
            if (statusCell instanceof HTMLElement) {
              statusCell.innerHTML = "";
            }

            if ((row.getAttribute("data-admin-message-list-kind") || "").toLowerCase() === "unread") {
              row.remove();
              removedUnreadRows += numericChangedCount || unreadCount;
            }
          });

          if (removedUnreadRows > 0) {
            updateAdminMessageUnreadSummary(removedUnreadRows);
            ensureAdminUnreadListEmptyState();
          }
        }

        function updateAdminMessageRowsRead(entryId, messageKey) {
          const normalizedEntryId = typeof entryId === "string" ? entryId : "";
          const normalizedMessageKey = typeof messageKey === "string" ? messageKey : "";
          if (!normalizedEntryId || !normalizedMessageKey) return;

          let removedUnreadRows = 0;
          document.querySelectorAll("[data-admin-message-key]").forEach((row) => {
            if (!(row instanceof HTMLElement)) return;
            if (
              row.getAttribute("data-admin-message-entry-id") !== normalizedEntryId ||
              row.getAttribute("data-admin-message-key") !== normalizedMessageKey
            ) {
              return;
            }

            row.setAttribute("data-admin-message-status", "read");
            row.removeAttribute("data-admin-message-read-pending");
            row.classList.remove("admin-message-row-new");

            const statusCell = row.querySelector("[data-admin-message-status-cell]");
            if (statusCell instanceof HTMLElement) {
              statusCell.innerHTML = renderAdminMessageReadBadgeHtml();
            }

            if ((row.getAttribute("data-admin-message-list-kind") || "").toLowerCase() === "unread") {
              row.remove();
              removedUnreadRows += 1;
            }
          });

          if (removedUnreadRows > 0) {
            updateAdminMessageUnreadSummary(removedUnreadRows);
            ensureAdminUnreadListEmptyState();
          }
        }

        async function markAdminMessageRowRead(row) {
          if (!(row instanceof HTMLElement)) return;
          if ((row.getAttribute("data-admin-message-status") || "").toLowerCase() !== "new") return;
          if (row.getAttribute("data-admin-message-read-pending") === "true") return;

          const entryId = row.getAttribute("data-admin-message-entry-id") || "";
          const messageKey = row.getAttribute("data-admin-message-key") || "";
          const messageRefs = row.getAttribute("data-admin-message-refs") || "";
          const dialogKey = row.getAttribute("data-admin-message-dialog-key") || "";
          if ((!entryId || !messageKey) && !messageRefs) return;

          row.setAttribute("data-admin-message-read-pending", "true");

          try {
            const response = await window.fetch(window.location.pathname + window.location.search, {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                Accept: "application/json",
                "X-SHYNLI-ADMIN-AJAX": "1",
              },
              body: new URLSearchParams({
                action: "mark-message-read",
                entryId,
                messageKey,
                messageRefs,
              }).toString(),
              credentials: "same-origin",
            });

            let payload = null;
            try {
              payload = await response.json();
            } catch (error) {
              void error;
            }

            if (!response.ok || !payload || payload.ok !== true) {
              row.removeAttribute("data-admin-message-read-pending");
              return;
            }

            if (dialogKey) {
              updateAdminMessageDialogRowsRead(dialogKey, payload.changedCount || row.getAttribute("data-admin-message-unread-count") || 0);
            } else {
              updateAdminMessageRowsRead(entryId, messageKey);
            }
          } catch (error) {
            void error;
            row.removeAttribute("data-admin-message-read-pending");
          }
        }

        function openDialog(dialog, options) {
          if (!dialog) return;
          if (typeof dialog.showModal === "function") {
            // Promote the server-rendered, no-JavaScript fallback to a modal.
            if (dialog.open && dialog.getAttribute("data-admin-dialog-server-open") === "true") {
              dialog.close();
              dialog.removeAttribute("data-admin-dialog-server-open");
            }
            if (!dialog.open) dialog.showModal();
          } else {
            dialog.setAttribute("open", "open");
          }
          captureDialogCleanState(dialog);
          updateDialogState();
          loadAdminGhlSmsHistoryWithin(dialog, { force: true });
          startAdminGhlSmsHistoryPollingWithin(dialog);
          const focusSelector =
            options && typeof options.focusSelector === "string" ? options.focusSelector.trim() : "";
          if (focusSelector) {
            scheduleDialogTargetScroll(dialog, focusSelector);
          }
        }

        function bindAdminDialog(dialog) {
          if (!(dialog instanceof HTMLElement)) return;
          if (dialog.getAttribute("data-admin-dialog-runtime-bound") === "true") return;
          dialog.setAttribute("data-admin-dialog-runtime-bound", "true");
          dialog.addEventListener("close", updateDialogState);
          dialog.addEventListener("cancel", (event) => {
            if (hasDialogDirtyCloseGuard(dialog)) {
              event.preventDefault();
              closeDialog(dialog);
              return;
            }
            if (dialog.getAttribute("data-admin-dialog-return-url")) {
              event.preventDefault();
              closeDialog(dialog);
              return;
            }
            setTimeout(updateDialogState, 0);
          });
        }

        function initializeAdminDialogContent(dialog) {
          if (!(dialog instanceof HTMLElement)) return;
          bindAdminDialog(dialog);
          syncAdminPhoneInputs(dialog);
          if (typeof window.__adminBindAddressAutocomplete === "function") {
            window.__adminBindAddressAutocomplete(dialog);
          }
          if (typeof window.__adminBindQuoteOpsDialogContent === "function") {
            window.__adminBindQuoteOpsDialogContent(dialog);
          }
          if (typeof window.__adminBindManualOrderDialogContent === "function") {
            window.__adminBindManualOrderDialogContent(dialog);
          }
          dialog.querySelectorAll("[data-admin-order-status-select]").forEach((statusSelect) => {
            syncAdminOrderCancelScope(statusSelect);
          });
          dialog.querySelectorAll("[data-admin-toggle-target]").forEach((trigger) => {
            const targetId = trigger.getAttribute("data-admin-toggle-target");
            const panel = targetId ? document.getElementById(targetId) : null;
            setToggleTriggerState(trigger, panel ? !panel.hidden : false);
          });
        }

        async function loadAdminDialogForTrigger(trigger) {
          if (!(trigger instanceof HTMLElement)) return null;
          const dialogId = trigger.getAttribute("data-admin-dialog-open") || "";
          if (!dialogId) return null;
          const existingDialog = document.getElementById(dialogId);
          if (existingDialog) return existingDialog;

          const fragmentUrl = trigger.getAttribute("data-admin-dialog-url") || "";
          if (!fragmentUrl) return null;
          if (adminDialogLoadPromises.has(dialogId)) {
            return adminDialogLoadPromises.get(dialogId);
          }

          const loadPromise = (async () => {
            trigger.setAttribute("aria-busy", "true");
            trigger.classList.add("admin-dialog-trigger-loading");
            const response = await window.fetch(fragmentUrl, {
              method: "GET",
              headers: { Accept: "text/html" },
              credentials: "same-origin",
            });
            if (!response.ok) throw new Error("dialog-load-failed");
            const markup = await response.text();
            const template = document.createElement("template");
            template.innerHTML = markup.trim();
            const loadedDialog = Array.from(template.content.querySelectorAll("dialog")).find(
              (dialog) => dialog.id === dialogId
            );
            if (!(loadedDialog instanceof HTMLElement)) throw new Error("dialog-missing");
            const host = (dialogId === "admin-manual-order-create-dialog" &&
              document.querySelector("[data-admin-manual-order-dialog-host]")) ||
              (dialogId === "admin-quote-create-task-dialog" &&
              document.querySelector("[data-admin-create-task-dialog-host]")) ||
              document.querySelector("[data-admin-dialog-host]") ||
              document.querySelector("[data-admin-order-dialog-host]") ||
              document.body;
            if (
              host.hasAttribute &&
              (host.hasAttribute("data-admin-dialog-host") || host.hasAttribute("data-admin-order-dialog-host"))
            ) {
              host.replaceChildren(template.content);
            } else {
              host.appendChild(template.content);
            }
            const insertedDialog = document.getElementById(dialogId);
            initializeAdminDialogContent(insertedDialog);
            return insertedDialog;
          })();
          adminDialogLoadPromises.set(dialogId, loadPromise);

          try {
            return await loadPromise;
          } finally {
            adminDialogLoadPromises.delete(dialogId);
            trigger.removeAttribute("aria-busy");
            trigger.classList.remove("admin-dialog-trigger-loading");
          }
        }

        async function openAdminDialogFromTrigger(trigger) {
          try {
            const dialog = await loadAdminDialogForTrigger(trigger);
            if (!dialog) return;
            openDialog(dialog, {
              focusSelector: trigger.getAttribute("data-admin-dialog-focus") || "",
            });
          } catch (error) {
            void error;
            const fallbackUrl = trigger.getAttribute("data-admin-dialog-fallback-url") || "";
            if (fallbackUrl) window.location.assign(fallbackUrl);
          }
        }

        function setToggleTriggerState(trigger, expanded) {
          if (!trigger) return;
          const openLabel = trigger.getAttribute("data-admin-toggle-label-open") || adminText("Скрыть", "Hide");
          const closedLabel = trigger.getAttribute("data-admin-toggle-label-closed") || adminText("Открыть", "Open");
          const label = expanded ? openLabel : closedLabel;
          trigger.setAttribute("aria-expanded", expanded ? "true" : "false");
          if (trigger.hasAttribute("data-admin-toggle-icon")) {
            trigger.setAttribute("aria-label", label);
            trigger.setAttribute("title", label);
            const srOnlyLabel = trigger.querySelector(".admin-sr-only");
            if (srOnlyLabel) srOnlyLabel.textContent = label;
            return;
          }
          trigger.textContent = label;
        }

        function setToggleStateByTarget(targetId, expanded) {
          if (!targetId) return;
          document.querySelectorAll("[data-admin-toggle-target]").forEach((trigger) => {
            if (trigger.getAttribute("data-admin-toggle-target") === targetId) {
              setToggleTriggerState(trigger, expanded);
            }
          });
          document.querySelectorAll("[data-admin-toggle-companion]").forEach((companion) => {
            if (companion.getAttribute("data-admin-toggle-companion") === targetId) {
              companion.hidden = !expanded;
            }
          });
        }

        function resetTogglePanels(scope) {
          if (!scope || typeof scope.querySelectorAll !== "function") return;
          scope.querySelectorAll("[data-admin-toggle-panel]").forEach((panel) => {
            panel.hidden = true;
            if (panel.id) {
              setToggleStateByTarget(panel.id, false);
            }
          });
        }

        function closeDialog(dialog, options) {
          if (!dialog) return;
          if (!canCloseDialog(dialog, options)) return;
          const returnUrl = dialog.getAttribute("data-admin-dialog-return-url");
          stopAdminGhlSmsHistoryPollingWithin(dialog);
          resetTogglePanels(dialog);
          resetOrderAmountEditors(dialog, { reset: true });
          resetOrderScheduleEditors(dialog, { reset: true });
          resetOrderPaymentEditors(dialog, { reset: true });
          resetOrderTeamEditors(dialog, { reset: true });
          if (typeof dialog.close === "function") {
            if (dialog.open) dialog.close();
          } else {
            dialog.removeAttribute("open");
          }
          if (hasDialogDirtyCloseGuard(dialog)) {
            dialog.removeAttribute("data-admin-dialog-clean-state");
          }
          updateDialogState();
          if (dialog === confirmDialog) {
            pendingConfirmForm = null;
            if (confirmTitle) confirmTitle.textContent = adminText("Точно удалить?", "Delete this item?");
            if (confirmCopy) {
              confirmCopy.textContent = "";
              confirmCopy.hidden = true;
            }
          }
          if (dialog === saveConfirmDialog) {
            pendingSaveConfirmSubmission = null;
            if (pendingSaveConfirmActionResolve) {
              pendingSaveConfirmActionResolve(false);
              pendingSaveConfirmActionResolve = null;
            }
            setSaveConfirmMode("save");
          }
          if (returnUrl) {
            const currentPath = window.location.pathname + window.location.search;
            if (returnUrl !== currentPath) {
              window.location.assign(returnUrl);
            }
          }
        }

        function clearAdminOrderQuoteMirrors(form) {
          if (!(form instanceof HTMLFormElement)) return;
          form.querySelectorAll("[data-admin-order-quote-mirror]").forEach((field) => field.remove());
        }

        function setAdminOrderReturnTo(form, value) {
          if (!(form instanceof HTMLFormElement)) return;
          const returnToField = form.elements.namedItem("returnTo");
          if (returnToField instanceof HTMLInputElement) {
            returnToField.value = value || returnToField.value;
          }
        }

        function mirrorAdminOrderQuoteFields(primarySaveTrigger) {
          if (!(primarySaveTrigger instanceof HTMLButtonElement)) return;
          const primaryForm = primarySaveTrigger.form;
          if (!(primaryForm instanceof HTMLFormElement)) return;

          clearAdminOrderQuoteMirrors(primaryForm);
          const listReturnTo = primarySaveTrigger.getAttribute("data-admin-order-list-return-to") || "";
          setAdminOrderReturnTo(primaryForm, listReturnTo);

          const quoteFormId = primarySaveTrigger.getAttribute("data-admin-order-quote-form") || "";
          const quoteForm = quoteFormId ? document.getElementById(quoteFormId) : null;
          const quotePanel = quoteForm instanceof HTMLFormElement
            ? quoteForm.closest("[data-admin-toggle-panel]")
            : null;
          if (!(quoteForm instanceof HTMLFormElement) || !quotePanel || quotePanel.hidden) return;

          for (const [name, value] of new FormData(quoteForm).entries()) {
            if (["action", "entryId", "returnTo", "recurringEditScope"].includes(name) || typeof value !== "string") continue;
            const mirrorField = document.createElement("input");
            mirrorField.type = "hidden";
            mirrorField.name = name;
            mirrorField.value = value;
            mirrorField.setAttribute("data-admin-order-quote-mirror", "true");
            primaryForm.appendChild(mirrorField);
          }

          const actionField = document.createElement("input");
          actionField.type = "hidden";
          actionField.name = "action";
          actionField.value = "update-order-with-quote-fields";
          actionField.setAttribute("data-admin-order-quote-mirror", "true");
          primaryForm.appendChild(actionField);
          setAdminOrderReturnTo(
            primaryForm,
            primarySaveTrigger.getAttribute("data-admin-order-detail-return-to") || listReturnTo
          );
        }

        document.addEventListener("submit", (event) => {
          const form = event.target;
          if (!(form instanceof HTMLFormElement)) return;
          if (form.getAttribute("data-admin-logout-form") === "true") {
            event.preventDefault();
            void submitLogoutForm(form);
            return;
          }
        });

        document.addEventListener("click", (event) => {
          const submitControl = event.target instanceof Element
            ? event.target.closest('button[type="submit"], input[type="submit"]')
            : null;
          const primaryOrderSave = submitControl instanceof HTMLButtonElement &&
            submitControl.hasAttribute("data-admin-order-primary-save")
              ? submitControl
              : null;
          if (primaryOrderSave) {
            mirrorAdminOrderQuoteFields(primaryOrderSave);
          } else if (submitControl && submitControl.form instanceof HTMLFormElement) {
            clearAdminOrderQuoteMirrors(submitControl.form);
          }

          const trigger = event.target instanceof Element
            ? event.target.closest("[data-admin-logout-trigger]")
            : null;
          if (trigger) {
            const form =
              trigger.closest("form[data-admin-logout-form='true']") ||
              trigger.closest("form.admin-logout-form");
            if (!(form instanceof HTMLFormElement)) return;
            event.preventDefault();
            void submitLogoutForm(form);
            return;
          }

          const confirmTrigger = event.target.closest("[data-admin-confirm]");
          if (confirmTrigger) {
            pendingConfirmForm = confirmTrigger.form || confirmTrigger.closest("form");
            if (!pendingConfirmForm || !confirmDialog) return;
            if (confirmTitle) {
              confirmTitle.textContent = confirmTrigger.getAttribute("data-admin-confirm-title") || adminText("Точно удалить?", "Delete this item?");
            }
            if (confirmCopy) {
              const message = confirmTrigger.getAttribute("data-admin-confirm-message") || "";
              confirmCopy.textContent = message;
              confirmCopy.hidden = !message;
            }
            openDialog(confirmDialog);
            return;
          }

          const confirmAccept = event.target.closest("[data-admin-confirm-accept]");
          if (confirmAccept) {
            const formToSubmit = pendingConfirmForm;
            if (!formToSubmit) {
              closeDialog(confirmDialog);
              return;
            }
            pendingConfirmForm = null;
            closeDialog(confirmDialog);
            if (typeof formToSubmit.requestSubmit === "function") {
              formToSubmit.requestSubmit();
            } else {
              formToSubmit.submit();
            }
            return;
          }

          const saveConfirmAccept = event.target.closest("[data-admin-save-confirm-accept]");
          if (saveConfirmAccept) {
            if (pendingSaveConfirmActionResolve) {
              const resolve = pendingSaveConfirmActionResolve;
              pendingSaveConfirmActionResolve = null;
              closeDialog(saveConfirmDialog);
              resolve(true);
              return;
            }
            if (
              saveConfirmDialog &&
              saveConfirmDialog.getAttribute("data-admin-save-confirm-mode") === "reminder" &&
              pendingSaveConfirmSubmission &&
              pendingSaveConfirmSubmission.form instanceof HTMLFormElement
            ) {
              setUpdatedReminderAction(pendingSaveConfirmSubmission.form, "send");
            }
            if (
              saveConfirmDialog &&
              saveConfirmDialog.getAttribute("data-admin-save-confirm-mode") === "recurring-comment" &&
              pendingSaveConfirmSubmission &&
              pendingSaveConfirmSubmission.form instanceof HTMLFormElement
            ) {
              setRecurringCommentScope(pendingSaveConfirmSubmission.form, "future");
            }
            if (
              saveConfirmDialog &&
              saveConfirmDialog.getAttribute("data-admin-save-confirm-mode") === "recurring-edit" &&
              pendingSaveConfirmSubmission &&
              pendingSaveConfirmSubmission.form instanceof HTMLFormElement
            ) {
              setRecurringEditScope(pendingSaveConfirmSubmission.form, "future");
            }
            submitAdminSaveConfirmedForm();
            closeDialog(saveConfirmDialog);
            setSaveConfirmMode("save");
            return;
          }

          const reminderSkip = event.target.closest("[data-admin-reminder-confirm-skip]");
          if (reminderSkip) {
            if (
              pendingSaveConfirmSubmission &&
              pendingSaveConfirmSubmission.form instanceof HTMLFormElement
            ) {
              if (
                saveConfirmDialog &&
                saveConfirmDialog.getAttribute("data-admin-save-confirm-mode") === "recurring-comment"
              ) {
                setRecurringCommentScope(pendingSaveConfirmSubmission.form, "current");
              } else if (
                saveConfirmDialog &&
                saveConfirmDialog.getAttribute("data-admin-save-confirm-mode") === "recurring-edit"
              ) {
                setRecurringEditScope(pendingSaveConfirmSubmission.form, "current");
              } else {
                setUpdatedReminderAction(pendingSaveConfirmSubmission.form, "skip");
              }
            }
            submitAdminSaveConfirmedForm();
            closeDialog(saveConfirmDialog);
            setSaveConfirmMode("save");
            return;
          }

          const toggleTrigger = event.target.closest("[data-admin-toggle-target]");
          if (toggleTrigger) {
            const targetId = toggleTrigger.getAttribute("data-admin-toggle-target");
            const panel = targetId ? document.getElementById(targetId) : null;
            if (!panel) return;
            const expanded = panel.hidden;
            panel.hidden = !expanded;
            setToggleStateByTarget(targetId, expanded);
            if (expanded) {
              const firstField = panel.querySelector("input, textarea, select");
              if (firstField && typeof firstField.focus === "function") {
                firstField.focus();
              }
            }
            return;
          }

          const openTrigger = event.target.closest("[data-admin-dialog-open]");
          if (openTrigger) {
            if (openTrigger.matches("a[href]")) {
              if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
            }
            if (openTrigger.hasAttribute("data-admin-dialog-row")) {
              const interactiveTarget = event.target.closest(
                "a, button, input, select, textarea, label, summary, form, [data-admin-dialog-ignore]"
              );
              if (interactiveTarget && interactiveTarget !== openTrigger) {
                return;
              }
            }
            void openAdminDialogFromTrigger(openTrigger);
            if (openTrigger.hasAttribute("data-admin-message-key")) {
              void markAdminMessageRowRead(openTrigger);
            }
            return;
          }

          const closeTrigger = event.target.closest("[data-admin-dialog-close]");
          if (closeTrigger) {
            const dialog = document.getElementById(closeTrigger.getAttribute("data-admin-dialog-close"));
            closeDialog(dialog);
            return;
          }

          const dialog = event.target.closest(dialogSelector);
          if (dialog && event.target === dialog) {
            closeDialog(dialog);
          }
        });

        document.addEventListener("keydown", (event) => {
          if ((event.key === "Enter" || event.key === " ") && event.target instanceof HTMLElement) {
            const rowOpenTrigger = event.target.closest("[data-admin-dialog-open][data-admin-dialog-row]");
            if (rowOpenTrigger && event.target === rowOpenTrigger) {
              event.preventDefault();
              void openAdminDialogFromTrigger(rowOpenTrigger);
              if (rowOpenTrigger.hasAttribute("data-admin-message-key")) {
                void markAdminMessageRowRead(rowOpenTrigger);
              }
              return;
            }
          }
          if (event.key !== "Escape") return;
          const openDialogs = Array.from(document.querySelectorAll(dialogSelector)).filter((dialog) => dialog.hasAttribute("open"));
          const lastDialog = openDialogs[openDialogs.length - 1] || null;
          if (lastDialog && typeof lastDialog.showModal !== "function") {
            event.preventDefault();
            closeDialog(lastDialog);
          }
        });

        document.addEventListener("change", (event) => {
          const statusSelect = event.target instanceof Element
            ? event.target.closest("[data-admin-order-status-select]")
            : null;
          if (statusSelect) syncAdminOrderCancelScope(statusSelect);
          const recurringScopeSelect = event.target instanceof Element
            ? event.target.closest("[data-admin-recurring-edit-scope]")
            : null;
          if (recurringScopeSelect) syncAdminRecurringEditScope(recurringScopeSelect);
        });

        document.querySelectorAll(dialogSelector).forEach((dialog) => bindAdminDialog(dialog));

        document.querySelectorAll(dialogSelector + '[data-admin-dialog-autopen="true"]').forEach((dialog) => {
          openDialog(dialog);
        });

        document.querySelectorAll("[data-admin-toggle-target]").forEach((trigger) => {
          const targetId = trigger.getAttribute("data-admin-toggle-target");
          const panel = targetId ? document.getElementById(targetId) : null;
          setToggleTriggerState(trigger, panel ? !panel.hidden : false);
        });

        document.querySelectorAll("[data-admin-order-status-select]").forEach(syncAdminOrderCancelScope);
        syncAdminPhoneInputs(document);

        updateDialogState();`;

module.exports = {
  ADMIN_SHARED_DIALOG_LOGOUT_SCRIPT,
  ADMIN_SHARED_DIALOG_STATE_SCRIPT,
};
