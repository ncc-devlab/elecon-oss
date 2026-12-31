/** Compile-only example of SDK 1 host code. URLs and data are synthetic. */
import type {} from "../globals.js";
import { defineAdapter, defineCredential, errors } from "../index.js";

const sessionCred = defineCredential("school.auth", "token");

export default defineAdapter({
  id: "school-standard-example",
  version: "1.0.0",
  schoolId: "standard_example",
  name: "Standard JS Example",
  origins: ["https://school.example"],
  capabilities: {
    "notice.list": {
      credentials: [sessionCred],
      async run(ctx, params) {
        if (params?.page !== undefined && params.page < 1) {
          throw errors.invalidInput("page must be >= 1");
        }
        const token = await sessionCred.get(ctx);
        const request = new Request("https://school.example/notices", {
          headers: new Headers({
            accept: "application/json",
            ...(token ? { authorization: `Bearer ${token}` } : {}),
          }),
        });
        const response = await fetch(request, { timeoutMs: 8000 });
        if (response.status === 504) throw errors.timeout("upstream_gateway_timeout");
        if (response.status >= 500) throw errors.unavailable({ retryAfter: 60 });
        if (!response.ok) throw errors.business("notices_closed", "当前不在通知开放查询时段");
        const payload = (await response.json()) as { items: Array<{ id: string; title: string }> };
        return {
          items: payload.items.map((item) => ({
            id: item.id,
            title: item.title,
            source: "教务处",
            category: "academic" as const,
          })),
        };
      },
    },
  },
});
