import { useState, useEffect } from "react";
import { apiGetLookup, LookupItem } from "@/lib/api";

export function useLookup(type: string) {
  const [items, setItems] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGetLookup(type)
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [type]);

  return { items, loading };
}
