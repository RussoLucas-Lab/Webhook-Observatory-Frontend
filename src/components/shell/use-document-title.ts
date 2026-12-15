import { useEffect } from "react";

/** Sets `document.title`. Not React 19's `<title>`: the browser keeps the first one, from index.html. */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
}
