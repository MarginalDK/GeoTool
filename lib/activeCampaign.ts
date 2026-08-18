export type ContactStatus = "subscribed" | "unconfirmed";

type ActiveCampaignConfig = { baseUrl: string; apiKey: string; listId: number };

function getConfig(): ActiveCampaignConfig {
  const rawBaseUrl = process.env.ACTIVECAMPAIGN_API_URL?.trim();
  const apiKey = process.env.ACTIVECAMPAIGN_API_KEY;
  const listId = Number(process.env.ACTIVECAMPAIGN_LIST_ID);
  if (!rawBaseUrl || !apiKey) throw new Error("ActiveCampaign is not configured.");

  const candidate = /^https?:\/\//i.test(rawBaseUrl) ? rawBaseUrl : `https://${rawBaseUrl}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("ACTIVECAMPAIGN_API_URL must be a valid ActiveCampaign account URL.");
  }
  if (parsed.protocol !== "https:") throw new Error("ACTIVECAMPAIGN_API_URL must use HTTPS.");
  const baseUrl = parsed.origin.replace(/\/$/, "").replace(/\/api\/3$/i, "");

  if (!Number.isInteger(listId) || listId <= 0) throw new Error("ACTIVECAMPAIGN_LIST_ID must be a positive integer.");
  return { baseUrl, apiKey, listId };
}

function headers(apiKey: string) {
  return { "Api-Token": apiKey, "Content-Type": "application/json" };
}

function statusCode(status: ContactStatus): number {
  return status === "subscribed" ? 1 : 0;
}

async function responseText(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  return text.replace(/\s+/g, " ").trim().slice(0, 300);
}

function networkCause(error: unknown): string {
  if (!(error instanceof Error)) return "";
  const cause = error.cause as { code?: unknown } | undefined;
  return typeof cause?.code === "string" ? ` (${cause.code})` : "";
}

export async function addContactToActiveCampaign(input: {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  company?: string;
  tags: string[];
  status: ContactStatus;
}): Promise<void> {
  const config = getConfig();
  const apiHeaders = headers(config.apiKey);

  let syncResponse: Response;
  try {
    syncResponse = await fetch(`${config.baseUrl}/api/3/contact/sync`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({
        contact: {
          email: input.email,
          ...(input.firstName ? { firstName: input.firstName } : {}),
          ...(input.lastName ? { lastName: input.lastName } : {}),
          ...(input.phone ? { phone: input.phone } : {}),
        },
      }),
    });
  } catch (error) {
    throw new Error(`ActiveCampaign contact sync network request failed${networkCause(error)}.`);
  }
  if (!syncResponse.ok) throw new Error(`ActiveCampaign contact sync failed with HTTP ${syncResponse.status}: ${await responseText(syncResponse)}`);

  const syncData = await syncResponse.json() as { contact?: { id?: string } };
  const contactId = Number(syncData.contact?.id);
  if (!Number.isInteger(contactId) || contactId <= 0) throw new Error("ActiveCampaign did not return a contact identifier.");

  if (input.company) {
    const companyResponse = await fetch(`${config.baseUrl}/api/3/contacts/${contactId}`, {
      method: "PUT",
      headers: apiHeaders,
      body: JSON.stringify({ contact: { orgname: input.company } }),
    });
    if (!companyResponse.ok) console.warn("ActiveCampaign company update failed", { status: companyResponse.status, contactId });
  }

  const listResponse = await fetch(`${config.baseUrl}/api/3/contactLists`, {
    method: "POST",
    headers: apiHeaders,
    body: JSON.stringify({ contactList: { list: config.listId, contact: contactId, status: statusCode(input.status) } }),
  });
  if (!listResponse.ok && listResponse.status !== 422) throw new Error(`ActiveCampaign list subscription failed with HTTP ${listResponse.status}: ${await responseText(listResponse)}`);

  await Promise.all(input.tags.map(async tagName => {
    const searchResponse = await fetch(`${config.baseUrl}/api/3/tags?search=${encodeURIComponent(tagName)}`, { headers: apiHeaders });
    let tagId: number | undefined;
    if (searchResponse.ok) {
      const tagData = await searchResponse.json() as { tags?: Array<{ id?: string; tag?: string }> };
      tagId = Number(tagData.tags?.find(tag => tag.tag === tagName)?.id);
    }
    if (!Number.isInteger(tagId) || !tagId || tagId <= 0) {
      const createResponse = await fetch(`${config.baseUrl}/api/3/tags`, {
        method: "POST",
        headers: apiHeaders,
        body: JSON.stringify({ tag: { tag: tagName, tagType: "contact" } }),
      });
      if (!createResponse.ok) throw new Error(`ActiveCampaign tag creation failed with HTTP ${createResponse.status}: ${await responseText(createResponse)}`);
      const created = await createResponse.json() as { tag?: { id?: string } };
      tagId = Number(created.tag?.id);
    }
    if (!Number.isInteger(tagId) || !tagId || tagId <= 0) throw new Error(`ActiveCampaign did not return an identifier for tag ${tagName}.`);

    const attachResponse = await fetch(`${config.baseUrl}/api/3/contactTags`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({ contactTag: { contact: contactId, tag: tagId } }),
    });
    if (!attachResponse.ok && attachResponse.status !== 422) throw new Error(`ActiveCampaign tag assignment failed with HTTP ${attachResponse.status}: ${await responseText(attachResponse)}`);
  }));

  console.info("ActiveCampaign contact synchronized", { contactId, listId: config.listId, tagCount: input.tags.length });
}

export async function subscribeToNewsletter(input: { email: string; name?: string }): Promise<void> {
  const [firstName, ...rest] = (input.name ?? "").trim().split(/\s+/).filter(Boolean);
  await addContactToActiveCampaign({
    email: input.email,
    firstName: firstName || undefined,
    lastName: rest.join(" ") || undefined,
    tags: ["Nyhedsbrev", "Tool: GEO-analyse"],
    status: "subscribed",
  });
}
