import { ProjectApis } from "@resources/api";
import { arr, prim, obj} from "../../../../src/utils/codegen";

export const apis: ProjectApis = [
  {
    provider: "api",
    shared: {
      development: { origin: "http://localhost:5432" },
      staging: { origin: "https://staging.example.com" },
      production: { origin: "https://example.com" },
    },
    schemas: [
      {
        name: "HealthCheck",
        method: "GET",
        route: "/health",
        users: [],
        params: {},
        output: obj({
          status: prim("string"),
        }),
      },
      {
        name: "GetUsername",
        method: "GET",
        route: "/username",
        users: ["frontend"],
        params: {},
        output: obj({
          status: prim("string"),
        }),
      },
      {
        name: "ChangeUsername",
        method: "POST",
        route: "/username/change",
        users: ["frontend"],
        input: obj({
          newUsername: prim("string"),
        }),
        output: obj({
          status: prim("string"),
        }),
      },
      {
        name: "GetCalendarData",
        method: "GET",
        route: "/calendar/data",
        users: ["frontend"],
        params: {"month": prim("number"), "year": prim("number")},
        output: obj({
          datesAway: arr(obj({ date: prim("number"), away: prim("boolean")}))
        }),
      },
      {
        name: "EditCalendarData",
        method: "POST",
        route: "/calendar/data",
        users: ["frontend"],
        input: obj({
          dayEdits: arr(
            obj({ 
              date: prim("number"), 
              away: prim("boolean"), 
              events: arr(
                obj({ 
                  title: prim("string"), 
                  start: prim("string"), 
                  end: prim("string") 
                })
              )
            })
          ),
        }),
        output: obj({
          totalDaysAway: prim("number")
        })
      }
    ],
  },
];
