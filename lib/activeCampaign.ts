export type ContactStatus = "subscribed" | "unconfirmed";

export async function addContactToActiveCampaign(input: {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  company?: string;
  tags: string[];
  status: ContactStatus;
}): Promise<void> {
  const baseUrl = process.env.ACTIVECAMPAIGN_API_URL?.replace(/\/$/, "");
  const apiKey = process.env.ACTIVECAMPAIGN_API_KEY;
  if (!baseUrl || !apiKey) return;

  const headers = { "Api-Token": apiKey, "Content-Type": "application/json" };
  const contactResponse = await fetch(`${baseUrl}/api/3/contacts`, {
    method: "POST",
    headers,
    body: JSON.stringify({ contact: {
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      orgname: input.company,
    } }),
  });

  let contactId: string | undefined;
  if (contactResponse.ok) {
    const data = await contactResponse.json() as { contact?: { id?: string } };
    contactId = data.contact?.id;
  } else if (contactResponse.status === 422) {
    const search = await fetch(`${baseUrl}/api/3/contacts?email=${encodeURIComponent(input.email)}`, { headers });
    const data = await search.json() as { contacts?: Array<{ id?: string }> };
    contactId = data.contacts?.[0]?.id;
  }

  if (!contactId) throw new Error("ActiveCampaign did not return a contact identifier.");

  await Promise.all(input.tags.map(async tag => {
    const tagResponse = await fetch(`${baseUrl}/api/3/tags?search=${encodeURIComponent(tag)}`, { headers });
    const tagData = await tagResponse.json() as { tags?: Array<{ id?: string }> };
    const tagId = tagData.tags?.[0]?.id;
    if (!tagId) return;
    await fetch(`${baseUrl}/api/3/contactTags`, {
      method: "POST",
      headers,
      body: JSON.stringify({ contactTag: { contact: contactId, tag: tagId } }),
    });
  }));
}
