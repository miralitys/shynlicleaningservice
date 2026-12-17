# Personal Admin Interface Language

Add My Settings under the admin navigation for signed-in personal accounts. A user can select Russian or English for their own interface. Store the choice on the account, with Russian as the default for existing accounts, so the same choice is used after login and on other devices. The legacy shared administrator login has no personal account and keeps its current Russian interface.

An account preference was chosen over a browser preference so that separate accounts on the same computer do not inherit one another's choices. Self-service settings are separate from staff management permissions.

Localize system-provided admin interface text at the rendering boundary, using the current request's account language. Preserve the Russian copy, stored statuses, customer and employee data, external notifications, business rules, and the cleaner and public sites. A browser translation of the whole DOM would also affect customer data and so is not used.

Develop and verify locally. No production migration, writes, or deploy in this task.
