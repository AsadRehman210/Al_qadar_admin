import erpClient, { erpPost } from "api/erpClient";

// Employee documents, photos, receipts and loan papers live behind the login:
// a stored "/file/<id>" has to be fetched with the token, not linked to.
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const isPrivateFile = (url) => typeof url === "string" && url.startsWith("/file/");

/** Sends one file and returns { name, url }. Throws the server's reason. */
export const uploadFile = async (file) => {
  const body = new FormData();
  body.append("file", file);
  const res = await erpPost("/file", body);
  if (!res?.success) throw new Error(res?.message || "Upload failed");
  return { name: res.result.name, url: res.result.url };
};

/** A temporary browser address for a stored file, or null if it cannot be read. */
export const fetchFileUrl = async (url) => {
  try {
    const res = await erpClient.get(url, { responseType: "blob" });
    // A refusal comes back as JSON, not as the file.
    if (!res.data || res.data.type.includes("json")) return null;
    return URL.createObjectURL(res.data);
  } catch {
    return null;
  }
};

/** Opens a stored file in a new tab, or saves it under its own name. */
export const openFile = async (file, { download = false } = {}) => {
  // Opened before the fetch so the browser does not treat it as a popup.
  const tab = download ? null : window.open("", "_blank");
  const href = await fetchFileUrl(file.url);
  if (!href) {
    tab?.close();
    return false;
  }
  if (tab) {
    tab.location.href = href;
  } else {
    const link = document.createElement("a");
    link.href = href;
    link.download = file.name || "document";
    link.click();
  }
  setTimeout(() => URL.revokeObjectURL(href), 60000);
  return true;
};
