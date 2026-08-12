/**
 * ActiveCampaign integration.
 * Supports adding contacts to lists with tags and configurable subscription status.
 */

const AC_API_URL = process.env.ACTIVECAMPAIGN_API_URL;
const AC_API_KEY = process.env.ACTIVECAMPAIGN_API_KEY;

export interface ACSubscribeResult {
  success: boolean;
  contactId?: number;
  error?: string;
}

export type ACListStatus = "subscribed" | "unconfirmed" | "unsubscribed";

export interface ACContactOptions {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  orgName?: string;
  listId: number;
  status: ACListStatus;
  tags?: string[];
}

function getHeaders() {
  return {
    "Api-Token": AC_API_KEY!,
    "Content-Type": "application/json",
  };
}

/** Map friendly status strings to AC numeric status codes */
function statusCode(status: ACListStatus): number {
  switch (status) {
    case "subscribed":   return 1;
    case "unconfirmed":  return 0;
    case "unsubscribed": return 2;
  }
}

/**
 * Add or update a contact in ActiveCampaign, subscribe them to a list,
 * and apply the given tags.
 */
export async function addContactToList(opts: ACContactOptions): Promise<ACSubscribeResult> {
  if (!AC_API_URL || !AC_API_KEY) {
    console.error("[ActiveCampaign] Missing API_URL or API_KEY env vars");
    return { success: false, error: "ActiveCampaign not configured" };
  }

  const headers = getHeaders();

  try {
    // Step 1: Sync contact (create or update)
    const syncRes = await fetch(`${AC_API_URL}/api/3/contact/sync`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        contact: {
          email: opts.email,
          ...(opts.firstName ? { firstName: opts.firstName } : {}),
          ...(opts.lastName  ? { lastName:  opts.lastName  } : {}),
          ...(opts.phone     ? { phone:     opts.phone     } : {}),
        },
      }),
    });

    if (!syncRes.ok) {
      const body = await syncRes.text();
      console.error("[ActiveCampaign] Failed to sync contact:", body);
      return { success: false, error: `Contact sync failed: ${syncRes.status}` };
    }

    const syncData = await syncRes.json() as { contact: { id: string } };
    const contactId = parseInt(syncData.contact.id, 10);

    // Step 2: Update org name via field value if provided (best-effort)
    if (opts.orgName) {
      await fetch(`${AC_API_URL}/api/3/contacts/${contactId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          contact: { orgname: opts.orgName },
        }),
      }).catch(() => {}); // non-fatal
    }

    // Step 3: Subscribe to list with desired status
    const listRes = await fetch(`${AC_API_URL}/api/3/contactLists`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        contactList: {
          list: opts.listId,
          contact: contactId,
          status: statusCode(opts.status),
        },
      }),
    });

    if (!listRes.ok) {
      const body = await listRes.text();
      console.error("[ActiveCampaign] Failed to add contact to list:", body);
      return { success: false, error: `List subscription failed: ${listRes.status}` };
    }

    // Step 4: Apply tags (each tag is a separate API call — fire in parallel)
    if (opts.tags && opts.tags.length > 0) {
      await Promise.all(
        opts.tags.map(async (tagName) => {
          try {
            // First ensure the tag exists / get its ID
            const tagSearchRes = await fetch(
              `${AC_API_URL}/api/3/tags?search=${encodeURIComponent(tagName)}`,
              { headers }
            );
            let tagId: number | null = null;

            if (tagSearchRes.ok) {
              const tagData = await tagSearchRes.json() as { tags: Array<{ id: string; tag: string }> };
              const existing = tagData.tags.find((t) => t.tag === tagName);
              if (existing) {
                tagId = parseInt(existing.id, 10);
              }
            }

            // Create tag if it doesn't exist
            if (!tagId) {
              const createTagRes = await fetch(`${AC_API_URL}/api/3/tags`, {
                method: "POST",
                headers,
                body: JSON.stringify({ tag: { tag: tagName, tagType: "contact" } }),
              });
              if (createTagRes.ok) {
                const createData = await createTagRes.json() as { tag: { id: string } };
                tagId = parseInt(createData.tag.id, 10);
              }
            }

            // Apply tag to contact
            if (tagId) {
              await fetch(`${AC_API_URL}/api/3/contactTags`, {
                method: "POST",
                headers,
                body: JSON.stringify({ contactTag: { contact: contactId, tag: tagId } }),
              });
            }
          } catch (tagErr) {
            console.error(`[ActiveCampaign] Failed to apply tag "${tagName}":`, tagErr);
            // Non-fatal — continue with other tags
          }
        })
      );
    }

    console.log(
      `[ActiveCampaign] Contact ${opts.email} (id: ${contactId}) added to list ${opts.listId} ` +
      `with status "${opts.status}" and tags: ${(opts.tags ?? []).join(", ")}`
    );
    return { success: true, contactId };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[ActiveCampaign] Unexpected error:", message);
    return { success: false, error: message };
  }
}

/**
 * Convenience wrapper for newsletter subscriptions.
 * @deprecated Use addContactToList directly for full control.
 */
export async function subscribeToNewsletter(email: string, firstName?: string): Promise<ACSubscribeResult> {
  return addContactToList({
    email,
    firstName,
    listId: 3,
    status: "subscribed",
    tags: ["Uddannelse", "Tool: GEO-analyse", "GEO-analyse: Rapport sendt"],
  });
}

/**
 * Lightweight connectivity check — fetches account info to validate credentials.
 */
export async function checkActiveCampaignConnection(): Promise<{ ok: boolean; accountName?: string; error?: string }> {
  if (!AC_API_URL || !AC_API_KEY) {
    return { ok: false, error: "Missing env vars" };
  }

  try {
    const res = await fetch(`${AC_API_URL}/api/3/users/me`, {
      headers: { "Api-Token": AC_API_KEY },
    });

    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }

    const data = await res.json() as { user?: { username?: string } };
    return { ok: true, accountName: data.user?.username };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
