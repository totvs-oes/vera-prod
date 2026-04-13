import { useState, useEffect } from "react";
import { apiGetSettings, AppSetting } from "@/lib/api";

// Returns settings as a key→value map, e.g. { fill_documentacao: "20" }
export function useSettings(): { settings: Record<string, string>; loading: boolean } {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGetSettings()
      .then((rows: AppSetting[]) => {
        const map: Record<string, string> = {};
        rows.forEach((r) => { map[r.key] = r.value; });
        setSettings(map);
      })
      .catch(() => setSettings({}))
      .finally(() => setLoading(false));
  }, []);

  return { settings, loading };
}
