import { getRequestConfig } from "next-intl/server";

/** Une seule langue en V1 : le français. Les textes vivent dans messages/fr.json. */
export default getRequestConfig(async () => ({
  locale: "fr",
  timeZone: "Africa/Conakry",
  messages: (await import("../../messages/fr.json")).default,
}));
