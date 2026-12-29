import { useEffect, useState } from "react";
import { fetchFileUrl, isPrivateFile } from "global/files";
import { formatImageUrl } from "global/helper";

/** An address an <img> can show, for both stored private files and public ones. */
const useFileUrl = (url) => {
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!isPrivateFile(url)) return undefined;
    let alive = true;
    let made = null;
    fetchFileUrl(url).then((href) => {
      made = href;
      if (alive) setLoaded({ url, href });
      else if (href) URL.revokeObjectURL(href);
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [url]);

  if (isPrivateFile(url)) return loaded?.url === url ? loaded.href : null;
  // "blob:" addresses saved by the old form only ever worked in one tab.
  return typeof url === "string" && url.startsWith("blob:") ? null : formatImageUrl(url);
};

export default useFileUrl;
