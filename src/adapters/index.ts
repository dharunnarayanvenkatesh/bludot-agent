import { FleetbaseAdapter } from "./fleetbase/FleetbaseAdapter.js";
import { MockLogisticsAdapter } from "./mock/MockLogisticsAdapter.js";
import { LogisticsAdapter } from "./types.js";

let singleton: LogisticsAdapter | null = null;

export function getLogisticsAdapter(): LogisticsAdapter {
  if (singleton) return singleton;

  if (process.env.LOGISTICS_ADAPTER === "fleetbase") {
    const baseUrl = process.env.FLEETBASE_BASE_URL;
    const apiKey = process.env.FLEETBASE_API_KEY;
    if (!baseUrl || !apiKey) {
      throw new Error("FLEETBASE_BASE_URL and FLEETBASE_API_KEY are required in fleetbase mode.");
    }
    singleton = new FleetbaseAdapter({ baseUrl, apiKey });
    return singleton;
  }

  singleton = new MockLogisticsAdapter();
  return singleton;
}
