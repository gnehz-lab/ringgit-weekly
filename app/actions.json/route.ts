import { actionJson, OPTIONS } from "../../lib/actions";
export { OPTIONS };
export function GET() {
  return actionJson({
    rules: [
      { pathPattern: "/wallet", apiPath: "/api/actions/weekly" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  });
}
